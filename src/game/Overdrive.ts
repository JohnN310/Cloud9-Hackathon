import { games } from '../config'
import { ArcadeScene, CX, CY, CYAN, EDGE, GOLD, HEIGHT, RED, WIDTH, type SceneHooks } from './ArcadeScene'
import { clamp, overdriveMultiplier } from './rules'

const config = games.overdrive
const bankRadius = 68
type Point = { x: number; y: number }
type Crystal = Point & { rare: boolean; phase: number }
type Drone = Point & { side: number; angle: number; near: boolean }
type Hazard = { type: 'row' | 'column' | 'zone'; x: number; y: number; warning: number; end: number; age: number; near: boolean }

export class Overdrive extends ArcadeScene {
  private player = { x: CX, y: CY, angle: -Math.PI / 2, dx: 0, dy: -1 }
  private crystals: Crystal[] = []
  private drones: Drone[] = []
  private hazards: Hazard[] = []
  private trail: Point[] = []
  private unbanked = 0
  private inside = true
  private dash = 0
  private cooldown = 0
  private invincible = 0
  private nextDrone = 2.8
  private nextLaser = 6.6
  private nextZone = 13
  private nextCrystal = 0.5
  private trailTime = 0

  constructor(hooks: SceneHooks) { super('overdrive', hooks) }

  protected setup() {
    this.stats = { crystals: 0, banks: 0, nearMisses: 0, hits: 0 }
    for (let i = 0; i < 10; i++) this.spawnCrystal()
    this.add.text(CX, CY + 31, 'BANK', { color: '#76eaff', fontFamily: 'JetBrains Mono, monospace', fontSize: '12px', letterSpacing: 4 }).setOrigin(.5)
  }

  private spawnCrystal() {
    for (let attempt = 0; attempt < 18; attempt++) {
      const x = 86 + this.random() * (WIDTH - 172)
      const y = 84 + this.random() * (HEIGHT - 168)
      if (Math.hypot(x - CX, y - CY) < 110 || Math.hypot(x - this.player.x, y - this.player.y) < 55
        || this.crystals.some(crystal => Math.hypot(x - crystal.x, y - crystal.y) < 54)) continue
      this.crystals.push({ x, y, rare: this.random() < .12, phase: this.random() * Math.PI * 2 })
      return
    }
  }

  private spawnDrone() {
    const entries = [{ x: EDGE + 16, y: 110 }, { x: WIDTH - EDGE - 16, y: 110 },
      { x: EDGE + 16, y: HEIGHT - 110 }, { x: WIDTH - EDGE - 16, y: HEIGHT - 110 }, { x: CX, y: EDGE + 15 }, { x: CX, y: HEIGHT - EDGE - 15 }]
      .filter(point => Math.hypot(point.x - this.player.x, point.y - this.player.y) > 245)
    const point = entries[Math.floor(this.random() * entries.length)]
    if (!point) return
    this.drones.push({ ...point, side: this.random() < .5 ? -1 : 1, angle: 0, near: false })
    this.pulse(point.x, point.y, RED, 36)
  }

