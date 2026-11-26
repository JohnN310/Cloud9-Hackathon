import { games } from '../config'
import { ArcadeScene, CX, CY, CYAN, GOLD, RED, type SceneHooks } from './ArcadeScene'
import { clamp, classifyParry, parryImpactTime, parryMultiplier } from './rules'

const config = games.parry
const violet = 0xb797ff
const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]
const arrows = ['↑', '→', '↓', '←']
const target = 77
type Attack = { kind: 'standard' | 'heavy' | 'feint'; direction: number; fake: number; start: number; impact: number; window: number; revealed: boolean }

export class Parry extends ArcadeScene {
  private attack?: Attack
  private next = .62
  private recovery = 0
  private previousImpact = -10
  private previousWindow = 0
  private index = 0
  private lastDirection = 0
  private pose = -Math.PI / 2
  private defense = 0
  private hitFlash = 0
  private hint = 'GET READY'

  constructor(hooks: SceneHooks) { super('parry', hooks) }

  protected setup() {
    this.stats = { perfect: 0, great: 0, good: 0, misses: 0, dodges: 0 }
    const labels = ['W', 'D', 'S', 'A']
    angles.forEach((angle, i) => this.add.text(CX + Math.cos(angle) * 257, CY + Math.sin(angle) * 257, labels[i], {
      color: '#ab9ec8', fontFamily: 'JetBrains Mono, monospace', fontSize: '15px',
    }).setOrigin(.5).setDepth(2))
  }

  private spawnAttack() {
    this.index++
    const roll = this.random()
    let kind: Attack['kind'] = 'standard'
    if (this.index === 6 || (this.elapsed > 12 && roll < .22)) kind = 'heavy'
    if (this.index === 11 || (this.elapsed > 23 && roll >= .22 && roll < .39)) kind = 'feint'
    const direction = this.progress > .46 && this.index % 4 === 0 ? (this.lastDirection + 2) % 4 : Math.floor(this.random() * 4)
    const fake = (direction + 1 + Math.floor(this.random() * 3)) % 4
    const travel = config.travel - config.travelRamp * this.progress - Number(this.finalPhase) * .07 + (kind === 'feint' ? .18 : 0)
    const window = config.timingWindow - config.windowRamp * this.progress
    const impact = parryImpactTime(this.elapsed, travel, window, this.previousImpact, this.previousWindow, config.recovery)
    this.attack = { kind, direction, fake, start: this.elapsed, impact, window, revealed: kind !== 'feint' }
    this.lastDirection = direction
    this.hint = kind === 'heavy' ? 'DODGE · SPACE' : kind === 'feint' ? 'FEINT · WAIT' : `PARRY ${arrows[direction]}`
    this.fx.play('warning', kind === 'heavy' ? .7 : kind === 'feint' ? 1.5 : 1.1)
  }

  private clearAttack(attack: Attack) {
    this.attack = undefined
    this.previousImpact = attack.impact
    this.previousWindow = attack.window
    this.next = Math.max(this.elapsed, attack.impact) + config.attackGap - this.progress * config.gapRamp
  }

  private miss(message = 'MISS') {
    this.stats.misses++
    this.combo = 0
    this.recovery = config.recovery
    this.hitFlash = .34
    this.label(CX, CY + 116, message, '#ff7897', 29)
    this.fx.play('hit', 1.16)
    this.shake(.004, 100)
    this.burst(CX, CY, RED, 12, 130)
  }

  protected simulate(dt: number) {
    this.recovery = Math.max(0, this.recovery - dt)
    this.defense = Math.max(0, this.defense - dt)
    this.hitFlash = Math.max(0, this.hitFlash - dt)
    if (!this.attack && this.elapsed >= this.next) this.spawnAttack()
    const attack = this.attack
    if (attack && !attack.revealed && this.elapsed >= attack.start + (attack.impact - attack.start) * .46) {
      attack.revealed = true
      this.hint = `PARRY ${arrows[attack.direction]}`
      this.fx.play('warning', 1.25)
    }
    if (attack && this.elapsed - attack.impact > attack.window) {
      this.clearAttack(attack)
      this.miss()
      this.hint = 'RESET'
      return
    }
    const action = this.controls.action()
    if (action === undefined || this.recovery > 0) return
    const delta = attack ? this.elapsed - attack.impact : -1
    const timing = attack?.revealed ? classifyParry(delta, attack.window) : 'MISS'
    if (!attack || timing === 'MISS') {
      this.miss(attack?.revealed ? 'TOO EARLY' : attack ? 'FEINT' : 'NO ATTACK')
      return
    }
    this.clearAttack(attack)
    if (attack.kind === 'heavy' ? action !== 'dodge' : action !== attack.direction) {
      this.miss(attack.kind === 'heavy' ? 'DODGE HEAVIES' : 'WRONG INPUT')
      this.hint = 'RESET'
      return
    }

    this.addCombo()
    this.stats[timing.toLowerCase()]++
    if (action === 'dodge') this.stats.dodges++
    const perfect = timing === 'PERFECT'
    const base = perfect ? config.perfectScore : timing === 'GREAT' ? config.greatScore : config.goodScore
    const points = Math.round((base + (attack.kind === 'standard' ? 0 : 75)) * parryMultiplier(this.combo))
    this.score += points
    this.pose = angles[attack.direction]
    this.defense = perfect ? .36 : .25
    this.hint = timing
    const color = perfect ? GOLD : action === 'dodge' ? violet : CYAN
    this.label(CX, CY + 116, `${timing}${action === 'dodge' ? ' DODGE' : ''}  +${points}`, perfect ? '#ffe292' : '#c5f9ff', perfect ? 34 : 27)
    this.pulse(CX, CY, color, perfect ? 176 : 135, .45)
    this.burst(CX + Math.cos(this.pose) * 72, CY + Math.sin(this.pose) * 72, color, perfect ? 34 : 17, perfect ? 310 : 180)
    this.fx.play(perfect ? 'perfect' : action === 'dodge' ? 'dodge' : 'parry', 1 + Math.min(this.combo, 22) * .025)
    if (perfect) { this.hitStop = .045; this.shake(.004, 80) }
  }

