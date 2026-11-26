import { games } from '../config'
import { ArcadeScene, CX, CY, CYAN, EDGE, GOLD, HEIGHT, RED, WIDTH, type SceneHooks } from './ArcadeScene'
import { clamp, segmentHit } from './rules'

const config = games.clutch
const orange = 0xffa384
type EnemyKind = 'melee' | 'ranged' | 'fast' | 'guard' | 'elite'
type Point = { x: number; y: number }
type Enemy = Point & { kind: EnemyKind; hp: number; angle: number; wind: number; cooldown: number; guard: number; born: number }
type Shot = Point & { dx: number; dy: number; life: number; hostile: boolean; damage: number; dodged: boolean }
type Zone = Point & { age: number; handled: boolean }

const enemyStats = {
  melee: { hp: 3, radius: 16, color: 0xff687c, score: 180, speed: 1, damage: 23 },
  ranged: { hp: 3, radius: 16, color: 0xc69aff, score: 235, speed: .79, damage: 19 },
  fast: { hp: 2, radius: 13, color: 0xffc06d, score: 210, speed: 1.51, damage: 17 },
  guard: { hp: 5, radius: 19, color: 0x8fb9ff, score: 330, speed: .7, damage: 28 },
  elite: { hp: 17, radius: 30, color: 0xff799d, score: 1050, speed: .77, damage: 32 },
}

export class Clutch extends ArcadeScene {
  private player = { x: CX, y: CY, angle: 0, hp: 100 }
  private enemies: Enemy[] = []
  private shots: Shot[] = []
  private zones: Zone[] = []
  private trail: Point[] = []
  private trailAt = 0
  private nextWave = .6
  private nextZone = 27
  private wave = 0
  private nextLow = 0
  private elite = false
  private fireWait = 0
  private dashWait = 0
  private shieldWait = 0
  private blastWait = 0
  private dashLeft = 0
  private shieldLeft = 0
  private safe = 0
  private respawn = 0
  private dashDirection = { x: 1, y: 0 }
  private blast?: { x: number; y: number; angle: number; left: number }
  private fired = 0
  private landed = 0
  private focus = 0
  private lastKill = -10
  private recentKills: number[] = []
  private lastBlock = -10
  private lastDodge = -10

  constructor(hooks: SceneHooks) { super('clutch', hooks) }

  protected setup() { this.stats = { kills: 0, accuracy: 0, blocks: 0, dodges: 0, multiKills: 0, deaths: 0 } }

  private spawn(kind: EnemyKind) {
    const points = [{ x: 80, y: 95 }, { x: 80, y: HEIGHT - 95 }, { x: WIDTH - 80, y: 95 }, { x: WIDTH - 80, y: HEIGHT - 95 },
      { x: CX, y: EDGE + 30 }, { x: CX, y: HEIGHT - EDGE - 30 }]
    const valid = points.filter(p => Math.hypot(p.x - this.player.x, p.y - this.player.y) > 240
      && this.enemies.every(enemy => Math.hypot(p.x - enemy.x, p.y - enemy.y) > 60))
    const point = valid[Math.floor(this.random() * valid.length)] ?? points.sort((a, b) => Math.hypot(b.x - this.player.x, b.y - this.player.y) - Math.hypot(a.x - this.player.x, a.y - this.player.y))[0]
    this.enemies.push({ ...point, kind, hp: enemyStats[kind].hp, angle: Math.atan2(this.player.y - point.y, this.player.x - point.x), wind: 0,
      cooldown: .8 + this.random() * .6, guard: 0, born: .5 })
    this.pulse(point.x, point.y, enemyStats[kind].color, 55, .55)
  }