  protected simulate(dt: number) {
    const player = this.player
    const move = this.controls.move()
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.dash = Math.max(0, this.dash - dt)
    this.invincible = Math.max(0, this.invincible - dt)
    if (this.dash <= 0 && (move.x || move.y)) {
      player.dx = move.x; player.dy = move.y; player.angle = Math.atan2(move.y, move.x)
    }
    if (this.controls.pressed('Space') && this.cooldown === 0) {
      this.cooldown = config.dashCooldown
      this.dash = config.dashDuration
      this.fx.play('dash')
      this.pulse(player.x, player.y, CYAN, 50)
    }
    const speed = this.dash > 0 ? config.dashSpeed : config.speed
    player.x = clamp(player.x + (this.dash > 0 ? player.dx : move.x) * speed * dt, EDGE + 17, WIDTH - EDGE - 17)
    player.y = clamp(player.y + (this.dash > 0 ? player.dy : move.y) * speed * dt, EDGE + 17, HEIGHT - EDGE - 17)
    this.trailTime += dt
    if (this.trailTime >= .024) {
      this.trail.push({ x: player.x, y: player.y })
      if (this.trail.length > (this.dash > 0 ? 18 : 12)) this.trail.shift()
      this.trailTime = 0
    }

    this.crystals = this.crystals.filter(crystal => {
      if (Math.hypot(player.x - crystal.x, player.y - crystal.y) > 29) return true
      this.addCombo()
      this.stats.crystals++
      const gain = Math.round((crystal.rare ? config.rareScore : config.crystalScore) * overdriveMultiplier(this.combo))
      this.unbanked += gain
      this.label(crystal.x, crystal.y - 26, `+${gain}${crystal.rare ? ' RARE' : ''}`, '#ffd681', 20)
      this.fx.play('crystal', 1 + Math.min(this.combo, 20) * .044)
      this.burst(crystal.x, crystal.y, GOLD, crystal.rare ? 21 : 9)
      return false
    })

    const atBank = Math.hypot(player.x - CX, player.y - CY) <= bankRadius - 6
    if (atBank && !this.inside && this.unbanked > 0) {
      const amount = this.unbanked + (this.combo >= 7 ? config.bankBonus : 0)
      this.score += amount
      this.stats.banks++
      this.label(CX, CY - 81, `+${amount} BANKED`, '#7aeeff', 32, 1.05)
      if (this.combo >= 7) this.label(CX, CY + 81, 'HIGH-RISK BONUS', '#ffd681', 19)
      this.unbanked = 0
      this.combo = 0
      this.fx.play('bank')
      this.burst(CX, CY, CYAN, 27)
      this.pulse(CX, CY, CYAN, 125, .52)
    }
    this.inside = atBank

    if (this.elapsed >= this.nextCrystal) {
      if (this.crystals.length < 10) this.spawnCrystal()
      this.nextCrystal = this.elapsed + .37
    }
    if (this.elapsed >= this.nextDrone) {
      const cap = 2 + Math.floor(this.progress * 5) + Number(this.finalPhase)
      if (this.drones.length >= cap) this.drones.shift()
      this.spawnDrone()
      this.nextDrone = this.elapsed + config.droneInterval - this.progress * 2
    }
    if (this.elapsed >= this.nextLaser) {
      const type = this.random() < .5 ? 'row' : 'column'
      const warning = this.finalPhase ? .86 : 1.08
      this.hazards.push({ type, x: clamp(player.x, 120, WIDTH - 120), y: clamp(player.y, 100, HEIGHT - 100), warning, end: warning + .44, age: 0, near: false })
      this.fx.play('warning')
      this.nextLaser = this.elapsed + config.laserInterval - this.progress * 3.1 - Number(this.finalPhase) * .7
    }
    if (this.elapsed >= this.nextZone) {
      const warning = 1.13
      this.hazards.push({ type: 'zone', x: clamp(player.x + player.dx * 62, 95, WIDTH - 95),
        y: clamp(player.y + player.dy * 62, 95, HEIGHT - 95), warning, end: warning + .59, age: 0, near: false })
      this.fx.play('warning', .85)
      this.nextZone = this.elapsed + config.dangerInterval - this.progress * 4.6
    }

    for (const drone of this.drones) {
      const direct = Math.atan2(player.y - drone.y, player.x - drone.x)
      const distance = Math.hypot(player.x - drone.x, player.y - drone.y)
      const speed = config.droneSpeed + this.progress * config.droneSpeedRamp + Number(this.finalPhase) * 14
      drone.angle = direct + Math.sin(this.elapsed * 1.85 + drone.side) * .25 + (distance < 45 ? drone.side * .35 : 0)
      drone.x = clamp(drone.x + Math.cos(drone.angle) * speed * dt, EDGE + 14, WIDTH - EDGE - 14)
      drone.y = clamp(drone.y + Math.sin(drone.angle) * speed * dt, EDGE + 14, HEIGHT - EDGE - 14)
      if (distance < 28 && this.dash <= 0 && this.invincible <= 0) this.hit()
      else if (distance < 48 && !drone.near && this.invincible <= 0 && (this.dash > 0 || distance >= 31)) {
        drone.near = true
        this.nearMiss()
      }
    }

    this.hazards = this.hazards.filter(hazard => {
      hazard.age += dt
      if (hazard.age >= hazard.end) return false
      if (hazard.age < hazard.warning) return true
      const gap = this.hazardGap(hazard)
      if (gap < 10 && this.dash <= 0 && this.invincible <= 0) this.hit()
      else if (gap < 33 && !hazard.near && this.invincible <= 0) { hazard.near = true; this.nearMiss() }
      return true
    })
  }

  private zoneRadius(hazard: Hazard) {
    return hazard.age < hazard.warning ? 105 : 105 + (hazard.age - hazard.warning) * 110
  }

  private hazardGap(hazard: Hazard) {
    const player = this.player
    if (hazard.type === 'zone') return Math.hypot(player.x - hazard.x, player.y - hazard.y) - this.zoneRadius(hazard)
    return (hazard.type === 'row' ? Math.abs(player.y - hazard.y) : Math.abs(player.x - hazard.x)) - 23
  }

  private nearMiss() {
    this.stats.nearMisses++
    this.award(config.nearMissScore, this.player.x, this.player.y + 26)
  }

  private hit() {
    const { x, y } = this.player
    this.label(x, y - 38, this.unbanked ? `−${this.unbanked} ENERGY` : 'HIT', '#ff7891', 24)
    this.unbanked = 0
    this.combo = 0
    this.stats.hits++
    this.invincible = 1.4
    this.shake(.008)
    this.fx.play('hit')
    this.burst(x, y, RED, 20)
  }

