import { steer } from './view'
import { useEffect, useRef } from 'react'
import { Menu, Users, Layers, Target, Pause, ArrowUpFromLine, ArrowDownToLine } from 'lucide-react'
import { useUI, runtime as r, interact, release, power } from './runtime'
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
function Touch({ held, serving, canGrab }) {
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
function Emotes() {
  return (
    <div className="emotes">
      {emotes.map(([name, icon, title], i) => (
        <button key={name} title={title + ' (' + (i + 1) + ')'} onClick={() => emote(name)}>
          {icon}
          <kbd>{i + 1}</kbd>
        </button>
      ))}
    </div>
  )
}
export default function Hud({ open, tips, rematch }) {
  const { hud: h, notice, room, connected, mode, locked } = useUI()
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
  const canGrab = !serving && !h.out && !h.held && (attacking ? !h.carry : !h.owner)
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
  const outcome = h.score[0] === h.score[1] ? 'Draw' : h.score[h.me] > h.score[1 - h.me] ? 'Victory!' : 'Defeat'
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
      <div className="teamInfo">
        <b className={h.me ? 'blue' : 'yellow'}>
          {h.me ? 'Blue' : 'Gold'} • {attacking ? 'Attack' : 'Defend'}
        </b>
        <span>
          <Users size={14} /> {h.alive}/{h.total} {h.total === 1 ? 'attacker' : 'attackers'}
        </span>
      </div>
      <div className="score">
        <strong>{h.score[0]}</strong>
        <div>
          <small>
            Round {h.round}/{h.rounds}
          </small>
          {Math.floor(h.time / 60)}:{String(h.time % 60).padStart(2, '0')}
        </div>
        <strong>{h.score[1]}</strong>
      </div>
      <button className="square" aria-label="Game menu" onClick={() => open('Game menu')}>
        <Menu />
      </button>
      {host && !result && (
        <button className="hostPause" aria-label="Pause match" onClick={() => pause(true)}>
          <Pause size={19} /> Pause
        </button>
      )}
      <div className="stoneInfo">
        <span>
          <Layers size={16} />
          {serving ? h.attempts + (h.attempts === 1 ? ' try' : ' tries') : count + '/7 stacked'}
        </span>
        <div>
          {h.stones.map((s, i) => (
            <i className={s} key={i} />
          ))}
        </div>
        <span>
          <b />
          {h.held ? 'You' : h.owner || 'Loose ball'}
        </span>
        {h.stones.includes('held') && <span>{h.stones.filter((v) => v === 'held').length} carried</span>}
      </div>
      {!h.out && h.phase !== 'result' && <Emotes />}
      {active && (
        <>
          {notice && <div className="notice">{notice}</div>}
          <Gauges held={h.held} />
          <div className="objective">
            {objective}
            {h.crouch && <em> • Ducking</em>}
            {tips && (!serving || h.held) && (
              <small>
                {h.held
                  ? 'Aim with the mouse • Hold Space to pull, release to throw'
                  : 'Walk over it to pick up • F jump • C duck • Shift sprint'}
              </small>
            )}
          </div>
          {desktop && !locked && !h.out && <div className="lockPrompt">Click to aim with the mouse</div>}
          {tips && desktop && (
            <div className="keys">
              <span><kbd>WASD</kbd> Move</span>
              <span><kbd>Mouse</kbd> Look & aim</span>
              <span><kbd>Space</kbd> Throw</span>
              <span><kbd>F</kbd> Jump <kbd>C</kbd> Duck</span>
              <span><kbd>Shift</kbd> Sprint</span>
              <span><kbd>1–6</kbd> Emotes <kbd>M</kbd> Music</span>
            </div>
          )}
          {!h.out && <Touch held={h.held} serving={serving} canGrab={canGrab} />}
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
                    {room.members.every((m) => m.id === r.id || m.ready) ? 'Start rematch' : 'Waiting for players'}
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
