import Phaser from 'phaser'
import { audio } from '../arcade/audio'
import type { RoundResult } from '../arcade/storage'
import { COUNTDOWN_SECONDS, games, type GameId } from '../config'
import { GameInput } from './input'
import { clamp, seededRandom } from './rules'

export const WIDTH = 1120
export const HEIGHT = 600
export const CX = WIDTH / 2
export const CY = HEIGHT / 2
export const EDGE = 33
export const STEP = 1 / 120
export const CYAN = 0x4ce9ff
export const RED = 0xff5475
export const GOLD = 0xffd070

export type Indicator = { label: string; value: string; progress?: number; tone?: string; key?: string }
export type Hud = { score: number; time: number; countdown: number; combo: string; indicators: Indicator[] }
export type SceneHooks = {
  paused: () => boolean; reducedMotion: () => boolean
  onHud: (hud: Hud) => void; onFinish: (result: RoundResult) => void; onReady: () => void
}

type Particle = { x: number; y: number; vx: number; vy: number; left: number; life: number; color: number; size: number }
type Ring = { x: number; y: number; size: number; left: number; life: number; color: number }
type Float = { object: Phaser.GameObjects.Text; y: number; left: number; life: number }

export abstract class ArcadeScene extends Phaser.Scene {
  protected fx = audio
  protected elapsed = 0
  protected score = 0
  protected combo = 0
  protected maxCombo = 0
  protected stats: Record<string, number> = {}
  protected controls!: GameInput
  protected g!: Phaser.GameObjects.Graphics
  protected random: () => number
  protected readonly accent: number
  protected readonly duration: number
  protected hitStop = 0
  private fxRandom: () => number
  private countdown: number = COUNTDOWN_SECONDS
  private lastCount = 0
  private lastFinal = 0
  private accumulator = 0
  private clock = 0
  private hudAt = 0
  private finished = false
  private wasPaused = false
  private particles: Particle[] = []
  private rings: Ring[] = []
  private floats: Float[] = []

  constructor(id: GameId, protected hooks: SceneHooks) {
    super(id)
    this.duration = games[id].duration
    this.random = seededRandom(games[id].seed)
    this.fxRandom = seededRandom(games[id].seed * 17)
    this.accent = Number.parseInt(games[id].color.slice(1), 16)
  }

  create() {
    this.cameras.main.setBackgroundColor(0x080e18)
    this.drawFloor(this.add.graphics())
    this.g = this.add.graphics()
    this.controls = new GameInput(this)
    this.game.canvas.tabIndex = 0
    this.game.canvas.setAttribute('aria-label', `${this.sys.settings.key} game arena`)
    this.game.canvas.focus({ preventScroll: true })
    this.setup()
    this.renderGame()
    this.emitHud()
    this.hooks.onReady()
  }

  update(_time: number, delta: number) {
    const paused = this.hooks.paused()
    if (paused !== this.wasPaused) {
      this.controls.clear()
      this.controls.enabled = !paused
      this.accumulator = 0
      this.wasPaused = paused
    }
    if (paused || this.finished) return
    this.accumulator += Math.min(delta / 1000, 0.1)
    while (this.accumulator >= STEP && !this.finished) {
      this.accumulator -= STEP
      this.clock += STEP
      if (this.countdown > 0) {
        const count = Math.ceil(this.countdown - 0.00001)
        if (count > 0 && count !== this.lastCount) { this.lastCount = count; this.fx.play('count'); this.emitHud() }
        this.countdown = Math.max(0, this.countdown - STEP)
        this.controls.flush()
        if (this.countdown < 0.00001) {
          this.countdown = 0
          this.fx.play('go')
          this.controls.clear()
          this.emitHud()
        }
      } else {
        this.elapsed = Math.min(this.duration, this.elapsed + STEP)
        const seconds = Math.ceil(this.duration - this.elapsed)
        if (seconds <= 10 && seconds > 0 && seconds !== this.lastFinal) { this.lastFinal = seconds; this.fx.play('count', seconds <= 3 ? 1.45 : 1.15) }
        if (this.hitStop > 0) this.hitStop -= STEP
        else this.simulate(STEP)
        this.controls.flush()
        if (this.elapsed >= this.duration - 0.00001) {
          this.finished = true
          this.beforeFinish()
          this.hooks.onFinish({ score: Math.round(this.score), maxCombo: this.maxCombo, stats: { ...this.stats } })
        }
      }
      this.tickEffects(STEP)
      if (this.clock >= this.hudAt) { this.emitHud(); this.hudAt = this.clock + .075 }
    }
    this.g.clear()
    this.renderGame()
    this.renderEffects()
  }

  protected get progress() { return this.elapsed / this.duration }
  protected get finalPhase() { return this.elapsed >= this.duration - 10 }
  protected get motion() { return !this.hooks.reducedMotion() }

  private emitHud() {
    this.hooks.onHud({ score: Math.round(this.score), time: Math.ceil(this.duration - this.elapsed - 0.00001),
      countdown: Math.ceil(this.countdown - 0.00001), combo: this.comboLabel(), indicators: this.indicators() })
  }

  protected addCombo() { this.combo += 1; this.maxCombo = Math.max(this.combo, this.maxCombo) }
  protected award(points: number, x: number, y: number, color = '#75ecff') { this.score += points; this.label(x, y, `+${points}`, color, 19) }
  protected shake(power: number, duration = 125) { if (this.motion) this.cameras.main.shake(duration, power) }

