export class OperatorCardController {
  constructor(cardId, sheenId, flipBtnId = null, audioEngine = null) {
    this.card = document.getElementById(cardId);
    this.front = this.card ? this.card.querySelector('.id-card-front') : null;
    this.back = this.card ? this.card.querySelector('.id-card-back') : null;
    this.sheens = this.card ? this.card.querySelectorAll('[data-sheen]') : [];
    this.flipBtn = flipBtnId ? document.getElementById(flipBtnId) : null;
    this.audio = audioEngine;
    this.isFlipped = false;
    // Tilt only for real hover devices and users who haven't asked for reduced motion
    this.canTilt = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches;
  }

  init() {
    if (!this.card) return;
    this.syncFaces();

    this.card.addEventListener('mousemove', (e) => {
      if (!this.canTilt) return;
      const rect = this.card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      // The tilt lives on the outer shell, so it is the same on both faces.
      // (The old code inverted X when flipped, which made the card tilt the wrong way.)
      const rotateY = (x - 0.5) * 8;
      const rotateX = (0.5 - y) * 8;
      this.card.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;

      this.sheens.forEach((sheen) => {
        sheen.style.opacity = '1';
        sheen.style.background = `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(249, 115, 22, 0.2), transparent 65%)`;
      });
    });

    this.card.addEventListener('mouseleave', () => {
      this.card.style.transform = '';
      this.sheens.forEach((sheen) => { sheen.style.opacity = '0'; });
    });

    // Click anywhere on the card flips it, except on links/buttons (GitHub chips, etc.)
    this.card.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      this.toggleFlip();
    });

    this.card.querySelectorAll('[data-flip-btn]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleFlip();
      });
    });
  }

  /** Hidden face becomes inert so its buttons/links can't be tabbed to or read by screen readers. */
  syncFaces() {
    if (!this.front || !this.back) return;
    this.front.inert = this.isFlipped;
    this.back.inert = !this.isFlipped;
    this.front.setAttribute('aria-hidden', String(this.isFlipped));
    this.back.setAttribute('aria-hidden', String(!this.isFlipped));
  }

  toggleFlip() {
    const hadFocus = this.card.contains(document.activeElement);
    this.isFlipped = !this.isFlipped;
    this.card.classList.toggle('is-flipped', this.isFlipped);
    this.card.style.transform = '';
    this.syncFaces();

    // Keep keyboard users on the button of the face that is now showing
    if (hadFocus) {
      const face = this.isFlipped ? this.back : this.front;
      const btn = face && face.querySelector('[data-flip-btn]');
      if (btn) btn.focus({ preventScroll: true });
    }
    if (this.audio) this.audio.playClick();
  }
}
