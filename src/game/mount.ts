import Phaser from 'phaser'
import type { GameId } from '../config'
import { HEIGHT, WIDTH, type SceneHooks } from './ArcadeScene'
import { Clutch } from './Clutch'
import { Overdrive } from './Overdrive'
import { Parry } from './Parry'

const scenes = { overdrive: Overdrive, parry: Parry, clutch: Clutch }

export function mountGame(parent: HTMLElement, id: GameId, hooks: SceneHooks) {
  const game = new Phaser.Game({
    type: Phaser.AUTO, parent, width: WIDTH, height: HEIGHT, backgroundColor: '#080e18',
    scene: [new scenes[id](hooks)], audio: { noAudio: true },
    input: { keyboard: false, gamepad: false },
    render: { antialias: true, powerPreference: 'high-performance' },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    banner: false, disableContextMenu: true,
  })
  return () => game.destroy(true)
}
