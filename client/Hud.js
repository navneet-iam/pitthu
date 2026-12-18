import { steer } from './view'
import { useEffect, useRef, useState } from 'react'
import {
  Menu,
  Smile,
  Keyboard,
  Shield,
  Users,
  Layers,
  Target,
  Pause,
  ArrowUpFromLine,
  ArrowDownToLine,
} from 'lucide-react'
import {
  useUI,
  runtime as r,
  interact,
  release,
  power,
  handleStone,
  keyLabel,
  stoneControls,
} from './runtime'
import { emote, jump } from './controller'
import { ready, leave, start, pause, stop } from './network'

export const emotes = [
  ['shout', '📣', 'Shout'],
  ['wave', '👋', 'Wave'],
  ['dance', '💃', 'Bhangra'],
  ['taunt', '😂', 'Taunt'],
  ['clap', '👏', 'Clap'],
  ['namaste', '🙏', 'Namaste'],
]
function Touch({ held, serving, manual, near, carry }) {
  const knob = useRef()
  function drag(e) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2,
      z = e.clientY - box.top - box.height / 2
    const scale = Math.max(32, Math.hypot(x, z))
    steer(r, x / scale, z / scale, Math.hypot(x, z) > 46, true, r.input.crouch)
    knob.current.style.transform = 'translate(' + (32 * x) / scale + 'px,' + (32 * z) / scale + 'px)'
  }
  return (
    <div className="touch">
      <div
        className="stick"
        style={{ visibility: serving ? 'hidden' : 'visible' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag(e)
        }}
        onPointerMove={drag}
        onLostPointerCapture={() => {
          steer(r, 0, 0, false, false, r.view.axis.crouch)
          knob.current.style.transform = ''
        }}
      >
        <b ref={knob} />
      </div>
      <button className="jump" onPointerDown={jump}>
        <ArrowUpFromLine />
        Jump
      </button>
      <button
        className="crouch"
        onPointerDown={() => {
          r.view.axis.crouch = !r.view.axis.crouch
          steer(r, r.view.axis.x, r.view.axis.z, false, true, r.view.axis.crouch)
        }}
      >
        <ArrowDownToLine />
        Duck
      </button>
      {manual && (
        <button className="stoneAction" disabled={!near} onClick={handleStone}>
          <Layers />
          {carry ? 'Stack' : 'Pick up'}
        </button>
      )}
      {held && (
        <button
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            interact()
          }}
          onPointerUp={() => release()}
          onPointerCancel={() => release(true)}
        >
          <Target />
          Throw
        </button>
      )}
    </div>
  )
}
// Slingshot meter beside the crosshair plus the stamina bar, painted every
// frame from the runtime without re-rendering React.
function Gauges({ held }) {
  const fill = useRef(),
    label = useRef(),
    wrap = useRef(),
    stamina = useRef(),
    staminaWrap = useRef()
  useEffect(() => {
    let frame
    const paint = () => {
      const p = power()
      if (wrap.current) {
        wrap.current.classList.toggle('on', !!r.charging)
        wrap.current.classList.toggle('linedUp', !!r.charging && r.projectedHit)
        fill.current.style.transform = 'scaleY(' + p + ')'
        fill.current.style.background = 'hsl(' + (120 - p * 120) + ' 90% 55%)'
        label.current.textContent = Math.round(p * 100) + '%'
      }
      const me = r.state?.players.find((v) => v.id === r.id)
      if (me && staminaWrap.current) {
        const value = me.stamina ?? 1
        staminaWrap.current.classList.toggle('show', value < 0.99)
        staminaWrap.current.classList.toggle('tired', !!me.tired)
        stamina.current.style.transform = 'scaleX(' + value + ')'
      }
      frame = requestAnimationFrame(paint)
    }
    paint()
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <>
      {held && (
        <div className="crosshair" ref={wrap}>
          <i />
          <div className="power">
            <div ref={fill} />
          </div>
          <span ref={label} />
        </div>
      )}
      <div className="stamina" ref={staminaWrap}>
        <div ref={stamina} />
      </div>
    </>
  )
}
function Shortcuts({ tips, locked, out, manualKey }) {
  const [tray, select] = useState('')
  const [peek, setPeek] = useState(false)
  useEffect(() => {
    const show = (e) => {
      if (e.code === 'Tab' && !useUI.getState().blocked && !e.repeat) setPeek(true)
    }
    const hide = (e) => {
      if (e.type === 'blur' || e.code === 'Tab' || e.code === 'Escape') setPeek(false)
    }
    window.addEventListener('keydown', show)
    window.addEventListener('keyup', hide)
    window.addEventListener('blur', hide)
    return () => {
      window.removeEventListener('keydown', show)
      window.removeEventListener('keyup', hide)
      window.removeEventListener('blur', hide)
    }
  }, [])
  useEffect(() => {
    if (locked) select('')
  }, [locked])
  return (
    <>
      {!out && (
        <div className="tools reactions">
          {(peek || tray === 'emotes') && (
            <div className="reactionsList">
              {emotes.map(([name, icon, title], i) => (
                <button
                  key={name}
                  title={title + ' (' + (i + 1) + ')'}
                  onClick={() => {
                    emote(name)
                    select('')
                  }}
                >
                  {icon} <span>{title}</span>
                  <kbd>{i + 1}</kbd>
                </button>
              ))}
            </div>
          )}
          <button
            className="toolButton"
            aria-label="Emotes"
            aria-expanded={peek || tray === 'emotes'}
            onClick={() => select(tray === 'emotes' ? '' : 'emotes')}
          >
            <Smile size={19} />
            <span>Emotes</span>
            <kbd>1–6</kbd>
          </button>
        </div>
      )}
      {tips && (
        <div className="tools shortcuts">
          {(peek || tray === 'keys') && (
            <div className="keyList">
              {Object.entries({
                WASD: 'Move',
                Mouse: 'Aim',
                Space: 'Throw',
                F: 'Jump',
                C: 'Duck',
                Shift: 'Sprint',
                M: 'Music',
                Esc: 'Menu',
                ...(manualKey ? { [manualKey]: 'Pick / stack' } : {}),
              }).map(([key, hint]) => (
                <span key={key}>
                  <kbd>{key}</kbd>
                  {hint}
                </span>
              ))}
            </div>
          )}
          <button
            className="toolButton"
            aria-expanded={peek || tray === 'keys'}
            onClick={() => select(tray === 'keys' ? '' : 'keys')}
          >
            <Keyboard size={19} />
            Controls<kbd>Tab</kbd>
          </button>
        </div>
      )}
    </>
  )
}
function Score({ h }) {
  const team = (id) => (
    <div className={'teamScore side' + id}>
      <span>
        {id ? 'Blue' : 'Gold'}
        {h.me === id && <small>You</small>}
      </span>
      <strong>{h.score[id]}</strong>
    </div>
  )
  return (
    <div className="scoreboard">
      {team(0)}
      <div className={'matchClock' + (h.time <= 10 && h.phase === 'chase' ? ' urgent' : '')}>
        <small>
          Round {h.round}/{h.rounds}
        </small>
        {Math.floor(h.time / 60)}:{String(h.time % 60).padStart(2, '0')}
      </div>
      {team(1)}
    </div>
  )
}
export default function Hud({ open, tips, rematch }) {
  const state = useUI()
  const { hud: h, notice, room, connected, mode, locked } = state
  const { autoPick, autoStack, stoneKey } = stoneControls(state)
  const practice = mode === 'practice'
  if (!h) return <div className="loading">Loading playground…</div>
  const attacking = h.me === h.attack,
    count = h.stones.filter((s) => s === 'stack').length
  const serving = h.phase === 'serve',
    result = h.phase === 'result',
    finished = result || h.phase === 'break'
  const waiting = room?.members.find((m) => !m.online)
  const readied = room?.members.find((m) => m.id === r.id)?.ready
  const host = room?.host === r.id
  const manual = h.phase === 'chase' && attacking && !h.out && !(h.carry ? autoStack : autoPick)
  const actionKey = keyLabel(stoneKey)
  const objective = h.out
    ? 'Out • Spectating'
    : serving
      ? h.held
        ? 'Break the tower • ' + h.turn + 's'
        : 'Wait for the tower to fall'
      : attacking
        ? h.carry
          ? 'Return to the center'
          : 'Collect a glowing stone'
        : h.held
          ? 'Tag the attackers'
          : h.owner
            ? 'Support ' + h.owner
            : 'Retrieve the ball'
  const outcome =
    h.score[0] === h.score[1] ? 'Draw' : h.score[h.me] > h.score[1 - h.me] ? 'Victory!' : 'Defeat'
  const active = !finished && h.phase !== 'countdown'
  const desktop = typeof matchMedia !== 'undefined' && !matchMedia('(pointer: coarse)').matches
  return (
    <div className="hud">
      <div
        className="guide"
        hidden
        ref={(el) => {
          r.guide = el
        }}
      />
      <Score h={h} />
      <div className={'matchInfo side' + h.me}>
        <b>
          {attacking ? <Target size={17} /> : <Shield size={17} />}
          {attacking ? 'Attack' : 'Defend'}
        </b>
        <div className="stones">
          {h.stones.map((state, i) => (
            <i className={state} key={i} />
          ))}
        </div>
        <span>
          <Layers size={14} />
          {serving ? h.attempts + (h.attempts === 1 ? ' try left' : ' tries left') : count + '/7 stacked'}
        </span>
        <span>
          <Users size={14} /> {h.alive}/{h.total} {h.total === 1 ? 'attacker' : 'attackers'}
        </span>
        <span>
          <i className="possession" />
          <span>{h.held ? 'Your ball' : h.owner || 'Loose ball'}</span>
        </span>
      </div>
      <button className="square" aria-label="Game menu" onClick={() => open('Game menu')}>
        <Menu />
      </button>
      {host && !result && (
        <button className="hostPause" aria-label="Pause match" onClick={() => pause(true)}>
          <Pause size={19} /> Pause
        </button>
      )}
      {active && (
        <>
          {notice && <div className="notice">{notice}</div>}
          <Gauges held={h.held} />
          <div className={'objective' + (manual && h.near ? ' readyStone' : '')}>
            {manual && h.near ? (
              <>
                {desktop ? <kbd>{actionKey}</kbd> : 'Tap'} {h.carry ? 'Stack stone' : 'Pick up stone'}
              </>
            ) : (
              objective
            )}
            {h.crouch && <em> • Ducking</em>}
            {tips && desktop && !h.out && (
              <small>
                {manual ? (
                  h.near ? (
                    'Press once to interact'
                  ) : (
                    <>
                      <kbd>{actionKey}</kbd> {h.carry ? 'Stack at the center' : 'Pick up when close'}
                    </>
                  )
                ) : h.held ? (
                  <>
                    {locked ? 'Mouse to aim' : 'Click to aim'} · Hold <kbd>Space</kbd> and release to throw
                  </>
                ) : serving ? (
                  locked ? (
                    'Mouse to look around'
                  ) : (
                    'Click to look around'
                  )
                ) : (
                  <>
                    <kbd>WASD</kbd> Move · <kbd>F</kbd> Jump · <kbd>C</kbd> Duck · <kbd>Shift</kbd> Sprint
                  </>
                )}
              </small>
            )}
          </div>
          <Shortcuts
            locked={locked}
            tips={tips}
            out={h.out}
            manualKey={attacking && (!autoPick || !autoStack) ? actionKey : null}
          />
          {!h.out && <Touch held={h.held} serving={serving} manual={manual} near={h.near} carry={h.carry} />}
        </>
      )}
      {h.phase === 'countdown' && (
        <div className="count">
          <b>{h.time}</b>
          {attacking ? 'Attack • Break the tower' : 'Defend • Retrieve the ball'}
          {attacking && <small>Mouse to aim • Hold Space to pull back</small>}
        </div>
      )}
      {finished && (
        <div className="veil finish">
          <section className="panel">
            <h2>{result ? outcome : h.winner === h.me ? 'Round won' : 'Round lost'}</h2>
            <p>{h.reason}</p>
            <h2>
              <span className="yellow">{h.score[0]}</span> – <span className="blue">{h.score[1]}</span>
            </h2>
            {result ? (
              <>
                {host && !room.public ? (
                  <button
                    className="action gold"
                    disabled={!room.members.every((m) => m.id === r.id || m.ready)}
                    onClick={start}
                  >
                    {room.members.every((m) => m.id === r.id || m.ready)
                      ? 'Start rematch'
                      : 'Waiting for players'}
                  </button>
                ) : (
                  <button className="action gold" onClick={() => (practice ? rematch() : ready(!readied))}>
                    {readied ? 'Waiting • Cancel' : 'Rematch'}
                  </button>
                )}
                <button className="practice" onClick={leave}>
                  Main menu
                </button>
              </>
            ) : (
              <p>Switching sides in {h.time}…</p>
            )}
          </section>
        </div>
      )}
      {!practice && (!connected || waiting || room?.paused) && (
        <div className="veil">
          <section className="panel">
            <h2>Match paused</h2>
            {!connected ? (
              'Reconnecting…'
            ) : waiting ? (
              'Waiting for ' + waiting.name
            ) : host ? (
              <>
                <button className="action gold" onClick={() => pause(false)}>
                  Resume match
                </button>
                <button className="practice" onClick={stop}>
                  End match for everyone
                </button>
              </>
            ) : (
              'Paused by the host'
            )}
            <button className="practice" onClick={leave}>
              Leave match
            </button>
          </section>
        </div>
      )}
    </div>
  )
}
