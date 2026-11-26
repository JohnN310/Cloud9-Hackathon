import type { GameId } from '../config'
import { DEFAULT_PREFERENCES, type Preferences } from './storage'

type Track = GameId | 'menu'
type Note = [number, number, number, OscillatorType, number?]
type Sound = 'hover' | 'click' | 'count' | 'go' | 'crystal' | 'bank' | 'dash' | 'warning' | 'hit'
  | 'parry' | 'perfect' | 'dodge' | 'shoot' | 'shield' | 'blast' | 'kill' | 'multi' | 'low' | 'elite' | 'finish' | 'record'

const music = {
  menu: { bpm: 104, root: 39, sequence: [0, 7, 12, 3, 0, 10, 7, 3], wave: 'sine' },
  overdrive: { bpm: 144, root: 42, sequence: [0, 0, 12, 7, 0, 3, 10, 7], wave: 'sawtooth' },
  parry: { bpm: 126, root: 38, sequence: [0, 12, 7, 12, 3, 10, 7, 15], wave: 'triangle' },
  clutch: { bpm: 156, root: 36, sequence: [0, 0, 3, 0, 7, 0, 6, 10], wave: 'square' },
} as const

const tones: Record<Sound, Note[]> = {
  hover: [[420, .04, .048, 'sine', 610]], click: [[280, .085, .16, 'triangle', 720]],
  count: [[370, .18, .19, 'triangle', 315]], go: [[420, .14, .18, 'triangle', 860], [840, .22, .12, 'sine']],
  crystal: [[540, .15, .2, 'sine', 810], [810, .1, .14, 'triangle', 1260]],
  bank: [[280, .22, .23, 'triangle', 560], [440, .36, .13, 'sine', 880], [700, .39, .1, 'sine', 1050]],
  dash: [[190, .15, .19, 'sawtooth', 440], [660, .11, .08, 'sine', 240]],
  warning: [[200, .2, .13, 'triangle', 310]], hit: [[160, .26, .24, 'sawtooth', 44]],
  parry: [[810, .1, .23, 'triangle', 350], [1400, .22, .09, 'sine', 700]],
  perfect: [[530, .24, .19, 'triangle', 1060], [1060, .28, .13, 'sine', 1590], [1590, .15, .08, 'triangle']],
  dodge: [[510, .13, .14, 'sine', 180]], shoot: [[540, .08, .14, 'triangle', 110]],
  shield: [[210, .24, .13, 'sine', 560], [420, .3, .11, 'triangle', 720]],
  blast: [[530, .36, .27, 'sawtooth', 60], [220, .4, .25, 'sine', 46]],
  kill: [[300, .16, .13, 'triangle', 600]], multi: [[390, .22, .15, 'triangle', 770], [660, .38, .14, 'triangle', 990]],
  low: [[165, .17, .2, 'sine', 130]], elite: [[64, .6, .29, 'sawtooth', 96], [88, .54, .2, 'triangle', 52]],
  finish: [[320, .45, .16, 'triangle', 160], [480, .43, .11, 'sine', 320]],
  record: [[440, .24, .16, 'triangle'], [554, .25, .17, 'triangle'], [659, .32, .18, 'triangle'], [880, .55, .16, 'sine']],
}

class ArcadeAudio {
  private context?: AudioContext
  private master?: GainNode
  private musicBus?: GainNode
  private effects?: GainNode
  private trackBus?: GainNode
  private timer?: number
  private preferences = DEFAULT_PREFERENCES
  private track: Track = 'menu'
  private beatIndex = 0
  private nextBeat = 0
  private paused = false

  unlock() {
    try {
      if (!this.context) {
        const context = new AudioContext()
        this.context = context
        this.master = context.createGain()
        this.musicBus = context.createGain()
        this.effects = context.createGain()
        this.musicBus.connect(this.master)
        this.effects.connect(this.master)
        this.master.connect(context.destination)
        this.apply(this.preferences)
        this.setTrack(this.track, true)
        this.timer = window.setInterval(() => this.schedule(), 45)
      }
      if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
    } catch { /* Audio can be unavailable on a booth device without affecting play. */ }
  }

