import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export class WebGlOlapCube {
  /**
   * @param {HTMLElement|string} container - Target element (or its id) for the 3D canvas
   * @param {Object} options - modelPath, accentColor, wireframeColor, autoRotateSpeed, targetSize, onProgress, onLoadComplete
   */
  constructor(container, options = {}) {
    if (typeof container === 'string') container = document.getElementById(container);
    if (!container) {
      throw new Error('WebGlOlapCube: Target container element is required.');
    }
    options = options || {};

    this.container = container;
    this.options = {
      modelPath: options.modelPath || null,
      accentColor: options.accentColor || 0xf97316,
      wireframeColor: options.wireframeColor || 0x1e293b,
      autoRotateSpeed: options.autoRotateSpeed ?? 1.2,
      targetSize: options.targetSize ?? 2.6,
      onProgress: typeof options.onProgress === 'function' ? options.onProgress : null,
      onLoadComplete: typeof options.onLoadComplete === 'function' ? options.onLoadComplete : null
    };

    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.modelGroup = new THREE.Group();
    this.fallbackGroup = null;
    this.animationFrameId = null;
    this.resizeObserver = null;
    this.visibilityObserver = null;
    this.resumeTimer = null;
    this.isVisible = true;
    this.isDisposed = false;
    this.use2dFallback = false;
    this.fallback2dCanvas = null;
    this.fallback2dAngles = { rx: 0.45, ry: 0.65, zoom: 1.0 };
    this.zoomTarget = null;
    this.minDistance = 2.2;
    this.maxDistance = 12;
    this.homeDistance = 5.4;
    this.wireframeEnabled = false;
    this.cameraGoalPos = null;
    this.cameraGoalTarget = null;
    this._materialCache = new WeakMap();

    try {
      this._initScene();
      this._initLighting();
      this._initControls();
      this._buildFallbackOlapCube();
      this._bindResize();
      this._bindVisibility();
      this.forceResize();

      if (this.options.modelPath) {
        this.loadModel(this.options.modelPath);
      } else if (this.options.onLoadComplete) {
        this.options.onLoadComplete(null);
      }

      this._animate();
    } catch (err) {
      console.warn('WebGlOlapCube: WebGL initialization fallback to 2D holographic projection.', err);
      this._init2dFallback();
      if (this.options.onLoadComplete) this.options.onLoadComplete(null);
    }
  }

  init() {
    this.forceResize();
    return this;
  }

  forceResize() {
    if (!this.container || this.isDisposed) return;
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(280, Math.floor(this.container.clientWidth || rect.width || 480));
    const height = Math.max(340, Math.floor(this.container.clientHeight || rect.height || 360));

    if (this.use2dFallback && this.fallback2dCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.fallback2dCanvas.width = Math.floor(width * dpr);
      this.fallback2dCanvas.height = Math.floor(height * dpr);
      return;
    }

    if (this.camera && this.renderer) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
    }
  }

  _initScene() {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(280, Math.floor(this.container.clientWidth || rect.width || 480));
    const height = Math.max(340, Math.floor(this.container.clientHeight || rect.height || 360));

    this.scene = new THREE.Scene();
    this.scene.add(this.modelGroup);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(3.4, 2.5, 3.8);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default'
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;

    // Wrap PMREMGenerator safely so GPUs without half-float render target support never abort WebGL init
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.95;
      pmrem.dispose();
    } catch (pmremErr) {
      console.warn('WebGlOlapCube: PMREM environment skipped, using direct lighting.', pmremErr);
    }

    this.container.querySelectorAll('canvas').forEach((c) => c.remove());
    this.renderer.domElement.style.zIndex = '1';
    this.container.insertBefore(this.renderer.domElement, this.container.firstChild);
  }

  _initLighting() {
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 1.0);
    hemiLight.position.set(0, 10, 0);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(5, 8, 6);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xfdba74, 0.85);
    fillLight.position.set(-4, 3, 5);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(this.options.accentColor, 1.1);
    rimLight.position.set(-5, -3, -5);
    this.scene.add(rimLight);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = this.options.autoRotateSpeed;
    this.controls.minDistance = this.minDistance;
    this.controls.maxDistance = this.maxDistance;
    this.homeDistance = this.camera.position.distanceTo(this.controls.target);

    this.renderer.domElement.addEventListener(
      'wheel',
      (e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        this.zoomBy(e.deltaY > 0 ? 1.12 : 1 / 1.12);
      },
      { passive: false }
    );

    this.renderer.domElement.style.touchAction = 'pan-y';

    this.controls.addEventListener('start', () => {
      clearTimeout(this.resumeTimer);
      this.controls.autoRotate = false;
    });
    this.controls.addEventListener('end', () => {
      this.resumeTimer = setTimeout(() => {
        if (!this.isDisposed) this.controls.autoRotate = true;
      }, 2500);
    });
  }

  _buildFallbackOlapCube() {
    this.fallbackGroup = new THREE.Group();

    // Base coordinate grid plate
    const gridHelper = new THREE.GridHelper(3.4, 10, 0xf97316, 0x334155);
    gridHelper.position.y = -1.25;
    this.fallbackGroup.add(gridHelper);

    // Outer OLAP dimension frame (bright #F97316)
    const outerGeo = new THREE.BoxGeometry(2.15, 2.15, 2.15);
    const outerMat = new THREE.LineBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.95
    });
    this.fallbackGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(outerGeo), outerMat));

    // Mid-layer slice cube
    const midGeo = new THREE.BoxGeometry(1.55, 1.55, 1.55);
    const midMat = new THREE.LineBasicMaterial({
      color: 0xfdba74,
      transparent: true,
      opacity: 0.65
    });
    this.fallbackGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(midGeo), midMat));

    // Inner glowing FACT_WAREHOUSE core
    const innerGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const innerMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42
    });
    const innerEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(innerGeo),
      new THREE.LineBasicMaterial({ color: 0xffffff, opacity: 0.75, transparent: true })
    );

    this.fallbackGroup.add(new THREE.Mesh(innerGeo, innerMat), innerEdges);
    this.modelGroup.add(this.fallbackGroup);
  }

  /** Loads a .glb / .gltf file (Draco-compressed files also work). */
  loadModel(modelUrl) {
    const loader = new GLTFLoader();
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    loader.setDRACOLoader(dracoLoader);

    loader.load(
      modelUrl,
      (gltf) => {
        dracoLoader.dispose();
        if (this.isDisposed) return;

        if (this.fallbackGroup) {
          this.modelGroup.remove(this.fallbackGroup);
          this.fallbackGroup = null;
        }

        const model = gltf.scene;

        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;

        model.position.sub(center);
        const pivot = new THREE.Group();
        pivot.add(model);
        pivot.scale.setScalar(this.options.targetSize / maxDim);
        this.modelGroup.add(pivot);

        if (this.wireframeEnabled) {
          this.setWireframe(true);
        }

        if (this.options.onLoadComplete) this.options.onLoadComplete(model);
      },
      (xhr) => {
        if (this.options.onProgress && xhr.total > 0) {
          this.options.onProgress(Math.min(100, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      (error) => {
        dracoLoader.dispose();
        console.warn('WebGlOlapCube: Failed to load model, keeping OLAP cube.', error);
        if (this.options.onLoadComplete) this.options.onLoadComplete(null);
      }
    );
  }

  zoomBy(factor) {
    if (this.use2dFallback) {
      this.fallback2dAngles.zoom = Math.min(2.2, Math.max(0.55, this.fallback2dAngles.zoom / factor));
      return;
    }
    const current = this.zoomTarget ?? this.camera.position.distanceTo(this.controls.target);
    this.zoomTarget = Math.min(this.maxDistance, Math.max(this.minDistance, current * factor));
  }

  zoomIn() {
    this.zoomBy(1 / 1.25);
  }
  zoomOut() {
    this.zoomBy(1.25);
  }
  resetZoom() {
    if (this.use2dFallback) {
      this.fallback2dAngles = { rx: 0.45, ry: 0.65, zoom: 1.0 };
      return;
    }
    this.zoomTarget = this.homeDistance;
  }

  setWireframe(enabled) {
    this.wireframeEnabled = Boolean(enabled);
    if (this.use2dFallback) return this.wireframeEnabled;

    const applyToGroup = (grp) => {
      if (!grp) return;
      grp.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => {
          if (!this._materialCache.has(mat)) {
            this._materialCache.set(mat, {
              wireframe: Boolean(mat.wireframe),
              emissive: mat.emissive ? mat.emissive.clone() : null,
              emissiveIntensity: mat.emissiveIntensity ?? 0
            });
          }
          const orig = this._materialCache.get(mat);
          if (this.wireframeEnabled) {
            mat.wireframe = true;
            if (mat.emissive) {
              mat.emissive.setHex(this.options.accentColor);
              mat.emissiveIntensity = 0.25;
            }
          } else {
            mat.wireframe = orig.wireframe;
            if (mat.emissive && orig.emissive) {
              mat.emissive.copy(orig.emissive);
              mat.emissiveIntensity = orig.emissiveIntensity;
            }
          }
          mat.needsUpdate = true;
        });
      });
    };
    applyToGroup(this.fallbackGroup);
    applyToGroup(this.modelGroup);
    return this.wireframeEnabled;
  }

  toggleWireframe() {
    return this.setWireframe(!this.wireframeEnabled);
  }

  setPreset(presetName = 'iso') {
    if (this.use2dFallback) {
      if (presetName === 'top') this.fallback2dAngles = { rx: 1.25, ry: 0.2, zoom: 1.05 };
      else if (presetName === 'detail') this.fallback2dAngles = { rx: 0.5, ry: 0.85, zoom: 1.45 };
      else this.fallback2dAngles = { rx: 0.45, ry: 0.65, zoom: 1.0 };
      return;
    }
    if (!this.camera || !this.controls) return;
    this.zoomTarget = null;
    const dist = this.homeDistance || this.camera.position.distanceTo(this.controls.target) || 5.4;
    const target = new THREE.Vector3(0, 0, 0);

    if (presetName === 'top') {
      this.cameraGoalPos = new THREE.Vector3(0.01, dist * 0.92, dist * 0.35);
    } else if (presetName === 'detail') {
      const closeDist = Math.max(this.minDistance + 0.3, dist * 0.6);
      this.cameraGoalPos = new THREE.Vector3(closeDist * 0.65, closeDist * 0.45, closeDist * 0.62);
    } else {
      this.cameraGoalPos = new THREE.Vector3(dist * 0.72, dist * 0.46, dist * 0.54);
    }
    this.cameraGoalTarget = target;
  }

  _applyCameraPreset() {
    if (!this.cameraGoalPos || !this.camera || !this.controls) return;
    this.camera.position.lerp(this.cameraGoalPos, 0.14);
    if (this.cameraGoalTarget) {
      this.controls.target.lerp(this.cameraGoalTarget, 0.14);
    }
    if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.01) {
      this.camera.position.copy(this.cameraGoalPos);
      if (this.cameraGoalTarget) this.controls.target.copy(this.cameraGoalTarget);
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
    }
  }

  _applyZoom() {
    if (this.zoomTarget === null) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const current = offset.length();
    const next = current + (this.zoomTarget - current) * 0.18;
    if (Math.abs(this.zoomTarget - current) < 0.005) {
      offset.setLength(this.zoomTarget);
      this.zoomTarget = null;
    } else {
      offset.setLength(next);
    }
    this.camera.position.copy(this.controls.target).add(offset);
  }

  _bindResize() {
    this.resizeObserver = new ResizeObserver(() => {
      this.forceResize();
    });
    this.resizeObserver.observe(this.container);
  }

  _bindVisibility() {
    if (!('IntersectionObserver' in window)) return;
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      this.isVisible = entry.isIntersecting;
    });
    this.visibilityObserver.observe(this.container);
  }

  _init2dFallback() {
    this.use2dFallback = true;
    this.container.querySelectorAll('canvas').forEach((c) => c.remove());
    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.zIndex = '1';
    this.container.insertBefore(canvas, this.container.firstChild);
    this.fallback2dCanvas = canvas;
    this.forceResize();

    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      this.fallback2dAngles.ry += (e.clientX - lastX) * 0.01;
      this.fallback2dAngles.rx += (e.clientY - lastY) * 0.01;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => {
      dragging = false;
    });

    const draw2d = () => {
      if (this.isDisposed) return;
      this.animationFrameId = requestAnimationFrame(draw2d);
      if (!dragging) this.fallback2dAngles.ry += 0.012;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.52;
      const scale = Math.min(w, h) * 0.24 * this.fallback2dAngles.zoom;
      const { rx, ry } = this.fallback2dAngles;

      const project = ([x, y, z]) => {
        const y1 = y * Math.cos(rx) - z * Math.sin(rx);
        const z1 = y * Math.sin(rx) + z * Math.cos(rx);
        const x2 = x * Math.cos(ry) + z1 * Math.sin(ry);
        const z2 = -x * Math.sin(ry) + z1 * Math.cos(ry);
        const p = 3.2 / (3.2 + z2);
        return [cx + x2 * scale * p, cy + y1 * scale * p];
      };

      const drawCube = (size, stroke, lw) => {
        const pts = [
          [-size, -size, -size], [size, -size, -size], [size, size, -size], [-size, size, -size],
          [-size, -size, size], [size, -size, size], [size, size, size], [-size, size, size]
        ].map(project);
        const edges = [
          [0, 1], [1, 2], [2, 3], [3, 0],
          [4, 5], [5, 6], [6, 7], [7, 4],
          [0, 4], [1, 5], [2, 6], [3, 7]
        ];
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.beginPath();
        edges.forEach(([a, b]) => {
          ctx.moveTo(pts[a][0], pts[a][1]);
          ctx.lineTo(pts[b][0], pts[b][1]);
        });
        ctx.stroke();
      };

      drawCube(1.0, '#F97316', 2.2);
      drawCube(0.66, 'rgba(253, 186, 116, 0.75)', 1.5);
      drawCube(0.36, '#FFFFFF', 1.5);
    };
    draw2d();
  }

  _animate() {
    if (this.isDisposed) return;
    this.animationFrameId = requestAnimationFrame(() => this._animate());
    if (!this.isVisible || document.hidden) return;

    if (this.fallbackGroup) {
      this.fallbackGroup.rotation.y += 0.006;
      this.fallbackGroup.rotation.x += 0.0025;
    }

    this._applyCameraPreset();
    this._applyZoom();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.isDisposed = true;
    clearTimeout(this.resumeTimer);
    if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.visibilityObserver) this.visibilityObserver.disconnect();
    if (this.controls) this.controls.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
