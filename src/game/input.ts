import Phaser from 'phaser'

const keys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyR', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'Space'])
const directions = [ ['KeyW', 'ArrowUp'], ['KeyD', 'ArrowRight'], ['KeyS', 'ArrowDown'], ['KeyA', 'ArrowLeft'] ]

export class GameInput {
  private held = new Set<string>()
  private presses: string[] = []
  private mousePressed = false
  private mouseHeld = false
  x = 800
  y = 300
  enabled = true

  constructor(private scene: Phaser.Scene) {
    window.addEventListener('keydown', this.down)
    window.addEventListener('keyup', this.up)
    window.addEventListener('pointerup', this.release)
    window.addEventListener('blur', this.clear)
    scene.input.on('pointermove', this.aim)
    scene.input.on('pointerdown', this.fire)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.dispose)
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.dispose)
  }

  private down = (event: KeyboardEvent) => {
    if (!this.enabled || !keys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.target instanceof HTMLElement && event.target.closest('button, input, textarea, select, [contenteditable]')) return
    event.preventDefault()
    if (event.repeat || this.held.has(event.code)) return
    this.held.add(event.code)
    this.presses.push(event.code)
  }

  private up = (event: KeyboardEvent) => { this.held.delete(event.code) }
  private aim = (pointer: Phaser.Input.Pointer) => { this.x = pointer.x; this.y = pointer.y }
  private fire = (pointer: Phaser.Input.Pointer) => {
    if (!this.enabled || pointer.button !== 0) return
    this.aim(pointer)
    this.mousePressed = true
    this.mouseHeld = true
    this.scene.game.canvas.focus({ preventScroll: true })
  }
  private release = () => { this.mouseHeld = false }

  clear = () => { this.held.clear(); this.presses.length = 0; this.mouseHeld = false; this.mousePressed = false }

  move(arrows = true) {
    const active = (index: number) => directions[index].slice(0, arrows ? 2 : 1).some(key => this.held.has(key)) ? 1 : 0
    const x = active(1) - active(3)
    const y = active(2) - active(0)
    const length = Math.hypot(x, y) || 1
    return { x: x / length, y: y / length }
  }

  pressed(key: string) { const index = this.presses.indexOf(key); return index >= 0 && !!this.presses.splice(index, 1).length }

  action() {
    const key = this.presses.shift()
    if (key === 'Space') return 'dodge'
    const direction = directions.findIndex(aliases => aliases.some(alias => alias === key))
    return direction >= 0 ? direction : undefined
  }

  firing() { const active = this.mouseHeld || this.mousePressed; this.mousePressed = false; return active }
  flush() { this.presses.length = 0 }

  private dispose = () => {
    window.removeEventListener('keydown', this.down)
    window.removeEventListener('keyup', this.up)
    window.removeEventListener('pointerup', this.release)
    window.removeEventListener('blur', this.clear)
    this.scene.input?.off('pointermove', this.aim)
    this.scene.input?.off('pointerdown', this.fire)
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.dispose)
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.dispose)
  }
}
