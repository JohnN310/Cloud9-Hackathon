import { useEffect, useRef, useState } from 'react'
import type { RoundResult } from '../arcade/storage'
import { COUNTDOWN_SECONDS, games, statLabels, type GameId } from '../config'
import type { Hud } from '../game/ArcadeScene'
import { mountGame } from '../game/mount'
import { formatScore, gameStyle } from './ArcadeViews'
import { Icon } from './Icon'

export type Run = { game: GameId; nickname: string; practice: boolean; id: string; best: number }
export type RunResults = { result: RoundResult; best: number; rank: number; record: boolean; saved: boolean }

export function Session({ run, paused, settings, reducedMotion, onFinish, pause, exit, audioSettings }: {
  run: Run; paused: boolean; settings: boolean; reducedMotion: boolean; onFinish: (result: RoundResult) => void;
  pause: () => void; exit: () => void; audioSettings: () => void
}) {
  const arena = useRef<HTMLDivElement>(null)
  const flags = useRef({ paused, settings, reducedMotion, onFinish })
  flags.current = { paused, settings, reducedMotion, onFinish }
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(false)
  const [hud, setHud] = useState<Hud>({ score: 0, time: games[run.game].duration, countdown: COUNTDOWN_SECONDS, combo: '—', indicators: [] })

  useEffect(() => {
    let cancelled = false
    let dispose: (() => void) | undefined
    if (!arena.current) return
    try {
      dispose = mountGame(arena.current, run.game, {
        paused: () => flags.current.paused || flags.current.settings,
        reducedMotion: () => flags.current.reducedMotion,
        onHud: state => { if (!cancelled) setHud(state) },
        onFinish: result => { if (!cancelled) flags.current.onFinish(result) },
        onReady: () => { if (!cancelled) setReady(true) },
      })
    } catch (cause) {
      console.error(`Could not start ${run.game} arena`, cause)
      setError(true)
    }
    return () => { cancelled = true; dispose?.() }
  }, [run.game, run.id])

  useEffect(() => {
    if (ready && !paused && !settings) arena.current?.querySelector('canvas')?.focus({ preventScroll: true })
  }, [ready, paused, settings])

  const game = games[run.game]
  const final = hud.time <= 10
  return <main className={`session shell ${final ? 'session-final' : ''}`} style={gameStyle(run.game)}>
    <div className="session-head">
      <div><h1>{game.title}</h1><div className="eyebrow">{run.practice ? 'PRACTICE' : 'RANKED'} <span>·</span> {run.nickname || 'GUEST'}</div></div>
      <div className="session-controls"><button className="icon-button" onClick={audioSettings} aria-label="Round audio settings" title="Round audio settings"><Icon name="audio"/></button>
        <button className="button secondary" onClick={pause} disabled={error}><Icon name={paused ? 'play' : 'pause'}/>{paused ? 'Resume' : 'Pause'}</button></div>
    </div>
    <div className="hud" aria-label="Round status">
      <div><span>SCORE</span><strong>{formatScore(hud.score)}</strong></div><div className={final ? 'urgent' : ''}><span>TIME LEFT</span><strong>0{Math.floor(hud.time / 60)}:{String(hud.time % 60).padStart(2, '0')}</strong></div>
      <div><span>{run.game === 'overdrive' ? 'MULTIPLIER' : 'COMBO'}</span><strong>{hud.combo}</strong></div><div><span>PERSONAL BEST</span><strong>{formatScore(run.best)}</strong></div>
      <div className="round-progress" style={{ width: `${hud.time / game.duration * 100}%` }}/>
    </div>
    <div className={`arena arena-${run.game}`}>
      <div ref={arena} className="phaser-host"/>
      {error ? <div className="arena-overlay"><h2>Arena unavailable</h2><button className="button primary" onClick={exit}><Icon name="back"/> Return to arcade</button></div>
        : paused ? <div className="arena-overlay pause-overlay"><div className="eyebrow">{game.title}</div><h2>PAUSED</h2><div className="flow-actions"><button className="button primary" onClick={pause}><Icon name="play"/> Resume</button><button className="button secondary" onClick={exit}>Exit round</button></div></div>
          : !ready ? <div className="arena-overlay"><span className="eyebrow">LOADING ARENA</span></div>
            : hud.countdown > 0 ? <div className="arena-overlay countdown" aria-label="Round countdown"><span className="eyebrow">GET READY</span><strong key={hud.countdown}>{hud.countdown}</strong></div>
              : hud.time === game.duration ? <div className="go-signal" aria-hidden="true">GO!</div> : null}
    </div>
    <div className="indicators">{hud.indicators.map(indicator => <div className={`indicator ${indicator.tone ?? ''}`} key={indicator.label}>
      {indicator.key && <kbd>{indicator.key}</kbd>}
      <div><span>{indicator.label}</span><strong>{indicator.value}</strong></div>
      {indicator.progress !== undefined && <div className="indicator-bar"><span style={{ width: `${Math.max(0, Math.min(1, indicator.progress)) * 100}%` }}/></div>}
    </div>)}</div>
  </main>
}

export function Results({ run, results, reducedMotion, replay, goHome, showBoard }: {
  run: Run; results: RunResults; reducedMotion: boolean; replay: () => void; goHome: () => void; showBoard: () => void
}) {
  const [animated, setAnimated] = useState(0)
  useEffect(() => {
    if (reducedMotion) { setAnimated(results.result.score); return }
    const start = performance.now()
    let frame: number
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / 950)
      setAnimated(Math.round(results.result.score * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [results.result.score, reducedMotion])

  return <main className="shell flow results" style={gameStyle(run.game)}>
    <section className={`result-panel panel ${results.record ? 'new-record' : ''}`}>
      <div className="result-heading">
        <div className="eyebrow">{games[run.game].title} <span>·</span> {run.practice ? 'PRACTICE' : 'RANKED'}</div>
        <h1>{results.record && results.saved ? 'NEW PERSONAL BEST' : 'ROUND COMPLETE'}</h1>
        <div className="result-number" aria-label={`Final score ${formatScore(results.result.score)}`}>{formatScore(animated)}</div><div className="eyebrow">FINAL SCORE</div>
      </div>
      {!run.practice && !results.saved && <p className="form-message" role="status">The score could not be saved on this device.</p>}
      <div className="result-summary">
        <div><span>PERSONAL BEST</span><strong>{formatScore(results.best)}</strong></div>
        <div><span>LEADERBOARD POSITION</span><strong>{results.rank && results.saved ? `#${results.rank}` : '—'}</strong></div>
        <div><span>MAX COMBO</span><strong>{results.result.maxCombo}</strong></div>
      </div>
      <dl className="result-stats">{Object.entries(results.result.stats).map(([key, value]) => <div key={key}>
        <dt>{statLabels[key] ?? key}</dt><dd>{formatScore(value)}{key === 'accuracy' ? '%' : ''}</dd></div>)}</dl>
      <div className="flow-actions result-actions">
        <button className="button primary" onClick={replay}><Icon name="retry"/> Play again</button>
        <button className="button secondary" onClick={goHome}><Icon name="back"/> Return to arcade</button>
        <button className="button ghost" onClick={showBoard}><Icon name="trophy"/> Leaderboard</button>
      </div>
    </section>
  </main>
}
