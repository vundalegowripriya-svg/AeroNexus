/**
 * Zero-dependency Web Audio API Hollywood-style sound engine
 * strictly synchronized to the EXACT 8.0-second AERO NEXUS intro timeline.
 */

export class AeroNexusSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.05);
    }
  }

  public async unlockAndPlay(startOffsetSec = 0): Promise<boolean> {
    this.stop();
    if (startOffsetSec >= 8.0) return true;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (ctx.state !== 'running') {
        return false;
      }

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.78;
      master.connect(ctx.destination);
      this.masterGain = master;

      const now = ctx.currentTime;
      const offset = Math.max(0, startOffsetSec);
      const at = (sec: number) => Math.max(now, now + sec - offset);
      const endAll = at(8.0);

      // Helper for pink-ish filtered noise buffer
      const createNoiseBuffer = (durationSec: number) => {
        const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let b0 = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.94 * b0 + w * 0.18;
          data[i] = b0 * 2.1;
        }
        return buf;
      };

      // 0.0s – 8.0s | Evolving dark cinematic sub-bed
      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.setValueAtTime(140, now);
      bedFilter.frequency.exponentialRampToValueAtTime(640, at(5.1));
      bedFilter.frequency.exponentialRampToValueAtTime(190, endAll);
      bedFilter.connect(master);

      const bedGain = ctx.createGain();
      bedGain.gain.setValueAtTime(0.001, now);
      bedGain.gain.linearRampToValueAtTime(0.24, at(0.6));
      bedGain.gain.setValueAtTime(0.22, at(6.0));
      bedGain.gain.exponentialRampToValueAtTime(0.001, endAll);
      bedGain.connect(bedFilter);

      [41.2, 41.55, 82.4].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 2 ? 'triangle' : 'sawtooth';
        osc.frequency.value = freq;
        osc.connect(bedGain);
        osc.start(now);
        osc.stop(endAll);
        this.activeNodes.push(osc);
      });
      this.activeNodes.push(bedGain, bedFilter);

      // 0.0s – 2.0s | Deep cinematic opening whoosh
      if (offset < 2.0) {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(2.1);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.1;
        bp.frequency.setValueAtTime(80, at(0.0));
        bp.frequency.exponentialRampToValueAtTime(760, at(1.15));
        bp.frequency.exponentialRampToValueAtTime(180, at(2.0));
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, at(0.0));
        g.gain.linearRampToValueAtTime(0.42, at(0.95));
        g.gain.exponentialRampToValueAtTime(0.001, at(2.05));
        src.connect(bp);
        bp.connect(g);
        g.connect(master);
        src.start(at(0.0));
        src.stop(at(2.1));
        this.activeNodes.push(src, bp, g);
      }

      // 2.0s – 4.0s | Futuristic aircraft flyby whoosh + crisp radar pings
      if (offset < 4.0) {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(2.2);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.Q.value = 1.8;
        bp.frequency.setValueAtTime(180, at(2.0));
        bp.frequency.exponentialRampToValueAtTime(1650, at(3.05));
        bp.frequency.exponentialRampToValueAtTime(240, at(4.0));
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, at(2.0));
        g.gain.linearRampToValueAtTime(0.38, at(3.0));
        g.gain.exponentialRampToValueAtTime(0.001, at(4.05));
        src.connect(bp);
        bp.connect(g);
        g.connect(master);
        src.start(at(2.0));
        src.stop(at(4.1));
        this.activeNodes.push(src, bp, g);
      }

      [2.15, 3.05, 3.8].forEach((t, i) => {
        if (t < offset) return;
        const st = at(t);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 1 ? 1560 : 1240, st);
        osc.frequency.exponentialRampToValueAtTime(880, st + 0.34);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.09, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.38);
        osc.connect(g);
        g.connect(master);
        osc.start(st);
        osc.stop(st + 0.4);
        this.activeNodes.push(osc, g);
      });

      // 4.0s – 5.8s | High-tension particle convergence riser swell
      if (offset < 5.8) {
        const st = at(4.0);
        const riserGain = ctx.createGain();
        riserGain.gain.setValueAtTime(0.001, st);
        riserGain.gain.exponentialRampToValueAtTime(0.18, at(5.15));
        riserGain.gain.exponentialRampToValueAtTime(0.001, at(5.85));
        riserGain.connect(master);

        [220, 329.63, 440, 659.25].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f * 0.72, st);
          osc.frequency.exponentialRampToValueAtTime(f * 1.0, at(5.15));
          const subG = ctx.createGain();
          subG.gain.value = 0.32 / (idx * 0.4 + 1);
          osc.connect(subG);
          subG.connect(riserGain);
          osc.start(st);
          osc.stop(at(5.9));
          this.activeNodes.push(osc, subG);
        });
        this.activeNodes.push(riserGain);
      }

      // 5.1s | Metallic title reveal light-burst shimmer chime
      if (offset < 5.6) {
        const burstT = at(5.1);
        const burst = ctx.createOscillator();
        const burstG = ctx.createGain();
        burst.type = 'triangle';
        burst.frequency.setValueAtTime(1760, burstT);
        burst.frequency.exponentialRampToValueAtTime(880, burstT + 0.85);
        burstG.gain.setValueAtTime(0.001, burstT);
        burstG.gain.linearRampToValueAtTime(0.16, burstT + 0.015);
        burstG.gain.exponentialRampToValueAtTime(0.001, burstT + 0.9);
        burst.connect(burstG);
        burstG.connect(master);
        burst.start(burstT);
        burst.stop(burstT + 0.95);
        this.activeNodes.push(burst, burstG);
      }

      // 6.08s – 8.0s | Powerful Hollywood cinematic sub-bass impact + airy metallic tail
      if (offset < 7.9) {
        const hitT = at(6.08);

        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(132, hitT);
        sub.frequency.exponentialRampToValueAtTime(28, Math.min(endAll, hitT + 1.05));
        subG.gain.setValueAtTime(0.001, hitT);
        subG.gain.linearRampToValueAtTime(0.95, hitT + 0.02);
        subG.gain.exponentialRampToValueAtTime(0.001, endAll);
        sub.connect(subG);
        subG.connect(master);
        sub.start(hitT);
        sub.stop(endAll);

        // Impact punch transient
        const punch = ctx.createBufferSource();
        punch.buffer = createNoiseBuffer(0.65);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1200, hitT);
        lp.frequency.exponentialRampToValueAtTime(110, Math.min(endAll, hitT + 0.55));
        const punchG = ctx.createGain();
        punchG.gain.setValueAtTime(0.62, hitT);
        punchG.gain.exponentialRampToValueAtTime(0.001, Math.min(endAll, hitT + 0.6));
        punch.connect(lp);
        lp.connect(punchG);
        punchG.connect(master);
        punch.start(hitT);
        punch.stop(Math.min(endAll, hitT + 0.62));

        // Clean silver harmonic tail ending precisely at 8.0s
        const tail = ctx.createOscillator();
        const tailG = ctx.createGain();
        tail.type = 'sine';
        tail.frequency.setValueAtTime(440, hitT);
        tailG.gain.setValueAtTime(0.001, hitT);
        tailG.gain.linearRampToValueAtTime(0.11, hitT + 0.04);
        tailG.gain.exponentialRampToValueAtTime(0.001, endAll);
        tail.connect(tailG);
        tailG.connect(master);
        tail.start(hitT);
        tail.stop(endAll);

        this.activeNodes.push(sub, subG, punch, lp, punchG, tail, tailG);
      }

      return true;
    } catch {
      return false;
    }
  }

  public stop() {
    this.activeNodes.forEach((node) => {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnected node
      }
    });
    this.activeNodes = [];
    if (this.ctx) {
      const c = this.ctx;
      this.ctx = null;
      this.masterGain = null;
      void c.close().catch(() => {});
    }
  }
}