  protected simulate(dt: number) {
    const { player } = this
    this.fireWait = Math.max(0, this.fireWait - dt)
    this.dashWait = Math.max(0, this.dashWait - dt)
    this.shieldWait = Math.max(0, this.shieldWait - dt)
    this.blastWait = Math.max(0, this.blastWait - dt)
    this.dashLeft = Math.max(0, this.dashLeft - dt)
    this.shieldLeft = Math.max(0, this.shieldLeft - dt)
    this.safe = Math.max(0, this.safe - dt)
    if (this.blast && (this.blast.left -= dt) <= 0) this.blast = undefined
    if (this.elapsed - this.lastKill > 5) this.combo = 0
    if (this.respawn > 0) {
      this.respawn = Math.max(0, this.respawn - dt)
      if (this.respawn === 0) this.revive()
    } else {
      player.angle = Math.atan2(this.controls.y - player.y, this.controls.x - player.x)
      const move = this.controls.move(false)
      if (this.controls.pressed('KeyQ') && this.dashWait === 0) {
        this.dashWait = config.dashCooldown
        this.dashLeft = config.dashDuration
        this.dashDirection = (move.x || move.y) ? move : { x: Math.cos(player.angle), y: Math.sin(player.angle) }
        this.pulse(player.x, player.y, CYAN, 64)
        this.fx.play('dash')
      }
      if (this.controls.pressed('KeyE') && this.shieldWait === 0) {
        this.shieldWait = config.shieldCooldown
        this.shieldLeft = config.shieldDuration
        this.pulse(player.x, player.y, CYAN, 60)
        this.fx.play('shield')
      }
      const moving = this.dashLeft ? this.dashDirection : move
      const speed = this.dashLeft ? config.dashSpeed : config.speed
      player.x = clamp(player.x + moving.x * speed * dt, EDGE + 18, WIDTH - EDGE - 18)
      player.y = clamp(player.y + moving.y * speed * dt, EDGE + 18, HEIGHT - EDGE - 18)
      if (this.elapsed >= this.trailAt) {
        this.trail.push({ x: player.x, y: player.y })
        if (this.trail.length > 13) this.trail.shift()
        this.trailAt = this.elapsed + .026
      }
      if (this.controls.pressed('KeyR') && this.blastWait === 0) this.energyBlast()
      if (this.controls.firing() && this.fireWait === 0) {
        this.fireWait = config.shotInterval
        this.fire(player, player.angle, 810, false, 1)
        this.fired++
        this.fx.play('shoot')
      }
      if (player.hp <= 30 && this.elapsed >= this.nextLow) { this.nextLow = this.elapsed + 1.7; this.fx.play('low') }
    }

    if (this.elapsed >= this.nextWave) {
      this.wave++
      const cap = this.finalPhase ? 13 : 7 + Math.floor(this.progress * 4)
      const count = this.wave === 1 ? 2 : 1 + Number(this.progress > .24) + Number(this.finalPhase)
      for (let i = 0; i < count && this.enemies.length < cap; i++) {
        const roll = this.random()
        const kind = this.wave >= 7 && roll < .22 ? 'guard' : this.wave >= 5 && roll < .46 ? 'fast' : this.wave >= 3 && roll < .76 ? 'ranged' : 'melee'
        this.spawn(kind)
      }
      this.nextWave = this.elapsed + config.waveInterval - this.progress * 1.05
    }
    if (!this.elite && this.finalPhase) {
      this.elite = true
      this.spawn('elite')
      this.label(CX, 104, 'ELITE DRONE INBOUND', '#ffb19e', 39, 1.55)
      this.fx.play('elite')
    }
    if (this.elapsed >= this.nextZone) {
      this.nextZone = this.elapsed + (this.finalPhase ? 4.2 : 7)
      this.zones.push({ x: player.x, y: player.y, age: 0, handled: false })
      this.fx.play('warning')
    }
    this.updateEnemies(dt)
    this.updateShots(dt)
    this.updateZones(dt)
    this.enemies = this.enemies.filter(enemy => enemy.hp > 0)
  }

  private fire(point: Point, angle: number, speed: number, hostile: boolean, damage: number) {
    this.shots.push({ x: point.x + Math.cos(angle) * 21, y: point.y + Math.sin(angle) * 21,
      dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, life: hostile ? 3.2 : 1.65, hostile, damage, dodged: false })
  }

