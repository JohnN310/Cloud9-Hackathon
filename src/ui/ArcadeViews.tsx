import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { cleanNickname, overallStandings, playerKey, standings, type Preferences, type Scores } from '../arcade/storage'
import { gameIds, games, KIOSK_TIMEOUT_SECONDS, statLabels, type GameId } from '../config'
import { GameArt, HeroArt } from './Art'
import { Icon, type IconName } from './Icon'

export const gameStyle = (id: GameId) => ({ '--game': games[id].color } as CSSProperties)
export const formatScore = (score: number) => score.toLocaleString('en-US')
export const gameIcons: Record<GameId, IconName> = { overdrive: 'bolt', parry: 'shield', clutch: 'target' }

export function Nickname({ value, onChange, id = 'player-name' }: { value: string; onChange: (name: string) => void; id?: string }) {
  const [draft, setDraft] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { setDraft(value) }, [value])
  const commit = () => { const name = cleanNickname(draft); onChange(name); setDraft(name) }

  function submit(event: FormEvent) { event.preventDefault(); commit(); input.current?.blur() }

  return <form className="player" onSubmit={submit}>
    <Icon name="person" className="player-icon"/>
    <div><label htmlFor={id}>PLAYER NICKNAME</label>
      <input ref={input} id={id} value={draft} maxLength={28} placeholder="Enter nickname" autoComplete="off" spellCheck={false}
        onChange={event => setDraft(event.target.value)} onBlur={commit}/>
    </div>
    <button type="button" className="player-edit" aria-label="Edit player nickname" title="Edit player nickname" onClick={() => { input.current?.focus(); input.current?.select() }}><Icon name="edit"/></button>
  </form>
}

export function Home({ nickname, scores, setNickname, select, hover }: {
  nickname: string; scores: Scores; setNickname: (name: string) => void; select: (id: GameId) => void; hover: () => void
}) {
  return <main className="home shell">
    <section className="hero" aria-labelledby="hero-title">
      <HeroArt/>
      <div className="hero-content">
        <div className="eyebrow hero-kicker"><span/> CLOUD9 × JETBRAINS HACKATHON</div>
        <h1 id="hero-title">CLUTCH<span>9</span></h1>
        <p className="hero-subtitle">COMPETITIVE ESPORTS ARCADE</p>
        <p className="hero-description">Play three games. Chase the high score.</p>
        <Nickname value={nickname} onChange={setNickname}/>
      </div>
    </section>
    <section className="game-selection" aria-labelledby="selection-title">
      <div className="section-head"><h2 id="selection-title">SELECT YOUR GAME</h2><span><Icon name="clock"/> 60-SECOND ROUNDS</span></div>
      <div className="game-cards">{gameIds.map(id => {
        const game = games[id]
        const best = scores[id].find(entry => playerKey(entry.nickname) === playerKey(nickname))
        return <article className="game-card" key={id} style={gameStyle(id)} onPointerEnter={hover}>
          <div className="card-preview"><GameArt game={id}/><span className="game-symbol"><Icon name={gameIcons[id]}/></span></div>
          <div className="card-content">
            <p className="eyebrow genre">{game.genre}</p>
            <h3>{game.title}</h3>
            <p className="card-description">{game.description}</p>
            <div className="skills">{game.skills.map(skill => <span key={skill}>{skill}</span>)}</div>
            <div className="card-actions">
              <div className="card-best"><Icon name="trophy"/><div><span>PERSONAL BEST</span><strong>{best ? formatScore(best.score) : '—'}</strong></div></div>
              <button className="button play-button" onClick={() => select(id)} aria-label={`Play ${game.title}`}><Icon name="play"/> Play <Icon name="arrow" className="play-arrow"/></button>
            </div>
          </div>
        </article>
      })}</div>
    </section>
  </main>
}

export function Guide({ id, nickname, setNickname, start, goHome }: {
  id: GameId; nickname: string; setNickname: (name: string) => void; start: (practice: boolean) => void; goHome: () => void
}) {
  const game = games[id]
  const [notice, setNotice] = useState(false)
  const [needsNickname] = useState(!nickname)
  return <main className="shell flow" style={gameStyle(id)}>
    <button className="button ghost back-link" onClick={goHome}><Icon name="back"/> Arcade</button>
    <section className="guide panel">
      <div className="flow-preview"><GameArt game={id}/></div>
      <div className="guide-content">
        <div className="eyebrow genre"><Icon name={gameIcons[id]}/> {game.genre} <span>·</span> {game.duration} SECONDS</div>
        <h1>{game.title}</h1><p className="guide-objective">{game.objective}</p>
        <div className="control-grid" aria-label="Controls">{game.controls.map(([key, action]) => <div key={key}><kbd>{key}</kbd><span>{action}</span></div>)}</div>
        <p className="guide-tip"><Icon name="bolt"/>{game.tip}</p>
        {needsNickname && <Nickname value={nickname} onChange={setNickname} id="guide-player-name"/>}
        {!nickname && notice && <p className="form-message" role="status">Enter a nickname to save a ranked score.</p>}
        <div className="flow-actions">
          <button className="button primary" onClick={() => { if (nickname) start(false); else { setNotice(true); document.getElementById('guide-player-name')?.focus() } }}><Icon name="play"/> Start ranked round</button>
          <button className="button secondary" onClick={() => start(true)}>Practice</button>
        </div>
      </div>
    </section>
  </main>
}

