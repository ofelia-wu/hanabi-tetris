type AudioContextCtor = typeof AudioContext

function getAudioContextCtor(): AudioContextCtor | null {
  const w = window as unknown as {
    AudioContext?: AudioContextCtor
    webkitAudioContext?: AudioContextCtor
  }
  return w.AudioContext ?? w.webkitAudioContext ?? null
}

const MASTER_VOLUME = 0.5

/**
 * Synthesizes firework sound effects with the Web Audio API — no audio files
 * needed. A launch "whistle" sweeps up in pitch; a burst is a low boom plus a
 * short filtered-noise crackle. The AudioContext must be unlocked from a user
 * gesture (see unlock) to satisfy browser autoplay policies.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private noiseBuffer: AudioBuffer | null = null
  private muted = false

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx
    const Ctor = getAudioContextCtor()
    if (!Ctor) return null
    this.ctx = new Ctor()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : MASTER_VOLUME
    this.master.connect(this.ctx.destination)
    this.noiseBuffer = this.createNoiseBuffer(this.ctx)
    return this.ctx
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    return buffer
  }

  /** Call from a user gesture (keydown/click) so the context can produce sound. */
  unlock(): void {
    const ctx = this.ensure()
    if (ctx && ctx.state === 'suspended') void ctx.resume()
  }

  toggleMute(): boolean {
    this.muted = !this.muted
    if (this.master) this.master.gain.value = this.muted ? 0 : MASTER_VOLUME
    return this.muted
  }

  get isMuted(): boolean {
    return this.muted
  }

  /** Rising whistle as a rocket climbs. */
  playLaunch(): void {
    const ctx = this.ensure()
    if (!ctx || !this.master || this.muted) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(420, t)
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.22)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
    osc.connect(gain).connect(this.master)
    osc.start(t)
    osc.stop(t + 0.28)
  }

  /** Explosion boom + crackle. `scale` (~1) nudges the boom pitch and loudness. */
  playBurst(scale = 1): void {
    const ctx = this.ensure()
    if (!ctx || !this.master || this.muted || !this.noiseBuffer) return
    const t = ctx.currentTime

    // Low boom: a triangle tone that drops in pitch and decays fast.
    const boom = ctx.createOscillator()
    const boomGain = ctx.createGain()
    boom.type = 'triangle'
    boom.frequency.setValueAtTime(190 * scale, t)
    boom.frequency.exponentialRampToValueAtTime(55, t + 0.4)
    boomGain.gain.setValueAtTime(0.0001, t)
    boomGain.gain.exponentialRampToValueAtTime(0.4, t + 0.015)
    boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)
    boom.connect(boomGain).connect(this.master)
    boom.start(t)
    boom.stop(t + 0.52)

    // Crackle: filtered white noise with a quick decay for the sparkle tail.
    const noise = ctx.createBufferSource()
    noise.buffer = this.noiseBuffer
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 1100
    const noiseGain = ctx.createGain()
    noiseGain.gain.setValueAtTime(0.0001, t)
    noiseGain.gain.exponentialRampToValueAtTime(0.18, t + 0.02)
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.38)
    noise.connect(hp).connect(noiseGain).connect(this.master)
    noise.start(t)
    noise.stop(t + 0.4)
  }
}