  private updateEnemies(dt: number) {
    const player = this.player
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue
      if (enemy.born > 0) { enemy.born -= dt; continue }
      const data = enemyStats[enemy.kind]
      const distance = Math.hypot(player.x - enemy.x, player.y - enemy.y)
      const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x)
      const ranged = enemy.kind === 'ranged' || enemy.kind === 'elite'
      enemy.cooldown = Math.max(0, enemy.cooldown - dt)
      enemy.guard = Math.max(0, enemy.guard - dt)
      if (enemy.wind > 0) {
        enemy.wind = Math.max(0, enemy.wind - dt)
        if (enemy.wind > 0) continue
        enemy.cooldown = ranged ? (enemy.kind === 'elite' ? 1.35 : 2.1) : 1.28
        if (ranged) {
          const offsets = enemy.kind === 'elite' ? [-.19, 0, .19] : [0]
          offsets.forEach(offset => this.fire(enemy, enemy.angle + offset, enemy.kind === 'elite' ? 420 : 330, true, data.damage))
        } else {
          const range = enemy.kind === 'fast' ? 73 : 66
          if (enemy.kind === 'fast') {
            enemy.x = clamp(enemy.x + Math.cos(enemy.angle) * 30, EDGE + 16, WIDTH - EDGE - 16)
            enemy.y = clamp(enemy.y + Math.sin(enemy.angle) * 30, EDGE + 16, HEIGHT - EDGE - 16)
          }
          this.pulse(enemy.x, enemy.y, data.color, range, .21)
          if (this.respawn === 0 && distance < range && Math.cos(angle - enemy.angle) > .25) this.takeDamage(data.damage)
        }
        continue
      }
      if (this.respawn > 0) continue
      if (enemy.kind !== 'guard' || enemy.guard === 0) enemy.angle = angle
      if (!enemy.cooldown && distance < (ranged ? 530 : enemy.kind === 'fast' ? 55 : 46)) {
        enemy.angle = angle
        enemy.wind = ranged ? .62 : .42
        if (enemy.kind === 'guard') enemy.guard = 1.23
        if (ranged) this.fx.play('warning', enemy.kind === 'elite' ? .66 : .92)
        continue
      }
      let dx = 0, dy = 0
      const speed = (config.enemySpeed + this.progress * config.enemySpeedRamp) * data.speed
      const desired = ranged ? (distance < 190 ? -.65 : distance > 270 ? 1 : 0) : (distance > 34 ? 1 : 0)
      dx += Math.cos(angle) * speed * desired; dy += Math.sin(angle) * speed * desired
      for (const other of this.enemies) {
        if (other === enemy || other.hp <= 0) continue
        const gap = Math.hypot(other.x - enemy.x, other.y - enemy.y)
        if (gap > 0 && gap < 41) {
          dx += (enemy.x - other.x) / gap * (41 - gap) * 5
          dy += (enemy.y - other.y) / gap * (41 - gap) * 5
        }
      }
      enemy.x = clamp(enemy.x + dx * dt, EDGE + 16, WIDTH - EDGE - 16)
      enemy.y = clamp(enemy.y + dy * dt, EDGE + 16, HEIGHT - EDGE - 16)
    }
  }

  private updateShots(dt: number) {
    this.shots = this.shots.filter(shot => {
      const oldX = shot.x, oldY = shot.y
      shot.x += shot.dx * dt; shot.y += shot.dy * dt; shot.life -= dt
      if (shot.life <= 0 || shot.x < EDGE || shot.x > WIDTH - EDGE || shot.y < EDGE || shot.y > HEIGHT - EDGE) {
        if (!shot.hostile) this.focus = 0
        return false
      }
      if (shot.hostile) {
        if (this.respawn > 0 || !segmentHit(oldX, oldY, shot.x, shot.y, this.player.x, this.player.y, 19)) return true
        if (this.dashLeft) {
          if (!shot.dodged) { shot.dodged = true; this.rewardDodge() }
          return true
        }
        this.takeDamage(shot.damage)
        return false
      }
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || enemy.born > 0 || !segmentHit(oldX, oldY, shot.x, shot.y, enemy.x, enemy.y, enemyStats[enemy.kind].radius + 2)) continue
        const sourceAngle = Math.atan2(-shot.dy, -shot.dx)
        if (enemy.kind === 'guard' && Math.cos(sourceAngle - enemy.angle) > .4) {
          enemy.guard = Math.max(enemy.guard, .72)
          this.focus = 0
          this.burst(shot.x, shot.y, 0x8fb9ff, 5)
          this.label(enemy.x, enemy.y - 29, 'GUARDED', '#a9c7ff', 15, .5)
          return false
        }
        this.landed++
        this.focus++
        if (this.focus % 4 === 0) this.award(95, this.player.x, this.player.y - 31, '#b8faff')
        this.damageEnemy(enemy, shot.damage, false)
        return false
      }
      return true
    })
  }

  private updateZones(dt: number) {
    this.zones = this.zones.filter(zone => {
      zone.age += dt
      if (zone.age > 1.6) return false
      if (zone.age >= 1.15 && !zone.handled && this.respawn === 0 && Math.hypot(zone.x - this.player.x, zone.y - this.player.y) < 95) {
        zone.handled = true
        this.takeDamage(24)
      }
      return true
    })
  }

  private revive() {
    const spots = [{ x: CX, y: CY }, { x: 140, y: CY }, { x: WIDTH - 140, y: CY }, { x: CX, y: 120 }, { x: CX, y: HEIGHT - 120 }]
    const gap = (point: Point) => Math.min(9999, ...this.enemies.map(enemy => Math.hypot(enemy.x - point.x, enemy.y - point.y)))
    const point = spots.sort((a, b) => gap(b) - gap(a))[0]
    Object.assign(this.player, point, { hp: 100 })
    this.trail.length = 0
    this.safe = 1.6
    this.pulse(point.x, point.y, CYAN, 78)
  }

  private rewardDodge() {
    this.stats.dodges++
    this.lastDodge = this.elapsed
    this.award(config.dodgeScore, this.player.x, this.player.y + 26)
    this.fx.play('dodge')
  }

  private takeDamage(damage: number) {
    const { player } = this
    if (this.dashLeft) { this.rewardDodge(); return }
    if (this.shieldLeft) {
      this.stats.blocks++
      this.lastBlock = this.elapsed
      this.award(config.blockScore, player.x, player.y + 33)
      this.pulse(player.x, player.y, CYAN, 63, .24)
      this.fx.play('shield', 1.22)
      return
    }
    if (this.safe || this.respawn) return
    player.hp = Math.max(0, player.hp - damage)
    this.burst(player.x, player.y, RED, 16)
    this.label(player.x, player.y - 36, `−${damage} HP`, '#ff8192', 23)
    this.fx.play('hit')
    this.shake(.008)
    this.safe = .55
    if (player.hp > 0) return
    this.combo = 0
    this.focus = 0
    this.recentKills = []
    this.stats.deaths++
    this.score = Math.max(0, this.score - config.respawnPenalty)
    this.respawn = 1.28
    this.label(CX, CY - 24, `RESET  −${config.respawnPenalty}`, '#ff8b9c', 38, 1.15)
  }

  private energyBlast() {
    const { x, y, angle } = this.player
    this.blastWait = config.blastCooldown
    this.blast = { x, y, angle, left: .32 }
    this.fx.play('blast')
    this.pulse(x, y, orange, 95)
    this.shake(.005)
    let hit = false
    for (const enemy of this.enemies) {
      const dx = enemy.x - x, dy = enemy.y - y
      const along = dx * Math.cos(angle) + dy * Math.sin(angle)
      const across = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle))
      if (enemy.hp <= 0 || enemy.born > 0 || along < -12 || along > 435 || across > 39 + along * .057 + enemyStats[enemy.kind].radius) continue
      this.damageEnemy(enemy, 6, true)
      hit = true
    }
    if (hit && this.elapsed - Math.max(this.lastBlock, this.lastDodge) < 3) {
      this.lastBlock = this.lastDodge = -10
      this.score += config.abilityComboScore
      this.label(x, y - 44, `ABILITY COMBO +${config.abilityComboScore}`, '#ffc182', 27)
      this.fx.play('multi')
    }
  }

  private damageEnemy(enemy: Enemy, damage: number, blast: boolean) {
    enemy.hp -= damage
    const data = enemyStats[enemy.kind]
    if (enemy.hp > 0) {
      this.label(enemy.x, enemy.y - data.radius - 8, `${damage * 10}`, blast ? '#ffca8d' : '#f7fcff', 17, .45)
      this.burst(enemy.x, enemy.y, CYAN, 4, 95)
      return
    }
    this.stats.kills++
    this.addCombo()
    this.lastKill = this.elapsed
    this.recentKills = this.recentKills.filter(time => this.elapsed - time <= 1.28)
    this.recentKills.push(this.elapsed)
    const lowHealth = this.player.hp <= 30 && this.player.hp > 0
    const points = data.score + Math.min(this.combo - 1, 9) * 28 + (lowHealth ? 155 : 0)
    this.award(points, enemy.x, enemy.y - 23, lowHealth ? '#ffd894' : '#c5f9ff')
    if (this.recentKills.length >= 2) {
      const count = this.recentKills.length
      this.stats.multiKills++
      this.score += 115 * count
      this.label(CX, 97, `${count}× MULTI-KILL  +${115 * count}`, '#ffb880', 35, 1.05)
      this.fx.play('multi', 1 + Math.min(count, 5) * .06)
    } else this.fx.play('kill', 1 + Math.min(this.combo, 10) * .06)
    this.burst(enemy.x, enemy.y, data.color, enemy.kind === 'elite' ? 42 : 16, 225)
    this.pulse(enemy.x, enemy.y, data.color, enemy.kind === 'elite' ? 110 : 48)
  }

  protected beforeFinish() { this.stats.accuracy = this.fired ? Math.round(this.landed / this.fired * 100) : 0 }

  protected renderGame() {
    const { g, player } = this
    g.lineStyle(1, orange, .13).strokeCircle(CX, CY, 117).strokeCircle(CX, CY, 208)
    g.lineStyle(2, orange, .21).strokeRect(CX - 143, CY - 94, 286, 188)
    for (const zone of this.zones) {
      const active = zone.age >= 1.15
      g.fillStyle(RED, active ? .31 : .085).fillCircle(zone.x, zone.y, 87)
      g.lineStyle(active ? 4 : 2, RED, .78).strokeCircle(zone.x, zone.y, 87)
      if (!active) g.lineStyle(2, RED, .57).strokeCircle(zone.x, zone.y, 87 * (zone.age / 1.15))
      g.lineStyle(2, RED, .72).lineBetween(zone.x - 11, zone.y - 11, zone.x + 11, zone.y + 11)
        .lineBetween(zone.x + 11, zone.y - 11, zone.x - 11, zone.y + 11)
    }
    for (const enemy of this.enemies) this.drawEnemy(enemy)
    for (const shot of this.shots) {
      const color = shot.hostile ? 0xff8197 : CYAN
      g.lineStyle(shot.hostile ? 7 : 5, color, .25).lineBetween(shot.x - shot.dx * .024, shot.y - shot.dy * .024, shot.x, shot.y)
      g.lineStyle(3, color, .9).lineBetween(shot.x - shot.dx * .014, shot.y - shot.dy * .014, shot.x, shot.y)
      g.fillStyle(0xfff5f8).fillCircle(shot.x, shot.y, shot.hostile ? 3.5 : 2.5)
    }
    if (this.blast) {
      const { x, y, angle, left } = this.blast
      const alpha = left / .32
      this.poly(x, y, angle, [[8, -21], [435, -64], [451, 0], [435, 64], [8, 21]], orange, 0xffdac4, alpha * .53)
      this.poly(x, y, angle, [[12, -7], [443, -17], [453, 0], [443, 17], [12, 7]], 0xfff2d6, 0xffddb2, alpha)
    }
    if (this.respawn > 0) return
    const { x, y, angle } = player
    if (this.motion) this.trace(this.trail, CYAN, this.dashLeft ? 27 : 8, this.dashLeft ? .43 : .17)
    g.fillStyle(CYAN, .14).fillCircle(x, y, 29)
    if (this.shieldLeft || this.safe) {
      g.fillStyle(CYAN, this.shieldLeft ? .16 : .06).fillCircle(x, y, 34)
      g.lineStyle(this.shieldLeft ? 3 : 1, CYAN, .76).strokeCircle(x, y, 34)
    }
    this.poly(x, y, angle, [[16, 0], [8, -9], [-3, -16], [-16, -9], [-16, 9], [-3, 16], [8, 9]], 0x15667e, CYAN)
    this.poly(x, y, angle, [[8, -9], [5, -16], [-5, -18], [-8, -12], [-4, -8]], 0x367a96, CYAN)
    this.poly(x, y, angle, [[11, -4], [3, -8], [-5, -4], [-5, 5], [3, 8], [11, 3]], 0x235974, 0x91ecff)
    this.poly(x, y, angle, [[7, -4], [7, 4], [3, 6], [3, -6]], 0xbdfbff, 0xe8fdff)
    this.poly(x, y, angle, [[26, 8], [26, 13], [3, 15], [-7, 11], [3, 7]], 0x76dff7, 0xc1faff)
    g.fillStyle(0x1d2834).fillRect(x - 22, y + 30, 44, 4)
    g.fillStyle(player.hp <= 30 ? RED : CYAN).fillRect(x - 22, y + 30, 44 * player.hp / 100, 4)
    const ax = this.controls.x, ay = this.controls.y
    if (ax > EDGE && ax < WIDTH - EDGE && ay > EDGE && ay < HEIGHT - EDGE) {
      g.lineStyle(1.5, CYAN, .67).strokeCircle(ax, ay, 10)
      g.lineBetween(ax - 15, ay, ax - 6, ay).lineBetween(ax + 6, ay, ax + 15, ay)
      g.lineBetween(ax, ay - 15, ax, ay - 6).lineBetween(ax, ay + 6, ax, ay + 15)
    }
  }

  private drawEnemy(enemy: Enemy) {
    const { g } = this
    const { x, y, angle, kind } = enemy
    const { radius: size, color, hp } = enemyStats[kind]
    if (enemy.wind > 0) {
      const reach = kind === 'elite' ? 585 : kind === 'ranged' ? 525 : 66
      const width = kind === 'elite' ? 34 : kind === 'ranged' ? 9 : 25
      this.poly(x, y, angle, [[4, -width * .4], [reach, -width], [reach, width], [4, width * .4]], color, color, .25)
    }
    g.fillStyle(color, .1).fillCircle(x, y, size + 11)
    const shape = kind === 'fast' ? [[1.3, 0], [-.75, 1], [-.55, 0], [-.75, -1]]
      : kind === 'ranged' ? [[1, 0], [0, 1], [-1, 0], [0, -1]]
        : [[1, -.52], [1, .52], [0, 1], [-1, .52], [-1, -.52], [0, -1]]
    this.poly(x, y, angle, shape.map(([px, py]) => [px * size, py * size]), 0x542b4b, color, enemy.born > 0 ? .42 : 1)
    g.fillStyle(color, .94).fillCircle(x + Math.cos(angle) * size * .3, y + Math.sin(angle) * size * .3, kind === 'elite' ? 8 : 4.5)
    if (kind === 'guard') g.lineStyle(4, color, .88).beginPath().arc(x, y, size + 7, angle - 1.16, angle + 1.16).strokePath()
    if (kind === 'elite') g.lineStyle(2, color, .66).strokeCircle(x, y, size + 9)
    if (enemy.hp < hp || kind === 'elite') {
      g.fillStyle(0x252336).fillRect(x - size, y - size - 10, size * 2, 4)
      g.fillStyle(color).fillRect(x - size, y - size - 10, size * 2 * Math.max(0, enemy.hp) / hp, 4)
    }
  }

  protected indicators() {
    const ability = (label: string, key: string, wait: number, cooldown: number, active = false) => ({
      label, key, value: active ? 'ACTIVE' : wait ? `${wait.toFixed(1)}s` : 'READY', progress: active ? 1 : 1 - wait / cooldown,
    })
    return [{ label: 'Health', value: `${this.player.hp} HP`, progress: this.player.hp / 100, tone: this.player.hp <= 30 ? 'red' : '' },
      ability('Dash', 'Q', this.dashWait, config.dashCooldown, this.dashLeft > 0),
      ability('Shield', 'E', this.shieldWait, config.shieldCooldown, this.shieldLeft > 0),
      ability('Blast', 'R', this.blastWait, config.blastCooldown)]
  }

  protected comboLabel() { return `${this.combo} KILL${this.combo === 1 ? '' : 'S'}` }
}