  apply(preferences: Preferences) {
    this.preferences = preferences
    const time = this.context?.currentTime ?? 0
    this.master?.gain.setTargetAtTime(preferences.mute ? 0 : preferences.master, time, .05)
    this.musicBus?.gain.setTargetAtTime(preferences.music * (this.paused ? 0.15 : 1), time, .12)
    this.effects?.gain.setTargetAtTime(preferences.effects, time, .05)
  }

  setPaused(paused: boolean) { this.paused = paused; this.apply(this.preferences) }

  setTrack(track: Track, force = false) {
    const changed = this.track !== track
    this.track = track
    if (!this.context || !this.musicBus || (!force && !changed)) return
    const now = this.context.currentTime
    const old = this.trackBus
    if (old) {
      old.gain.cancelScheduledValues(now)
      old.gain.setTargetAtTime(0, now, 0.12)
      window.setTimeout(() => old.disconnect(), 650)
    }
    this.trackBus = this.context.createGain()
    this.trackBus.gain.setValueAtTime(0, now)
    this.trackBus.gain.linearRampToValueAtTime(1, now + .6)
    this.trackBus.connect(this.musicBus)
    this.beatIndex = 0
    this.nextBeat = now + .08
  }

  play(sound: Sound, pitch = 1) {
    if (!this.context || !this.effects || this.preferences.mute || this.context.state !== 'running') return
    const now = this.context.currentTime
    const step = ['bank', 'perfect', 'multi', 'record'].includes(sound) ? .076 : .018
    tones[sound].forEach(([frequency, length, gain, wave, end], index) =>
      this.note(this.effects!, now + index * step, frequency * pitch, length, gain, wave, end ? end * pitch : undefined))
  }

  private schedule() {
    if (!this.context || !this.trackBus || this.context.state !== 'running') return
    const { currentTime } = this.context
    if (this.nextBeat < currentTime) this.nextBeat = currentTime + .035
    const track = music[this.track]
    const step = 30 / track.bpm
    while (this.nextBeat < currentTime + .16) {
      const index = this.beatIndex++
      const time = this.nextBeat
      const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12)
      const bass = frequency(track.root + track.sequence[index % 8])
      this.note(this.trackBus, time, bass, step * .82, .16, track.wave)
      if (index % 2 === 0) this.note(this.trackBus, time, 116, .19, .27, 'sine', 42)
      if (index % 4 === 2) this.note(this.trackBus, time, 320, .085, .06, 'triangle', 125)
      if (index % 2 === 1) this.note(this.trackBus, time, 1950, .038, .037, 'square', 1230)
      if (index % 4 === 0 || index % 8 === 7) this.note(this.trackBus, time, bass * 8, step * 1.7, .07, 'sine')
      if (index % 8 === 0) this.note(this.trackBus, time, bass * 4 * 2 ** (7 / 12), step * 3.5, .055, 'triangle')
      this.nextBeat += step
    }
  }

  private note(bus: GainNode, time: number, frequency: number, length: number, volume: number, wave: OscillatorType, end?: number) {
    const context = this.context!
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.type = wave
    oscillator.frequency.setValueAtTime(frequency, time)
    if (end) oscillator.frequency.exponentialRampToValueAtTime(end, time + length)
    envelope.gain.setValueAtTime(.0001, time)
    envelope.gain.linearRampToValueAtTime(volume, time + .008)
    envelope.gain.exponentialRampToValueAtTime(.0001, time + length)
    oscillator.connect(envelope).connect(bus)
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
    oscillator.start(time)
    oscillator.stop(time + length + .008)
  }

  dispose() {
    if (this.timer !== undefined) window.clearInterval(this.timer)
    void this.context?.close().catch(() => {})
    this.context = undefined
    this.trackBus = undefined
  }
}

export const audio = new ArcadeAudio()