function localDate(at: number) {
  return new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export function Leaderboards({ scores, nickname, tab, select, goHome }: {
  scores: Scores; nickname: string; tab: GameId | 'overall'; select: (id: GameId | 'overall') => void; goHome: () => void
}) {
  const rows = tab === 'overall'
    ? overallStandings(scores).slice(0, 10).map(entry => ({ ...entry, score: Math.round(entry.total), details: `${entry.games} / 3 games` }))
    : standings(scores[tab]).slice(0, 10).map(entry => ({ ...entry,
      details: `Best chain ${entry.maxCombo} · ${Object.entries(entry.stats).slice(0, 2).map(([key, value]) => `${statLabels[key] ?? key} ${value}${key === 'accuracy' ? '%' : ''}`).join(' · ')}` }))

  return <main className="shell flow leaderboard" style={tab === 'overall' ? undefined : gameStyle(tab)}>
    <button className="button ghost back-link" onClick={goHome}><Icon name="back"/> Arcade</button>
    <div className="flow-title"><div className="eyebrow"><Icon name="trophy"/> LOCAL HIGH SCORES</div><h1>LEADERBOARDS</h1></div>
    <div className="leader-tabs" aria-label="Leaderboard game">{(['overall', ...gameIds] as const).map(id => <button key={id}
      className={`button ${tab === id ? 'selected' : ''}`} aria-pressed={tab === id} style={id === 'overall' ? undefined : gameStyle(id)} onClick={() => select(id)}>{id === 'overall' ? 'Overall' : games[id].title}</button>)}</div>
    <section className="panel board-panel" aria-label={`${tab} top 10`}>
      <div className="board-head"><h2>TOP 10 PLAYERS</h2><span>{tab === 'overall' ? 'NORMALIZED ARCADE POINTS' : `${games[tab].title} HIGH SCORES`}</span></div>
      {!rows.length ? <div className="empty-board"><Icon name="trophy"/><h3>The board is open</h3><p>Complete a ranked round to put your nickname on the leaderboard.</p></div>
        : <div className="table-scroll"><table><thead><tr><th>RANK</th><th>PLAYER</th><th>SCORE</th><th>PERFORMANCE</th><th>RECORDED</th></tr></thead><tbody>
          {rows.map((entry, index) => <tr key={entry.nickname} className={index === 0 ? 'rank-first' : ''}>
            <td><span className="rank-num">{String(index + 1).padStart(2, '0')}</span></td>
            <td>{entry.nickname}{entry.nickname.toLowerCase() === nickname.toLowerCase() && <small> YOU</small>}</td>
            <td className="numeric">{formatScore(entry.score)}</td><td>{entry.details}</td><td>{localDate(entry.at)}</td>
          </tr>)}
        </tbody></table></div>}
    </section>
  </main>
}

export function Dialog({ title, children, close }: { title: string; children: React.ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className="panel dialog" aria-label={title} onCancel={event => { event.preventDefault(); close() }}
    onClick={event => { if (event.target === event.currentTarget) close() }}>
    <div className="dialog-body"><div className="dialog-head"><h2>{title}</h2><button className="icon-button" aria-label="Close settings" onClick={close}><Icon name="close"/></button></div>{children}</div>
  </dialog>
}

export function Settings({ prefs, update, close }: { prefs: Preferences; update: (update: Partial<Preferences>) => void; close: () => void }) {
  return <Dialog title="Arcade settings" close={close}>
    <p className="eyebrow settings-label"><Icon name="audio"/> AUDIO</p>
    {([['master', 'Master volume'], ['music', 'Music volume'], ['effects', 'Sound effects']] as const).map(([key, label]) => <label className="setting-range" key={key}>
      <span>{label}<b>{Math.round(prefs[key] * 100)}%</b></span>
      <input type="range" min="0" max="100" value={Math.round(prefs[key] * 100)} onChange={event => update({ [key]: Number(event.target.value) / 100 })}/>
    </label>)}
    <label className="setting-toggle">Mute all audio<input type="checkbox" checked={prefs.mute} onChange={event => update({ mute: event.target.checked })}/></label>
    <p className="eyebrow settings-label"><Icon name="settings"/> DISPLAY &amp; KIOSK</p>
    <label className="setting-toggle">Reduced motion<input type="checkbox" checked={prefs.reducedMotion} onChange={event => update({ reducedMotion: event.target.checked })}/></label>
    <label className="setting-toggle"><span>Kiosk mode<small>Return to the arcade after {KIOSK_TIMEOUT_SECONDS} seconds idle.</small></span><input type="checkbox" checked={prefs.kiosk} onChange={event => update({ kiosk: event.target.checked })}/></label>
  </Dialog>
}
