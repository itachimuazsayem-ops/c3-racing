export class SoundEngine {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.master = null;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.boostGain = null;
    this.scrubGain = null;
    this.initialized = false;
    this.lastGear = 1;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.35 : 0;
      this.master.connect(this.ctx.destination);

      // F1 layered engine synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 600;
      this.engineFilter.Q.value = 3.5;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 88;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 176;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // White noise buffer for DRS/boost whoosh & tire scrub
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const boostSrc = this.ctx.createBufferSource();
      boostSrc.buffer = noiseBuf;
      boostSrc.loop = true;
      const boostFilter = this.ctx.createBiquadFilter();
      boostFilter.type = 'bandpass';
      boostFilter.frequency.value = 1100;
      boostFilter.Q.value = 1.6;
      this.boostGain = this.ctx.createGain();
      this.boostGain.gain.value = 0;
      boostSrc.connect(boostFilter);
      boostFilter.connect(this.boostGain);
      this.boostGain.connect(this.master);
      boostSrc.start();

      const scrubSrc = this.ctx.createBufferSource();
      scrubSrc.buffer = noiseBuf;
      scrubSrc.loop = true;
      const scrubFilter = this.ctx.createBiquadFilter();
      scrubFilter.type = 'bandpass';
      scrubFilter.frequency.value = 420;
      scrubFilter.Q.value = 1.2;
      this.scrubGain = this.ctx.createGain();
      this.scrubGain.gain.value = 0;
      scrubSrc.connect(scrubFilter);
      scrubFilter.connect(this.scrubGain);
      this.scrubGain.connect(this.master);
      scrubSrc.start();

      this.initialized = true;
    } catch (_) {}
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(on ? 0.35 : 0, this.ctx.currentTime, 0.04);
    }
  }

  updateEngine(speedRatio, gear, active, boosting, scrubbing) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!active || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.boostGain.gain.setTargetAtTime(0, now, 0.06);
      this.scrubGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    const clamped = Math.max(0, Math.min(1.3, speedRatio));
    const gearFactor = 0.62 + (gear - 1) * 0.08;
    const rpmBase = 75 + (clamped * 320) * (0.78 + ((clamped * 8) % 1) * 0.25) * (gearFactor / 0.9);
    const boostFreq = boosting ? 52 : 0;

    this.engineOsc1.frequency.setTargetAtTime(rpmBase + boostFreq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime((rpmBase + boostFreq) * 2.02, now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(420 + clamped * 1650 + (boosting ? 700 : 0), now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.11 + clamped * 0.14 + (boosting ? 0.06 : 0), now, 0.05);
    this.boostGain.gain.setTargetAtTime(boosting ? 0.18 : 0, now, 0.05);
    this.scrubGain.gain.setTargetAtTime(scrubbing ? 0.12 : 0, now, 0.05);

    if (gear > this.lastGear && clamped > 0.15) {
      this._beep(140, 0.035, 'sawtooth', 0.06);
    }
    this.lastGear = gear;
  }

  _beep(freq, dur, type = 'sine', gain = 0.18, delay = 0) {
    if (!this.enabled) return;
    if (!this.initialized) this.unlock();
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playCountdownRed() {
    this._beep(440, 0.18, 'square', 0.12);
  }

  playCountdownGo() {
    this._beep(880, 0.38, 'square', 0.16, 0);
    this._beep(1320, 0.32, 'triangle', 0.12, 0.03);
  }

  playBump(strength = 0.5) {
    this._beep(95 + strength * 50, 0.12, 'sawtooth', Math.min(0.24, 0.1 + strength * 0.12));
  }

  playLap() {
    this._beep(587.33, 0.12, 'triangle', 0.15, 0);
    this._beep(880, 0.22, 'triangle', 0.16, 0.09);
  }

  playCoin() {
    this._beep(987.77, 0.09, 'sine', 0.16, 0);
    this._beep(1318.5, 0.18, 'sine', 0.16, 0.06);
  }

  playFinish(won) {
    if (won) {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this._beep(f, 0.32, 'triangle', 0.16, i * 0.085);
      });
    } else {
      [392, 440, 523.25].forEach((f, i) => {
        this._beep(f, 0.28, 'sine', 0.13, i * 0.1);
      });
    }
  }
}
