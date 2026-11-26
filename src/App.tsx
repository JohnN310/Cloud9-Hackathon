import { useCallback, useEffect, useRef, useState } from 'react'
import { audio } from './arcade/audio'
import { loadPreferences, loadScores, personalBest, savePreferences, saveScores, submitScore, type Preferences, type RoundResult } from './arcade/storage'
import { KIOSK_TIMEOUT_SECONDS, type GameId } from './config'
import { Guide, Home, Leaderboards, Settings } from './ui/ArcadeViews'
import { Icon, Mark } from './ui/Icon'
import { Results, Session, type Run, type RunResults } from './ui/Session'

type View = { name: 'home' } | { name: 'guide'; game: GameId } | { name: 'game'; run: Run }
  | { name: 'results'; run: Run; results: RunResults } | { name: 'boards'; tab: GameId | 'overall' }

export default function App() {
  const [view, setView] = useState<View>({ name: 'home' })
  const [prefs, setPrefs] = useState(loadPreferences)
  const [scores, setScores] = useState(loadScores)
  const [paused, setPaused] = useState(false)
  const [settings, setSettings] = useState(false)
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement)
  const [message, setMessage] = useState('')
  const lastActivity = useRef(Date.now())
  const completed = useRef<string | null>(null)

  useEffect(() => {
    const unlock = () => audio.unlock()
    const unlockableKey = (event: KeyboardEvent) => { if (!event.repeat) unlock() }
    const activity = () => { lastActivity.current = Date.now() }
    const activityEvents = ['pointermove', 'pointerdown', 'keydown', 'touchstart'] as const
    const refresh = (event: StorageEvent) => { if (event.key === 'clutch9.scores.v1' || event.key === null) setScores(loadScores()) }
    const syncFullscreen = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('pointerdown', unlock)
    document.addEventListener('keydown', unlockableKey)
    document.addEventListener('fullscreenchange', syncFullscreen)
    window.addEventListener('storage', refresh)
    activityEvents.forEach(event => window.addEventListener(event, activity, { passive: true }))
    return () => {
      document.removeEventListener('pointerdown', unlock)
      document.removeEventListener('keydown', unlockableKey)
      document.removeEventListener('fullscreenchange', syncFullscreen)
      window.removeEventListener('storage', refresh)
      activityEvents.forEach(event => window.removeEventListener(event, activity))
      audio.dispose()
    }
  }, [])

  useEffect(() => { savePreferences(prefs); audio.apply(prefs) }, [prefs])

  const runGame = view.name === 'game' ? view.run.game : null
  useEffect(() => { audio.setTrack(runGame ?? 'menu') }, [runGame])
  useEffect(() => { audio.setPaused(!!runGame && (paused || settings)) }, [runGame, paused, settings])
  useEffect(() => { window.scrollTo(0, 0) }, [view.name])

  const patchPreferences = useCallback((patch: Partial<Preferences>) => setPrefs(previous => ({ ...previous, ...patch })), [])
  const goHome = useCallback(() => { audio.play('click'); setPaused(false); setSettings(false); setView({ name: 'home' }) }, [])
  const showBoard = useCallback((tab: GameId | 'overall' = 'overall') => {
    audio.play('click'); setPaused(false); setView({ name: 'boards', tab })
  }, [])
  const openSettings = () => { audio.play('click'); setSettings(true) }

  useEffect(() => {
    if (!prefs.kiosk || (view.name === 'home' && !settings)) return
    const timer = window.setInterval(() => {
      if (Date.now() - lastActivity.current >= KIOSK_TIMEOUT_SECONDS * 1000) goHome()
    }, 1000)
    return () => window.clearInterval(timer)
  }, [prefs.kiosk, view.name, settings, goHome])

  useEffect(() => {
    if (view.name !== 'game') return
    const hide = () => { if (document.hidden) setPaused(true) }
    const blur = () => { setPaused(true) }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('blur', blur)
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('blur', blur) }
  }, [view.name])

  const start = useCallback((game: GameId, practice: boolean, nickname = prefs.nickname) => {
    if (!practice && !nickname) return
    audio.play('click')
    setPaused(false)
    setView({ name: 'game', run: { game, practice, nickname, id: crypto.randomUUID(), best: personalBest(scores, game, nickname) } })
  }, [prefs.nickname, scores])

  const finish = (run: Run, result: RoundResult) => {
    if (completed.current === run.id) return
    completed.current = run.id
    let results: RunResults = { result, best: run.best, rank: 0, record: false, saved: false }
    if (!run.practice) {
      const submission = submitScore(loadScores(), run.game, run.nickname, result, run.id, Date.now())
      const saved = saveScores(submission.scores)
      if (saved) setScores(submission.scores)
      results = { result, best: saved ? submission.best : run.best, rank: submission.rank, record: submission.record, saved }
    }
    audio.play(results.record && results.saved ? 'record' : 'finish')
    setView({ name: 'results', run, results })
  }

  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (event.repeat || settings || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return
      if (event.code === 'Escape' && view.name === 'game') {
        event.preventDefault(); setPaused(value => !value)
      }
      if (event.code === 'KeyM') patchPreferences({ mute: !prefs.mute })
      if (event.code !== 'Enter' || (event.target instanceof HTMLElement && event.target.closest('button, a'))) return
      if (view.name === 'guide') {
        event.preventDefault()
        if (prefs.nickname) start(view.game, false)
        else document.getElementById('guide-player-name')?.focus()
      }
      if (view.name === 'results') { event.preventDefault(); start(view.run.game, view.run.practice, view.run.nickname) }
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  }, [prefs.nickname, prefs.mute, patchPreferences, settings, start, view])

  async function toggleFullscreen() {
    audio.play('click')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { setMessage('Fullscreen is unavailable in this browser window.') }
  }

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 3600)
    return () => window.clearTimeout(timer)
  }, [message])

  const setNickname = (nickname: string) => patchPreferences({ nickname })
  return <div className={`app ${prefs.reducedMotion ? 'reduced-motion' : ''}`}>
    <header className="topbar"><div className="topbar-inner">
      <button className="brand" onClick={goHome} aria-label="CLUTCH9 home"><Mark/><span>CLUTCH<b>9</b><small>ARCADE</small></span></button>
      <nav aria-label="Main navigation" className="navigation">
        <button className={view.name !== 'boards' ? 'active' : ''} aria-current={view.name !== 'boards' ? 'page' : undefined} onClick={goHome}><Icon name="arcade"/><span>Arcade</span></button>
        <button className={view.name === 'boards' ? 'active' : ''} aria-current={view.name === 'boards' ? 'page' : undefined} onClick={() => showBoard()}><Icon name="trophy"/><span>Leaderboards</span></button>
      </nav>
      <div className="top-actions">
        <button className="icon-button" onClick={openSettings} aria-label="Arcade settings" title="Arcade settings"><Icon name={prefs.mute ? 'mute' : 'audio'}/></button>
        <button className="icon-button" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'} title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}><Icon name={fullscreen ? 'window' : 'fullscreen'}/></button>
      </div>
    </div></header>
    {view.name === 'home' && <Home nickname={prefs.nickname} scores={scores} setNickname={setNickname} select={game => { audio.play('click'); setView({ name: 'guide', game }) }} hover={() => audio.play('hover')}/>}
    {view.name === 'guide' && <Guide id={view.game} nickname={prefs.nickname} setNickname={setNickname} start={practice => start(view.game, practice)} goHome={goHome}/>}
    {view.name === 'boards' && <Leaderboards scores={scores} nickname={prefs.nickname} tab={view.tab} select={showBoard} goHome={goHome}/>}
    {view.name === 'game' && <Session key={view.run.id} run={view.run} paused={paused} settings={settings} reducedMotion={prefs.reducedMotion}
      onFinish={result => finish(view.run, result)} pause={() => { audio.play('click'); setPaused(value => !value) }} exit={goHome} audioSettings={openSettings}/>}
    {view.name === 'results' && <Results run={view.run} results={view.results} reducedMotion={prefs.reducedMotion} goHome={goHome}
      replay={() => start(view.run.game, view.run.practice, view.run.nickname)} showBoard={() => showBoard(view.run.game)}/>}
    {view.name !== 'game' && <footer className="shell footer"><span><i/> OFFLINE ARCADE</span><span>CLOUD9 × JETBRAINS</span></footer>}
    {settings && <Settings prefs={prefs} update={patchPreferences} close={() => setSettings(false)}/>}
    {message && <div className="toast" role="status">{message}</div>}
  </div>
}
