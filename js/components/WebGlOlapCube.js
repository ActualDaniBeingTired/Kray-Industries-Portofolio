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
    this.zoomTarget = null;      // distance we are smoothly easing toward (null = idle)
    this.minDistance = 2.4;
    this.maxDistance = 11;
    this.homeDistance = null;    // set once the camera exists

    this._initScene();
    this._initLighting();
    this._initControls();
    this._buildFallbackOlapCube();
    this._bindResize();
    this._bindVisibility();

    if (this.options.modelPath) {
      this.loadModel(this.options.modelPath);
    } else if (this.options.onLoadComplete) {
      this.options.onLoadComplete(null);
    }

    this._animate();
  }

  /** Kept so older `new WebGlOlapCube(...).init()` call sites don't crash. */
  init() {
    return this;
  }

  _initScene() {
    const width = this.container.clientWidth || 300;
    const height = this.container.clientHeight || 300;

    this.scene = new THREE.Scene();
    this.scene.add(this.modelGroup);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    this.camera.position.set(3.4, 2.6, 3.8);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    // `false` = don't write inline px sizes; CSS (.webgl-telemetry-box canvas) sizes the canvas,
    // which stops the canvas from pushing the container taller on every resize.
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    // Image-based lighting so the GLB's PBR materials (metal, specular) don't render flat/black
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.9;
    pmrem.dispose();

    // Only replace a previous canvas. The old `innerHTML = ''` also wiped the HUD overlay text.
    this.container.querySelectorAll('canvas').forEach((c) => c.remove());
    this.container.insertBefore(this.renderer.domElement, this.container.firstChild);
  }

  _initLighting() {
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, 0.6);
    hemiLight.position.set(0, 10, 0);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.4);
    keyLight.position.set(5, 8, 6);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(this.options.accentColor, 0.75);
    rimLight.position.set(-5, -3, -5);
    this.scene.add(rimLight);
  }

  _initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.enableZoom = false; // Prevents hijacking page scroll
    this.controls.enablePan = false;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = this.options.autoRotateSpeed;
    this.controls.minDistance = this.minDistance;
    this.controls.maxDistance = this.maxDistance;
    this.homeDistance = this.camera.position.distanceTo(this.controls.target);

    // Plain scroll still scrolls the page; Ctrl/Cmd + scroll (or trackpad pinch) zooms the model.
    this.renderer.domElement.addEventListener('wheel', (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      this.zoomBy(e.deltaY > 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });

    // OrbitControls sets touch-action:none, which traps page scrolling on phones.
    this.renderer.domElement.style.touchAction = 'pan-y';

    // Pause auto-rotate while dragging, resume shortly after release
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

    const outerGeo = new THREE.BoxGeometry(2.1, 2.1, 2.1);
    const outerMat = new THREE.LineBasicMaterial({
      color: this.options.accentColor,
      transparent: true,
      opacity: 0.85
    });
    this.fallbackGroup.add(new THREE.LineSegments(new THREE.EdgesGeometry(outerGeo), outerMat));

    const innerGeo = new THREE.BoxGeometry(1.15, 1.15, 1.15);
    const innerMat = new THREE.MeshStandardMaterial({
      color: this.options.accentColor,
      roughness: 0.35,
      metalness: 0.2,
      transparent: true,
      opacity: 0.2
    });
    const innerEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(innerGeo),
      new THREE.LineBasicMaterial({ color: 0x94a3b8, opacity: 0.45, transparent: true })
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

        // Center the model on the origin, then scale a wrapper so it fits the viewport
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;

        model.position.sub(center);
        const pivot = new THREE.Group();
        pivot.add(model);
        pivot.scale.setScalar(this.options.targetSize / maxDim);
        this.modelGroup.add(pivot);

        if (this.options.onLoadComplete) this.options.onLoadComplete(model);
      },
      (xhr) => {
        if (this.options.onProgress && xhr.total > 0) {
          this.options.onProgress(Math.min(100, Math.round((xhr.loaded / xhr.total) * 100)));
        }
      },
      (error) => {
        dracoLoader.dispose();
        console.warn('WebGlOlapCube: Failed to load model, keeping fallback cube.', error);
        if (this.options.onLoadComplete) this.options.onLoadComplete(null);
      }
    );
  }

  /** factor > 1 zooms out, factor < 1 zooms in. Eases smoothly and stays within min/max distance. */
  zoomBy(factor) {
    const current = this.zoomTarget ?? this.camera.position.distanceTo(this.controls.target);
    this.zoomTarget = Math.min(this.maxDistance, Math.max(this.minDistance, current * factor));
  }

  zoomIn()  { this.zoomBy(1 / 1.25); }
  zoomOut() { this.zoomBy(1.25); }
  resetZoom() { this.zoomTarget = this.homeDistance; }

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
      if (!this.container || this.isDisposed) return;
      const width = this.container.clientWidth;
      const height = this.container.clientHeight;
      if (width === 0 || height === 0) return;

      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height, false);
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

  _animate() {
    if (this.isDisposed) return;
    this.animationFrameId = requestAnimationFrame(() => this._animate());
    if (!this.isVisible || document.hidden) return; // don't burn GPU offscreen

    if (this.fallbackGroup) {
      this.fallbackGroup.rotation.y += 0.005;
      this.fallbackGroup.rotation.x += 0.0025;
    }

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
