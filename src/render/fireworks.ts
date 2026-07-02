const MAX_PARTICLES = 680
const GRAVITY = 0.00034 // px per ms^2
const AIR_DRAG = 0.0012 // velocity decay per ms
const AMBIENT_INTERVAL_MS = 1500 // average gap between background fireworks
const FLOWER_PETALS = 6 // petal count for line-clear "flower" bursts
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
  prevX: number
  prevY: number
  vx: number
  vy: number
  color: string
  ageMs: number
  lifeMs: number
  radius: number
  twinkle: boolean
}

interface Rocket {
  x: number
  y: number
  vy: number
  targetY: number
  color: string
  particleCount: number
  flower: boolean
  speedScale: number
  trail: { x: number; y: number }[]
}

function readFestivalColors(): string[] {
  const styles = getComputedStyle(document.documentElement)
  return FESTIVAL_COLOR_VARS.map((name) => styles.getPropertyValue(name).trim() || '#ffffff')
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

/**
 * Independent particle system for the hanabi (fireworks) effects. The game
 * engine only reports which rows/how many were cleared; this module owns
 * rocket launches, burst shape, particle count, color, and lifecycle.
 *
 * Two visual styles:
 * - Line clears launch rockets that explode into large flower-shaped blooms
 *   (petals via a rose-curve speed modulation), scaled by clear size.
 * - Ambient background fireworks are smaller round bursts on a timer so the
 *   night sky always feels festive.
 */
export class FireworksSystem {
  private particles: Particle[] = []
  private rockets: Rocket[] = []
  private colors = readFestivalColors()
  private canvasWidth = 0
  private canvasHeight = 0
  private ambientAccumulatorMs = 0
  private nextAmbientMs = AMBIENT_INTERVAL_MS

  setCanvasSize(width: number, height: number): void {
    this.canvasWidth = width
    this.canvasHeight = height
  }

  private get whiteColor(): string {
    return this.colors[6]
  }

  private randomColor(): string {
    return this.colors[Math.floor(Math.random() * this.colors.length)]
  }

  /**
   * Triggers flower bursts sized to the clear: Single=1, Double=2, Triple=3,
   * Tetris=full-width sequence of larger flowers.
   */
  triggerLineClear(rowCenters: { x: number; y: number }[], clearCount: number): void {
    if (clearCount >= 4) {
      // Tetris: full board-width sequence of large flowers.
      const burstXs = [0.16, 0.36, 0.5, 0.64, 0.84]
      const y = rowCenters[Math.floor(rowCenters.length / 2)]?.y ?? this.canvasHeight * 0.3
      burstXs.forEach((fraction, i) => {
        this.launchRocket(fraction * this.canvasWidth, y, {
          particleCount: 130,
          color: this.randomColor(),
          delayMs: i * 100,
          flower: true,
          speedScale: 1.9,
        })
      })
      return
    }

    const burstCount = Math.min(Math.max(clearCount, 1), 3)
    for (let i = 0; i < burstCount; i++) {
      const center = rowCenters[i] ?? rowCenters[0]
      this.launchRocket(center.x, center.y, {
        particleCount: 120,
        color: this.randomColor(),
        delayMs: i * 120,
        flower: true,
        // Bigger flower when a single big line is cleared, still generous otherwise.
        speedScale: 1.6 + clearCount * 0.12,
      })
    }
  }

  /**
   * Queues a rocket that rises from the bottom to (targetX, targetY) and then
   * explodes. A launch delay staggers multi-rocket volleys.
   */
  private launchRocket(
    targetX: number,
    targetY: number,
    opts: {
      particleCount: number
      color: string
      delayMs?: number
      flower?: boolean
      speedScale?: number
    },
  ): void {
    const fire = () => {
      // Rise time is roughly fixed, so derive the initial upward velocity from
      // the distance to travel (gravity ignored for the short ascent to keep
      // the apex predictable).
      const riseMs = randomBetween(420, 560)
      const distance = this.canvasHeight - targetY
      this.rockets.push({
        x: targetX + randomBetween(-8, 8),
        y: this.canvasHeight,
        vy: -distance / riseMs,
        targetY,
        color: opts.color,
        particleCount: opts.particleCount,
        flower: opts.flower ?? false,
        speedScale: opts.speedScale ?? 1,
        trail: [],
      })
    }
    if (opts.delayMs && opts.delayMs > 0) window.setTimeout(fire, opts.delayMs)
    else fire()
  }

  private launchAmbient(): void {
    if (this.canvasWidth === 0) return
    const targetX = randomBetween(this.canvasWidth * 0.15, this.canvasWidth * 0.85)
    const targetY = randomBetween(this.canvasHeight * 0.12, this.canvasHeight * 0.45)
    this.launchRocket(targetX, targetY, {
      particleCount: Math.round(randomBetween(26, 40)),
      color: this.randomColor(),
    })
  }

  /** Round radial burst — used for ambient background fireworks. */
  private explodeBurst(x: number, y: number, color: string, particleCount: number): void {
    const baseSpeed = randomBetween(0.09, 0.16)
    const newParticles: Particle[] = []
    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount + randomBetween(-0.12, 0.12)
      const speed = baseSpeed * randomBetween(0.6, 1.1)
      newParticles.push(
        this.makeParticle(x, y, angle, speed, Math.random() < 0.15 ? this.whiteColor : color),
      )
    }
    this.addParticles(newParticles)
  }

  /**
   * Large flower-shaped bloom — used for line clears. Particle speed is
   * modulated by |cos((petals/2)·θ)| so the outline forms petals (a rose
   * curve), and each particle is placed at a random depth along its ray so
   * the petals are filled rather than just outlined. A small bright pistil of
   * slow gold/white sparks sits at the center.
   */
  private explodeFlower(x: number, y: number, color: string, particleCount: number, speedScale: number): void {
    const baseSpeed = randomBetween(0.13, 0.17) * speedScale
    const k = FLOWER_PETALS / 2
    const newParticles: Particle[] = []

    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount + randomBetween(-0.05, 0.05)
      // Petal profile: 1 at petal centers, ~0.3 in the gaps between petals.
      const petal = 0.3 + 0.7 * Math.pow(Math.abs(Math.cos(k * angle)), 0.7)
      // Random depth fills the petal from center to tip.
      const depth = randomBetween(0.4, 1)
      const speed = baseSpeed * petal * depth
      // Petal tips lean brighter/white for a blossom-edge highlight.
      const tipColor = depth > 0.82 && Math.random() < 0.5 ? this.whiteColor : color
      const p = this.makeParticle(x, y, angle, speed, tipColor)
      p.lifeMs = randomBetween(900, 1500)
      p.radius = randomBetween(1.6, 3.2)
      newParticles.push(p)
    }

    // Pistil: a few slow bright sparks at the flower's heart.
    for (let i = 0; i < 10; i++) {
      const angle = randomBetween(0, Math.PI * 2)
      const speed = baseSpeed * randomBetween(0.05, 0.18)
      const p = this.makeParticle(x, y, angle, speed, Math.random() < 0.5 ? this.whiteColor : this.colors[0])
      p.lifeMs = randomBetween(500, 800)
      p.radius = randomBetween(2, 3.4)
      newParticles.push(p)
    }

    this.addParticles(newParticles)
  }

  private makeParticle(x: number, y: number, angle: number, speed: number, color: string): Particle {
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color,
      ageMs: 0,
      lifeMs: randomBetween(650, 1150),
      radius: randomBetween(1.4, 2.8),
      twinkle: Math.random() < 0.4,
    }
  }

  private addParticles(newParticles: Particle[]): void {
    const overflow = this.particles.length + newParticles.length - MAX_PARTICLES
    if (overflow > 0) {
      this.particles.splice(0, overflow)
    }
    this.particles.push(...newParticles)
  }

  update(deltaMs: number): void {
    // Clamp so a backgrounded tab returning doesn't teleport particles or spawn
    // a storm of ambient fireworks all at once.
    const dt = Math.min(deltaMs, 64)

    // Ambient scheduler.
    this.ambientAccumulatorMs += dt
    if (this.ambientAccumulatorMs >= this.nextAmbientMs) {
      this.ambientAccumulatorMs = 0
      this.nextAmbientMs = randomBetween(AMBIENT_INTERVAL_MS * 0.6, AMBIENT_INTERVAL_MS * 1.5)
      this.launchAmbient()
    }

    // Rockets.
    const dragPerStep = Math.max(0, 1 - AIR_DRAG * dt)
    for (const rocket of this.rockets) {
      rocket.trail.push({ x: rocket.x, y: rocket.y })
      if (rocket.trail.length > 6) rocket.trail.shift()
      rocket.vy += GRAVITY * dt * 0.5
      rocket.y += rocket.vy * dt
    }
    // Explode any rocket that reached its apex (or its target height).
    this.rockets = this.rockets.filter((rocket) => {
      if (rocket.y <= rocket.targetY || rocket.vy >= 0) {
        if (rocket.flower) {
          this.explodeFlower(rocket.x, rocket.y, rocket.color, rocket.particleCount, rocket.speedScale)
        } else {
          this.explodeBurst(rocket.x, rocket.y, rocket.color, rocket.particleCount)
        }
        return false
      }
      return true
    })

    // Particles.
    for (const particle of this.particles) {
      particle.prevX = particle.x
      particle.prevY = particle.y
      particle.ageMs += dt
      particle.vx *= dragPerStep
      particle.vy = particle.vy * dragPerStep + GRAVITY * dt
      particle.x += particle.vx * dt
      particle.y += particle.vy * dt
    }
    this.particles = this.particles.filter((particle) => particle.ageMs < particle.lifeMs)
  }

  draw(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    // Additive blending makes overlapping sparks glow brighter, like real fireworks.
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'

    // Rocket trails.
    for (const rocket of this.rockets) {
      ctx.strokeStyle = rocket.color
      ctx.globalAlpha = 0.7
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(rocket.x, rocket.y)
      const tail = rocket.trail[0]
      if (tail) ctx.lineTo(tail.x, tail.y)
      ctx.stroke()
      // Bright rocket head.
      ctx.globalAlpha = 1
      ctx.fillStyle = this.whiteColor
      ctx.beginPath()
      ctx.arc(rocket.x, rocket.y, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // Particles: a short motion streak plus a glowing head.
    for (const particle of this.particles) {
      const lifeFraction = Math.max(0, 1 - particle.ageMs / particle.lifeMs)
      // Twinkling sparks flicker as they fade out.
      const flicker =
        particle.twinkle && lifeFraction < 0.6 ? 0.5 + 0.5 * Math.sin(particle.ageMs / 40) : 1
      const alpha = lifeFraction * flicker

      ctx.strokeStyle = particle.color
      ctx.globalAlpha = alpha * 0.5
      ctx.lineWidth = particle.radius
      ctx.beginPath()
      ctx.moveTo(particle.prevX, particle.prevY)
      ctx.lineTo(particle.x, particle.y)
      ctx.stroke()

      ctx.globalAlpha = alpha
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()
  }
}
