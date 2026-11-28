/**
 * Deters casual saving of images and the 3D canvas (right-click "Save image as", drag-to-desktop,
 * long-press save on mobile). This is a speed bump, not real protection: anyone who opens
 * DevTools -> Network can still fetch the files. Text selection and normal right-click elsewhere stay untouched.
 */
export class MediaGuard {
  constructor() {
    this.mediaSelector = 'img, canvas, .id-portrait-stage, .project-thumb-frame, .webgl-telemetry-box';
  }

  init() {
    document.addEventListener('contextmenu', (e) => {
      if (e.target.closest && e.target.closest(this.mediaSelector)) e.preventDefault();
    });
    document.addEventListener('dragstart', (e) => {
      if (e.target.closest && e.target.closest('img, canvas')) e.preventDefault();
    });
  }
}
