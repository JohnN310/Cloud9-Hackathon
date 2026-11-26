import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanNickname, loadPreferences, loadScores, overallStandings, personalBest, savePreferences, saveScores, standings, submitScore, type Scores } from './storage'

const emptyScores = (): Scores => ({ overdrive: [], parry: [], clutch: [] })
const result = (score: number) => ({ score, maxCombo: 5, stats: { hits: 0 } })

afterEach(() => vi.unstubAllGlobals())

describe('local arcade scores', () => {
  it('keeps one best score per case-insensitive nickname and preserves first place on a tie', () => {
    let { scores } = submitScore(emptyScores(), 'parry', 'NOVA', result(850), 'r1', 100)
    scores = submitScore(scores, 'parry', 'Iris', result(850), 'r2', 110).scores
    const replay = submitScore(scores, 'parry', 'nova', result(800), 'r3', 200)
    expect(replay.record).toBe(false)
    expect(replay.rank).toBe(1)
    expect(replay.best).toBe(850)
    expect(standings(replay.scores.parry).map(entry => entry.id)).toEqual(['r1', 'r2'])
    const record = submitScore(replay.scores, 'parry', 'iris', result(900), 'r4', 220)
    expect(record.record).toBe(true)
    expect(record.rank).toBe(1)
    expect(personalBest(record.scores, 'parry', 'IRIS')).toBe(900)
    expect(personalBest(record.scores, 'clutch', 'IRIS')).toBe(0)
  })

  it('combines the best scores across games with configurable reference totals', () => {
    const scores = [
      { game: 'overdrive', name: 'NOVA', points: 150 }, { game: 'parry', name: 'nova', points: 100 },
      { game: 'clutch', name: 'Iris', points: 400 },
    ].reduce((board, { game, name, points }, index) => submitScore(board, game as keyof Scores, name, result(points), `r${index}`, index).scores, emptyScores())
    const standings = overallStandings(scores, { overdrive: 100, parry: 200, clutch: 400 })
    expect(standings.map(player => [player.nickname, player.total, player.games])).toEqual([['nova', 2000, 2], ['Iris', 1000, 1]])
  })

  it('round-trips scores and preferences and recovers from corrupt stored data', () => {
    const memory = new Map<string, string>()
    vi.stubGlobal('localStorage', { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value) })
    const saved = submitScore(emptyScores(), 'clutch', 'Sky', result(500), 'c1', 0).scores
    expect(saveScores(saved)).toBe(true)
    expect(loadScores()).toEqual(saved)
    expect(savePreferences({ ...loadPreferences(), nickname: 'Sky', mute: true, effects: .25 })).toBe(true)
    expect(loadPreferences()).toMatchObject({ nickname: 'Sky', mute: true, effects: .25 })
    memory.set('clutch9.scores.v1', '{corrupt')
    expect(loadScores()).toEqual(emptyScores())
    memory.set('clutch9.preferences.v1', '{"master":3,"music":-1,"nickname":42}')
    expect(loadPreferences()).toMatchObject({ master: 1, music: 0, nickname: '' })
  })

  it('limits nicknames by Unicode code point and strips control characters', () => {
    expect(cleanNickname('  Sky\u0000Nine  ')).toBe('SkyNine')
    expect(cleanNickname('á⚡🌊123456789012345')).toBe('á⚡🌊12345678901')
  })
})
