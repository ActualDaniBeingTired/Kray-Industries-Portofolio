export class AudioEngine {
  constructor(videoId = 'iXrDKYI1Go0') {
    this.videoId = videoId;
    this.ctx = null;
    this.master = null;
    this.bgmEnabled = true;
    this.sfxEnabled = true;
    this.isBgmPlaying = false;
    this.ytPlayer = null;
    this.ytReady = false;
    this.pendingPlay = false;

    this.targetVolume = 20;
    this.currentVolume = 0;
    this.fadeInMs = 1200;
    this.fadeOutMs = 800;
    this.fadeRafId = null;

    this.initYouTubePlayer();
  }

  _cancelFade() {
    if (this.fadeRafId !== null) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
  }

  _rampVolume(target, durationMs, onComplete = null) {
    this._cancelFade();
    if (!this.ytReady || !this.ytPlayer || typeof this.ytPlayer.setVolume !== 'function') {
      if (onComplete) onComplete();
      return;
    }

    const startVol = this.currentVolume;
    const delta = target - startVol;

    if (durationMs <= 0 || Math.abs(delta) < 0.1) {
      this.currentVolume = target;
      this.ytPlayer.setVolume(Math.round(target));
      if (onComplete) onComplete();
      return;
    }

    const startTime = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - startTime) / durationMs, 1);
      const eased =
        progress < 0.5
          ? 4 * progress * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 3) / 2;

      this.currentVolume = startVol + delta * eased;
      this.ytPlayer.setVolume(Math.round(this.currentVolume));

      if (progress < 1) {
        this.fadeRafId = requestAnimationFrame(tick);
      } else {
        this.fadeRafId = null;
        this.currentVolume = target;
        this.ytPlayer.setVolume(Math.round(target));
        if (onComplete) onComplete();
      }
    };

    this.fadeRafId = requestAnimationFrame(tick);
  }

  initYouTubePlayer() {
    if (typeof window === 'undefined') return;

    const createPlayer = () => {
      const host = document.getElementById('ytBgmPlayer');
      if (!host || !window.YT || !window.YT.Player || this.ytPlayer) return;

      this.ytPlayer = new window.YT.Player('ytBgmPlayer', {
        height: '1',
        width: '1',
        videoId: this.videoId,
        playerVars: {
          autoplay: 0,
          loop: 1,
          playlist: this.videoId,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0
        },
        events: {
          onReady: () => {
            this.ytReady = true;
            this.ytPlayer.setVolume(0);
            if (this.pendingPlay && this.bgmEnabled) {
              this.ytPlayer.playVideo();
              this.isBgmPlaying = true;
              this._rampVolume(this.targetVolume, this.fadeInMs);
            }
          },
          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.ENDED && this.bgmEnabled) {
              this.ytPlayer.seekTo(0);
              this.ytPlayer.playVideo();
            }
          }
        }
      });
    };

    if (window.YT && window.YT.Player) {
      createPlayer();
    } else {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        if (typeof prevReady === 'function') prevReady();
        createPlayer();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
    }
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-24, this.ctx.currentTime);
      compressor.knee.setValueAtTime(12, this.ctx.currentTime);
      compressor.ratio.setValueAtTime(4, this.ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, this.ctx.currentTime);
      compressor.release.setValueAtTime(0.2, this.ctx.currentTime);
      compressor.connect(this.ctx.destination);
      this.master = compressor;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  startBgm() {
    if (!this.bgmEnabled) return;
    this.pendingPlay = true;
    if (this.ytReady && this.ytPlayer && typeof this.ytPlayer.playVideo === 'function') {
      this.ytPlayer.setVolume(Math.round(this.currentVolume));
      this.ytPlayer.playVideo();
      this.isBgmPlaying = true;
      this._rampVolume(this.targetVolume, this.fadeInMs);
    }
  }

  stopBgm() {
    this.pendingPlay = false;
    this.isBgmPlaying = false;
    if (this.ytReady && this.ytPlayer && typeof this.ytPlayer.pauseVideo === 'function') {
      this._rampVolume(0, this.fadeOutMs, () => {
        if (!this.isBgmPlaying && this.ytPlayer) {
          this.ytPlayer.pauseVideo();
        }
      });
    }
  }

  toggleBgm() {
    this.bgmEnabled = !this.bgmEnabled;
    if (this.bgmEnabled) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
    return this.bgmEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (this.sfxEnabled) this.playClick();
    return this.sfxEnabled;
  }

  playHover() {
    if (!this.sfxEnabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.025);
    gain.gain.setValueAtTime(0.018, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playClick() {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    const now = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(580, now);
    osc1.frequency.exponentialRampToValueAtTime(980, now + 0.045);
    osc2.frequency.setValueAtTime(1320, now + 0.02);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.master);

    osc1.start(now);
    osc2.start(now + 0.02);
    osc1.stop(now + 0.09);
    osc2.stop(now + 0.09);
  }

  playNodeSelect(index = 0) {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    const now = this.ctx.currentTime;
    const notes = [440, 493.88, 523.25, 587.33, 659.25];
    const freq = notes[index % notes.length];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.11);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playShipWoosh(delaySec = 0) {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    const start = this.ctx.currentTime + Math.max(0, delaySec);
    const dur = 0.72;

    // Filtered pink/white noise burst for jet air rush
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      output[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.6, start);
    filter.frequency.setValueAtTime(220, start);
    filter.frequency.exponentialRampToValueAtTime(1150, start + dur * 0.35);
    filter.frequency.exponentialRampToValueAtTime(180, start + dur);

    // Subtle turbine Doppler hum
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, start);
    osc.frequency.exponentialRampToValueAtTime(340, start + dur * 0.32);
    osc.frequency.exponentialRampToValueAtTime(110, start + dur);

    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(0.0001, start);
    oscGain.gain.exponentialRampToValueAtTime(0.022, start + dur * 0.3);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.11, start + dur * 0.32);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    osc.connect(oscGain);
    oscGain.connect(this.master);

    noise.start(start);
    noise.stop(start + dur + 0.02);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }
}
