import { gameIds, NORMALIZATION, type GameId } from '../config'

export type RoundResult = { score: number; maxCombo: number; stats: Record<string, number> }
export type ScoreEntry = RoundResult & { id: string; nickname: string; at: number }
export type Scores = Record<GameId, ScoreEntry[]>
export type Preferences = { nickname: string; master: number; music: number; effects: number; mute: boolean; reducedMotion: boolean; kiosk: boolean }

export const DEFAULT_PREFERENCES: Preferences = {
  nickname: '', master: 0.72, music: 0.48, effects: 0.72, mute: false, reducedMotion: false, kiosk: true,
}

const scoresKey = 'clutch9.scores.v1'
const settingsKey = 'clutch9.preferences.v1'

function read(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

export function cleanNickname(value: string) {
  return Array.from(value.replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, 14).join('')
}

export function loadPreferences(): Preferences {
  const stored = read(settingsKey) as Partial<Preferences> | null
  const preferences = { ...DEFAULT_PREFERENCES }
  if (!stored || typeof stored !== 'object') {
    preferences.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    return preferences
  }
  for (const key of ['master', 'music', 'effects'] as const) {
    const value = stored[key]
    if (typeof value === 'number' && Number.isFinite(value)) preferences[key] = Math.max(0, Math.min(1, value))
  }
  for (const key of ['mute', 'reducedMotion', 'kiosk'] as const) {
    if (typeof stored[key] === 'boolean') preferences[key] = stored[key]
  }
  if (typeof stored.nickname === 'string') preferences.nickname = cleanNickname(stored.nickname)
  return preferences
}

export const savePreferences = (prefs: Preferences) => write(settingsKey, prefs)
export const playerKey = (nickname: string) => cleanNickname(nickname).toLowerCase()
export const orderScores = (a: ScoreEntry, b: ScoreEntry) => b.score - a.score || a.at - b.at || a.id.localeCompare(b.id)

function isEntry(value: unknown): value is ScoreEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<ScoreEntry>
  return typeof entry.id === 'string' && typeof entry.nickname === 'string' && !!cleanNickname(entry.nickname)
    && typeof entry.score === 'number' && Number.isFinite(entry.score) && entry.score >= 0
    && typeof entry.at === 'number' && Number.isFinite(entry.at) && Math.abs(entry.at) <= 8.64e15
    && typeof entry.maxCombo === 'number' && Number.isFinite(entry.maxCombo)
    && !!entry.stats && typeof entry.stats === 'object' && Object.values(entry.stats).every(Number.isFinite)
}

export function loadScores(): Scores {
  const stored = read(scoresKey) as Partial<Record<GameId, unknown>> | null
  const scores: Scores = { overdrive: [], parry: [], clutch: [] }
  for (const game of gameIds) {
    const list = stored?.[game]
    if (Array.isArray(list)) scores[game] = list.filter(isEntry).sort(orderScores)
  }
  return scores
}

export function standings(entries: ScoreEntry[]) {
  const seen = new Set<string>()
  return [...entries].sort(orderScores).filter(entry => {
    const name = playerKey(entry.nickname)
    if (seen.has(name)) return false
    seen.add(name)
    return true
  })
}

export function personalBest(scores: Scores, game: GameId, nickname: string) {
  return standings(scores[game]).find(entry => playerKey(entry.nickname) === playerKey(nickname))?.score ?? 0
}

export function submitScore(scores: Scores, game: GameId, nickname: string, result: RoundResult, id: string, at: number) {
  const entry = { ...result, id, nickname: cleanNickname(nickname), at }
  const previousBest = personalBest(scores, game, nickname)
  const entries = scores[game].some(existing => existing.id === id) ? scores[game] : [...scores[game], entry]
  const updated = { ...scores, [game]: standings(entries) }
  const rank = updated[game].findIndex(item => playerKey(item.nickname) === playerKey(nickname)) + 1
  return { scores: updated, rank, best: Math.max(previousBest, result.score), record: result.score > previousBest }
}

export const saveScores = (scores: Scores) => write(scoresKey, scores)

export function overallStandings(scores: Scores, reference = NORMALIZATION) {
  const players = new Map<string, { nickname: string; total: number; games: number; at: number }>()
  for (const game of gameIds) {
    for (const entry of standings(scores[game])) {
      const name = playerKey(entry.nickname)
      const player = players.get(name) ?? { nickname: entry.nickname, total: 0, games: 0, at: entry.at }
      player.total += entry.score / reference[game] * 1000
      player.games += 1
      if (entry.at > player.at) { player.at = entry.at; player.nickname = entry.nickname }
      players.set(name, player)
    }
  }
  return [...players.values()].sort((a, b) => b.total - a.total || a.at - b.at || a.nickname.localeCompare(b.nickname))
}