  protected renderGame() {
    const { g, attack } = this
    g.fillStyle(violet, .035 + Math.min(this.combo * .003, .09)).fillCircle(CX, CY, 225)
    for (const radius of [112, 165, 225, 244]) g.lineStyle(radius === 225 ? 2 : 1, violet, radius === 225 ? .36 : .18).strokeCircle(CX, CY, radius)
    for (const angle of angles) {
      const c = Math.cos(angle), s = Math.sin(angle)
      g.lineStyle(14, violet, .043).lineBetween(CX + c * 97, CY + s * 97, CX + c * 234, CY + s * 234)
      g.lineStyle(1, violet, .25).lineBetween(CX + c * 100, CY + s * 100, CX + c * 236, CY + s * 236)
      this.poly(CX + c * 226, CY + s * 226, angle, [[7, 0], [-4, -6], [-4, 6]], 0x3e315c, violet, .55)
    }
    g.lineStyle(3, this.hitFlash ? RED : this.defense ? GOLD : violet, .8).strokeCircle(CX, CY, target)
    if (attack) this.drawAttack(attack)
    g.fillStyle(this.hitFlash ? RED : violet, this.hitFlash ? .25 : .105).fillCircle(CX, CY, 46)
    if (this.defense) {
      g.lineStyle(5, GOLD, this.defense * 2.2).beginPath().arc(CX, CY, 56, this.pose - .78, this.pose + .78).strokePath()
      g.lineStyle(2, 0xffffd4, this.defense * 2).strokeCircle(CX, CY, 43)
    }
    this.poly(CX, CY, this.pose, [[25, 0], [13, 15], [-3, 21], [-16, 12], [-20, 0], [-16, -12], [-3, -21], [13, -15]], 0x392968, violet)
    this.poly(CX, CY, this.pose, [[18, 0], [7, 8], [-8, 5], [-12, 0], [-8, -5], [7, -8]], 0x92f4ff, 0xe4ffff)
    for (const sign of [-1, 1]) this.poly(CX, CY, this.pose, [[2, sign * 17], [0, sign * 28], [-10, sign * 26], [-14, sign * 17]], 0x553681, violet)
  }

  private drawAttack(attack: Attack) {
    const delta = this.elapsed - attack.impact
    const angle = angles[attack.revealed ? attack.direction : attack.fake]
    const distance = clamp(target - (delta / (attack.impact - attack.start)) * 158, 48, 235)
    const x = CX + Math.cos(angle) * distance
    const y = CY + Math.sin(angle) * distance
    const heavy = attack.kind === 'heavy'
    const timing = attack.revealed && Math.abs(delta) <= attack.window
    const color = heavy ? GOLD : attack.revealed ? CYAN : violet
    this.g.lineStyle(timing ? 4 : 2, color, timing ? .95 : .58).strokeCircle(CX, CY, distance)
    this.g.fillStyle(color, timing ? .23 : .12).fillCircle(x, y, 30)
    const shape = heavy ? [[-22, 0], [15, -17], [15, 17]] : [[-17, -12], [14, -12], [14, 12], [-17, 12]]
    if (!attack.revealed) {
      const points = [{ x, y: y - 18 }, { x: x + 18, y }, { x, y: y + 18 }, { x: x - 18, y }]
      this.g.lineStyle(3, violet, .9).strokePoints(points, true)
    } else {
      this.poly(x, y, angle, shape, heavy ? 0x86562d : 0x147b91, color)
      this.poly(x, y, angle, [[-10, 0], [5, -6], [1, 0], [5, 6]], 0xf4ffff, 0xf4ffff)
    }
  }

  protected indicators() {
    return [{ label: 'Read', value: this.recovery ? 'RECOVERING' : this.hint, tone: this.recovery ? 'red' : '' },
      { label: 'Perfect', value: `${this.stats.perfect}` }, { label: 'Multiplier', value: `${parryMultiplier(this.combo)}×` }]
  }

  protected comboLabel() { return `${this.combo} HIT${this.combo === 1 ? '' : 'S'}` }
}