  protected burst(x: number, y: number, color: number, count = 13, speed = 180) {
    if (!this.motion) count = Math.min(count, 3)
    for (let index = 0; index < count && this.particles.length < 310; index++) {
      const angle = this.fxRandom() * Math.PI * 2
      const velocity = speed * (.24 + .76 * this.fxRandom())
      const life = .19 + this.fxRandom() * .38
      this.particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life, left: life, color, size: 1 + this.fxRandom() * 3 })
    }
  }

  protected pulse(x: number, y: number, color: number, size = 68, life = .35) { this.rings.push({ x, y, color, size, life, left: life }) }

  protected label(x: number, y: number, label: string, color = '#effbff', size = 20, life = .8) {
    const object = this.add.text(clamp(x, 105, WIDTH - 105), clamp(y, 25, HEIGHT - 24), label, {
      fontFamily: 'Barlow Condensed, Arial, sans-serif', fontStyle: 'bold', fontSize: `${size}px`, color,
      stroke: '#090e17', strokeThickness: 5,
    }).setOrigin(.5).setDepth(6)
    this.floats.push({ object, y: object.y, left: life, life })
  }

  protected trace(points: { x: number; y: number }[], color: number, width: number, opacity: number) {
    for (let index = 1; index < points.length; index++) {
      const alpha = index / points.length
      const previous = points[index - 1]
      const next = points[index]
      this.g.lineStyle(width * alpha, color, alpha * opacity).lineBetween(previous.x, previous.y, next.x, next.y)
    }
  }

  protected poly(x: number, y: number, angle: number, points: number[][], fill: number, stroke: number, alpha = 1) {
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    const rotated = points.map(([px, py]) => ({ x: x + px * c - py * s, y: y + px * s + py * c }))
    this.g.fillStyle(fill, alpha).fillPoints(rotated, true).lineStyle(1.5, stroke, alpha).strokePoints(rotated, true)
  }

  protected drawFloor(floor: Phaser.GameObjects.Graphics) {
    const { accent } = this
    floor.fillStyle(0x0b1626).fillRoundedRect(EDGE, EDGE, WIDTH - 2 * EDGE, HEIGHT - 2 * EDGE, 15)
    floor.lineStyle(1, accent, .075)
    for (let x = 40; x < WIDTH - EDGE; x += 40) floor.lineBetween(x, EDGE, x, HEIGHT - EDGE)
    for (let y = 40; y < HEIGHT - EDGE; y += 40) floor.lineBetween(EDGE, y, WIDTH - EDGE, y)
    floor.lineStyle(1, accent, .25).strokeRoundedRect(EDGE, EDGE, WIDTH - 2 * EDGE, HEIGHT - 2 * EDGE, 15)
    floor.lineStyle(1, accent, .12).strokeRoundedRect(EDGE + 8, EDGE + 8, WIDTH - 2 * EDGE - 16, HEIGHT - 2 * EDGE - 16, 10)
    for (let x = EDGE + 90; x < WIDTH - EDGE - 80; x += 20) {
      const length = Math.round((x - EDGE - 90) / 20) % 5 === 0 ? 8 : 4
      floor.lineStyle(1, accent, length === 8 ? .42 : .22)
        .lineBetween(x, EDGE - 8, x, EDGE - 8 + length)
        .lineBetween(x, HEIGHT - EDGE + 8, x, HEIGHT - EDGE + 8 - length)
    }
    for (const x of [EDGE + 18, WIDTH - EDGE - 18]) for (const y of [EDGE + 18, HEIGHT - EDGE - 18]) {
      const sx = x < CX ? 1 : -1
      const sy = y < CY ? 1 : -1
      floor.lineStyle(2, accent, .65).lineBetween(x, y, x + sx * 34, y).lineBetween(x, y, x, y + sy * 28)
      floor.fillStyle(accent, .46).fillRect(x + sx * 44 - 1, y - 1, 3, 3)
    }
  }

  private tickEffects(dt: number) {
    this.particles = this.particles.filter(particle => {
      particle.left -= dt
      particle.x += particle.vx * dt
      particle.y += particle.vy * dt
      return particle.left > 0
    })
    this.rings = this.rings.filter(ring => (ring.left -= dt) > 0)
    this.floats = this.floats.filter(float => {
      float.left -= dt
      if (float.left <= 0) { float.object.destroy(); return false }
      float.object.setAlpha(Math.min(1, float.left * 3))
      if (this.motion) float.object.y = float.y - (1 - float.left / float.life) * 28
      return true
    })
  }

  private renderEffects() {
    for (const p of this.particles) this.g.fillStyle(p.color, p.left / p.life).fillCircle(p.x, p.y, p.size * (.3 + .7 * p.left / p.life))
    for (const ring of this.rings) this.g.lineStyle(2, ring.color, .84 * ring.left / ring.life)
      .strokeCircle(ring.x, ring.y, ring.size * (this.motion ? .2 + .8 * (1 - ring.left / ring.life) : .85))
    if (this.finalPhase) this.g.lineStyle(2, this.accent, this.motion ? .3 + .24 * Math.sin(this.clock * 9) : .4)
      .strokeRoundedRect(EDGE - 4, EDGE - 4, WIDTH - 2 * EDGE + 8, HEIGHT - 2 * EDGE + 8, 18)
  }

  protected abstract setup(): void
  protected abstract simulate(dt: number): void
  protected abstract renderGame(): void
  protected abstract indicators(): Indicator[]
  protected comboLabel() { return `${this.combo}×` }
  protected beforeFinish() {}
}