  protected renderGame() {
    const g = this.g
    const bankGlow = this.unbanked ? .25 : .1
    g.fillStyle(CYAN, bankGlow * .28).fillCircle(CX, CY, bankRadius + 12)
    g.fillStyle(CYAN, bankGlow).fillCircle(CX, CY, bankRadius)
    g.lineStyle(2, CYAN, this.unbanked ? .89 : .42).strokeCircle(CX, CY, bankRadius)
    g.lineStyle(1, CYAN, .26).strokeCircle(CX, CY, bankRadius - 9)
    for (let index = 0; index < 4; index++) {
      const angle = index * Math.PI / 2 + (this.motion ? this.elapsed * .5 : .4)
      const c = Math.cos(angle), s = Math.sin(angle)
      g.lineStyle(3, CYAN, .57).lineBetween(CX + c * 71, CY + s * 71, CX + c * 81, CY + s * 81)
    }
    for (const hazard of this.hazards) this.drawHazard(hazard)
    for (const crystal of this.crystals) {
      const radius = crystal.rare ? 15 : 11
      const y = crystal.y + (this.motion ? Math.sin(this.elapsed * 5 + crystal.phase) * 3 : 0)
      g.fillStyle(GOLD, .11).fillCircle(crystal.x, y, radius + 9)
      this.poly(crystal.x, y, 0, [[0, -radius], [radius * .74, 0], [0, radius], [-radius * .74, 0]], 0x995c25, GOLD)
      this.poly(crystal.x, y, 0, [[0, -radius], [4, 0], [0, radius], [-radius * .74, 0]], 0xffdb85, GOLD)
      if (crystal.rare) g.lineStyle(1, GOLD, .65).strokeCircle(crystal.x, y, radius + 6)
    }
    for (const drone of this.drones) {
      g.fillStyle(RED, .13).fillCircle(drone.x, drone.y, 24)
      this.poly(drone.x, drone.y, drone.angle, [[16, 0], [7, 13], [-11, 12], [-15, 0], [-11, -12], [7, -13]], 0x6f253b, RED)
      g.fillStyle(0xffb099).fillCircle(drone.x, drone.y, 5)
    }
    const { x, y, angle } = this.player
    if (this.motion) {
      this.trace(this.trail, CYAN, this.dash ? 24 : 14, this.dash ? .28 : .16)
      this.trace(this.trail, 0xa8f9ff, 4, .66)
    }
    const alpha = this.invincible ? .55 : 1
    g.fillStyle(CYAN, this.dash ? .34 : .15).fillCircle(x, y, this.dash ? 31 : 26)
    this.poly(x, y, angle, [[23, 0], [-10, -15], [-4, -6], [-17, 0], [-4, 6], [-10, 15]], 0x197d9c, CYAN, alpha)
    this.poly(x, y, angle, [[13, 0], [-5, -5], [-2, 0], [-5, 5]], 0xe8feff, 0x82ecff, alpha)
  }

  private drawHazard(hazard: Hazard) {
    const g = this.g
    const active = hazard.age >= hazard.warning
    const warning = clamp(hazard.age / hazard.warning, 0, 1)
    if (hazard.type === 'zone') {
      const radius = this.zoneRadius(hazard)
      g.fillStyle(RED, active ? .29 : .08).fillCircle(hazard.x, hazard.y, radius)
      g.lineStyle(active ? 4 : 2, RED, active ? 1 : .49).strokeCircle(hazard.x, hazard.y, radius)
      if (!active) g.lineStyle(2, RED, .75).strokeCircle(hazard.x, hazard.y, 10 + warning * (radius - 10))
      g.lineStyle(2, RED, .8).lineBetween(hazard.x - 9, hazard.y - 9, hazard.x + 9, hazard.y + 9)
        .lineBetween(hazard.x + 9, hazard.y - 9, hazard.x - 9, hazard.y + 9)
      return
    }
    const row = hazard.type === 'row'
    const x = row ? EDGE : hazard.x - 23
    const y = row ? hazard.y - 23 : EDGE
    const w = row ? WIDTH - EDGE * 2 : 46
    const h = row ? 46 : HEIGHT - EDGE * 2
    g.fillStyle(RED, active ? .52 : .09 + .12 * warning).fillRect(x, y, w, h)
    g.lineStyle(active ? 3 : 1, RED, .76).strokeRect(x, y, w, h)
    if (active) {
      g.lineStyle(6, 0xffcadb, .94).lineBetween(row ? x : hazard.x, row ? hazard.y : y, row ? x + w : hazard.x, row ? hazard.y : y + h)
      return
    }
    g.lineStyle(1, RED, .44)
    for (let offset = 0; offset < (row ? w : h) - 48; offset += 24) {
      if (row) g.lineBetween(x + offset, y + h, x + offset + 46, y)
      else g.lineBetween(x, y + offset, x + w, y + offset + 46)
    }
  }

  protected comboLabel() { return `${overdriveMultiplier(this.combo)}×` }
  protected indicators() {
    return [ { label: 'Unbanked', value: this.unbanked.toLocaleString(), tone: 'gold' },
      { label: 'Dash', key: 'SPACE', value: this.cooldown === 0 ? 'READY' : `${this.cooldown.toFixed(1)}s`, progress: 1 - this.cooldown / config.dashCooldown } ]
  }
}
