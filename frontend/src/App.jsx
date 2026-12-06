import { useEffect, useRef, useState } from 'react'
import './App.css'

const gameKey = 'dungeon-rpg-game'

async function api(path, body) {
  const response = await fetch(`/api/games${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!data?.error && [502, 503, 504].includes(response.status)) {
    throw new Error('The game server is unavailable. Run npm start in the backend folder, then try again.')
  }
  if (!response.ok) {
    throw Object.assign(new Error(data?.error || `Game request failed (HTTP ${response.status}).`), {
      status: data?.error ? response.status : undefined,
      retryable: data?.retryable,
    })
  }
  if (!data?.state) throw new Error('The game server returned an invalid response. Try again.')
  return data
}

function Stat({ label, value, max, tone }) {
  return (
    <div className={`stat ${tone}`}>
      <div><span>{label}</span><strong>{value}<span> / {max}</span></strong></div>
      <progress aria-label={label} value={value} max={max} />
    </div>
  )
}

function StoryText({ text, animate }) {
  const [shown, setShown] = useState(0)
  const [skipped, setSkipped] = useState(false)
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const typing = animate && !reducedMotion && !skipped && shown < text.length

  useEffect(() => {
    if (!typing) return
    const timer = window.setInterval(() => setShown(count => Math.min(count + 6, text.length)), 22)
    return () => window.clearInterval(timer)
  }, [typing, text.length])

  return (
    <>
      <p className="narration" aria-label={typing ? text : undefined}>
        {typing ? text.slice(0, shown) : text}
        {typing && <span className="cursor" aria-hidden="true" />}
      </p>
      {typing && <button type="button" className="text-button" onClick={() => setSkipped(true)}>Show full text</button>}
    </>
  )
}

function Turn({ turn, animate }) {
  const { result } = turn
  const lostHp = result.damage_to_player ?? result.lostHp ?? 0
  const dealt = result.damage_to_boss ?? result.damage ?? 0
  const hit = { miss: 'Miss', normal: 'Normal hit', critical: 'Critical hit' }[result.hit]
  const attack = result.boss_attack
  const outcome = attack && {
    hit: lostHp ? 'hit' : 'blocked', missed: 'missed', evaded: 'evaded', guarding: 'guarded', interrupted: 'interrupted',
  }[attack.outcome]
  return (
    <article className="turn">
      <blockquote>{turn.playerText}</blockquote>
      <StoryText text={turn.narration} animate={animate} />
      <div className="combat-log">
        {result.after && <span>{result.verdict ?? (result.possible ? 'Attempt accepted' : 'Blocked')}{hit && ` · ${hit}`}</span>}
        {result.warning && <span className="warning">Preparing {result.warning}</span>}
        {outcome && <span>{attack.name} · {outcome}</span>}
        {attack?.reason && <span>{attack.reason}</span>}
        {result.coverHit && <span>{result.coverHit.name} · {result.coverHit.hp ? `${result.coverHit.hp} integrity` : 'broken'}</span>}
        {result.recoveredMp > 0 && <span>You +{result.recoveredMp} MP</span>}
        {lostHp > 0 && <span className="damage">You −{lostHp} HP</span>}
        {dealt > 0 && <span>Warden −{dealt} HP</span>}
        {result.healed > 0 && <span>You +{result.healed} HP</span>}
        {result.spentMp > 0 && <span>You −{result.spentMp} MP</span>}
        {result.bossSpentMp > 0 && <span>Warden −{result.bossSpentMp} MP</span>}
        {result.blocked > 0 && <span>{result.blocked} damage blocked</span>}
        {result.creation && <span>{result.creation.name} · {result.creation.ammo !== undefined ? `${result.creation.ammo} rounds left` : result.creation.turns !== undefined ? `${result.creation.turns} turn(s)` : `${result.creation.uses} uses left`}</span>}
      </div>
      {result.parts?.length > 1 && (
        <ul className="parts" aria-label="Action results">
          {result.parts.map((part, index) => <li key={index}><strong>{part.name}</strong> · {part.reason}</li>)}
        </ul>
      )}
      {result.ruling && !(result.parts?.length > 1) && <p className="ruling"><strong>System</strong> · {result.ruling}</p>}
      {result.discovery && <p className="ruling"><strong>Discovered</strong> · {result.discovery}</p>}
    </article>
  )
}

function App() {
  const [savedId, setSavedId] = useState(() => localStorage.getItem(gameKey))
  const [game, setGame] = useState(null)
  const [loading, setLoading] = useState(Boolean(savedId))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(false)
  const [text, setText] = useState('')
  const [clarification, setClarification] = useState(null)
  const [animatedTurn, setAnimatedTurn] = useState(null)
  const pane = useRef(null)
  const story = useRef(null)
  const follow = useRef(true)

  useEffect(() => {
    const content = story.current
    if (!content) return
    const observer = new ResizeObserver(() => {
      const scroller = pane.current
      if (scroller && follow.current) scroller.scrollTop = scroller.scrollHeight
    })
    observer.observe(content)
    return () => observer.disconnect()
  }, [])

  const id = game?.state.id ?? savedId

  useEffect(() => {
    if (!savedId) return
    let active = true
    api(`/${savedId}`).then(data => {
      if (active) setGame(data)
    }).catch(error => {
      if (!active) return
      if (error.status === 404) {
        localStorage.removeItem(gameKey)
        setSavedId(null)
      } else {
        setError(error.message)
      }
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [savedId])

  async function act(path, body) {
    follow.current = true
    setBusy(true)
    setRetry(false)
    setError('')
    try {
      const data = await api(path, body)
      localStorage.setItem(gameKey, data.state.id)
      setAnimatedTurn(path.endsWith('/turns') ? data.state.revision : null)
      setGame(data)
      const last = data.turns.at(-1)?.result
      setClarification(path.endsWith('/turns') && last?.failure?.code === 'offer' ? { text: body.text, notice: last.ruling } : null)
      setText('')
    } catch (error) {
      setError(error.message)
      setRetry(Boolean(error.retryable))
      if (error.status === 422) {
        setClarification(previous => previous?.notice === error.message ? previous : { text: body.text, notice: error.message })
        setText('')
      }
      if (id && error.status === 409) {
        try {
          setGame(await api(`/${id}`))
        } catch (reloadError) {
          setError(reloadError.message)
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const state = game?.state
  const skill = game?.skills.find(option => option.id === state.skill)
  const ended = state?.status === 'victory' || state?.status === 'death'

  return (
    <main className="game">
      <header className="hud">
        <div className="frame hud-inner">
          <div className="title">
            <h1>{game?.boss.name ?? 'The Hollow Warden'}</h1>
            {skill && <span>{skill.name}</span>}
          </div>
          {state && (
            <div className="stats">
              <Stat label="Your HP" value={state.hp} max={game.maxHp} tone="health" />
              <Stat label="Your MP" value={state.mp} max={game.maxMp} tone="mana" />
              <Stat label="Warden HP" value={game.boss.hp} max={game.boss.maxHp} tone="warden" />
            </div>
          )}
          {game?.boss.warning && <p className="warning" role="status">The Warden is preparing {game.boss.warning}.</p>}
        </div>
      </header>
      <div className="story-pane" ref={pane} onScroll={event => {
        const area = event.currentTarget
        follow.current = area.scrollHeight - area.clientHeight - area.scrollTop < 64
      }}>
        <div className="frame story" ref={story}>
          {loading && <p role="status">Loading game…</p>}
          {!game && !loading && (
            id
              ? <button onClick={() => window.location.reload()}>Retry loading</button>
              : <button disabled={busy} onClick={() => act('', {})}>New Game</button>
          )}
          {state && (
            <>
              <div className="opening">
                <p>{state.intro}</p>
                <p>{game.boss.look}.</p>
                {game.scene && <p>{game.scene.intro}</p>}
              </div>
              {state.status === 'choosing' && (
                <section>
                  <h2>Choose a skill</h2>
                  <div className="skills">
                    {game.skills.map(option => (
                      <button key={option.id} disabled={busy} onClick={() => act(`/${id}/skill`, { skill: option.id })}>
                        <strong>{option.name}</strong>
                        <span>{option.description}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}
              {game.turns.map(turn => <Turn key={`${id}:${turn.number}`} turn={turn} animate={turn.number === animatedTurn} />)}
            </>
          )}
        </div>
      </div>
      <footer className="composer">
        <div className="frame">
          {error && <p role="alert">{error}</p>}
          {state?.status === 'fighting' && (
            <>
              {(game.scene || game.creations.length > 0 || game.boss.effects.length > 0 || game.playerEffects.length > 0) && (
                <details className="effects">
                  <summary>Scene, creations and effects</summary>
                  {game.creations.map(item => <p key={item.id}>{item.name} · {item.ammo !== undefined ? `${item.ammo} rounds left` : item.turns !== undefined ? `${item.turns} turn(s) left · ${item.effect}` : `${item.uses} uses left`}</p>)}
                  {game.scene?.objects.filter(object => object.cover).map(object => (
                    <p key={object.id}>{object.name} · {object.hp ? `${object.hp} integrity` : 'broken'}{game.scene.cover === object.id && ' · your cover'}</p>
                  ))}
                  {game.boss.effects.length > 0 && <p>Warden · {game.boss.effects.join(', ')}</p>}
                  {game.playerEffects.length > 0 && <p>You · {game.playerEffects.join(', ')}</p>}
                </details>
              )}
              <form onSubmit={event => {
                event.preventDefault()
                if (!busy && text.trim()) act(`/${id}/turns`, { text, revision: state.revision, clarification })
              }}>
                <label htmlFor="move">What do you do?</label>
                <textarea id="move" value={text} onChange={event => { setText(event.target.value); setRetry(false) }} maxLength={1000} disabled={busy} required />
                <button disabled={busy || !text.trim()}>{busy ? 'Resolving…' : retry ? 'Retry' : 'Take turn'}</button>
              </form>
            </>
          )}
          {ended && (
            <div className="ending">
              <h2>{state.status === 'victory' ? 'Victory' : 'You died'}</h2>
              <button disabled={busy} onClick={() => act('', {})}>New Game</button>
            </div>
          )}
        </div>
      </footer>
    </main>
  )
}

export default App
