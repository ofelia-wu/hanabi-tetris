const MAX_PARTICLES = 400
const GRAVITY = 0.00035 // px per ms^2
const FESTIVAL_COLOR_VARS = [
  '--hanabi-gold',
  '--hanabi-red',
  '--hanabi-purple',
  '--hanabi-blue',
  '--hanabi-green',
  '--hanabi-orange',
  '--hanabi-white',
]

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  color: string
  ageMs: number
  lifeMs: number
  radius: number
}

function readFestivalColors(): string[] {
  const styles = getComputedStyle(document.documentElement)
  return FESTIVAL_COLOR_VARS.map((name) => styles.getPropertyValue(name).trim() || '#ffffff')
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/**
 * Independent particle system for the line-clear firework effect. The game
 * engine only reports which rows/how many were cleared; this module owns
 * burst count, particle count, color, and lifecycle entirely.
 */
export class FireworksSystem {
  private particles: Particle[] = []
  private colors = readFestivalColors()

  /** Triggers burst(s) sized to the clear: Single=1, Double=2, Triple=3, Tetris=full-width sequence. */
  triggerLineClear(rowCenters: { x: number; y: number }[], clearCount: number): void {
    if (clearCount >= 4) {
      // Tetris: full board-width sequence, larger and more numerous than lower clears.
      const burstXs = [0.12, 0.32, 0.5, 0.68, 0.88]
      const y = rowCenters[Math.floor(rowCenters.length / 2)]?.y ?? 0
      for (const fraction of burstXs) {
        this.spawnBurst(fraction * this.canvasWidth, y, 48)
      }
      return
    }

    const burstsByCount: Record<number, number> = { 1: 1, 2: 2, 3: 3 }
    const burstCount = burstsByCount[clearCount] ?? 1
    for (let i = 0; i < burstCount; i++) {
      const center = rowCenters[i] ?? rowCenters[0]
      this.spawnBurst(center.x, center.y, 28)
    }
  }

  private canvasWidth = 0

  setCanvasWidth(width: number): void {
    this.canvasWidth = width
  }

  private spawnBurst(x: number, y: number, particleCount: number): void {
    const newParticles: Particle[] = []
    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount + randomBetween(-0.15, 0.15)
      const speed = randomBetween(0.05, 0.18)
      newParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: this.colors[Math.floor(Math.random() * this.colors.length)],
        ageMs: 0,
        lifeMs: randomBetween(500, 900),
        radius: randomBetween(1.5, 3),
      })
    }
    this.addParticles(newParticles)
  }

  private addParticles(newParticles: Particle[]): void {
    const overflow = this.particles.length + newParticles.length - MAX_PARTICLES
    if (overflow > 0) {
      this.particles.splice(0, overflow)
    }
    this.particles.push(...newParticles)
  }

  update(deltaMs: number): void {
    for (const particle of this.particles) {
      particle.ageMs += deltaMs
      particle.vy += GRAVITY * deltaMs
      particle.x += particle.vx * deltaMs
      particle.y += particle.vy * deltaMs
    }
    this.particles = this.particles.filter((particle) => particle.ageMs < particle.lifeMs)
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const particle of this.particles) {
      const lifeFraction = 1 - particle.ageMs / particle.lifeMs
      ctx.globalAlpha = Math.max(0, lifeFraction)
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
}
