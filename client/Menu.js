import { matchOptions, stoneKeys } from '../shared/rules'
import { arenas } from '../shared/arena'
import { useEffect, useRef, useState } from 'react'
import {
  Pencil,
  Settings,
  Volume2,
  VolumeX,
  CircleHelp,
  Play,
  Plus,
  LogIn,
  ChevronsRight,
  SlidersHorizontal,
  X,
  Copy,
  Check,
  ChevronRight,
  Users,
  ArrowLeft,
  ArrowLeftRight,
  Shuffle,
} from 'lucide-react'
import { enter, ready, leave, configure, start, pause, stop, team as moveTeam, shuffle } from './network'
import { runtime as r, useUI, set, keyLabel } from './runtime'
import { lock } from './controller'
import { emotes } from './Hud'

function Logo() {
  return (
    <svg viewBox="0 0 440 230" className="logo" role="img" aria-label="Pitthu Gully Wars">
      <defs>
        <linearGradient id="gold" x2="0" y2="1">
          <stop stopColor="#fff47c" />
          <stop offset=".44" stopColor="#ffd72c" />
          <stop offset="1" stopColor="#ff9607" />
        </linearGradient>
        <pattern id="grain" width="49" height="39" patternUnits="userSpaceOnUse">
          <path
            fill="#7b3000"
            opacity=".48"
            d="M3 4l4 -1 -2 2z M22 17h2v1h-2z M15 27l8 -2 -7 3z M40 21l3 -1 -2 2z M31 36h1v2h-1z M43 38h2v1h-2z M14 12h1v1h-1z"
          />
        </pattern>
        <text
          id="title"
          fontFamily="Anton"
          fontSize="148"
          letterSpacing="4"
          textLength="384"
          lengthAdjust="spacingAndGlyphs"
          x="5"
          y="148"
        >
          PITTHU
        </text>
      </defs>
      <g transform="rotate(-5 220 130) translate(39 0) skewX(-11)" strokeLinejoin="round">
        <use href="#title" y="8" stroke="#0d1324" strokeWidth="19" />
        <use href="#title" y="5" stroke="#992f0c" strokeWidth="8" />
        <use href="#title" stroke="#131327" strokeWidth="11" />
        <use href="#title" stroke="#fff29a" strokeWidth="3" fill="url(#gold)" />
        <use href="#title" fill="url(#grain)" />
      </g>
      <g transform="rotate(-4 220 184)">
        <path fill="#861d16" d="M30 169L416 150 378 175 403 180 363 207 39 214 64 197 23 200 58 183Z" />
        <path
          fill="#e93821"
          d="M20 165L107 156 79 153 345 151 325 155 425 150 394 160 405 163 382 176 407 175 370 186 386 190 347 201 233 204 272 200 55 210 84 201 19 201 46 193 28 191 57 178 16 182 72 166Z"
        />
        <path fill="#ff5b28" d="M9 169L194 155 83 165Z M285 201L414 184 376 194Z M361 149L432 145 391 150Z" />
        <text
          fontFamily="Knewave"
          fontSize="44"
          x="219"
          y="192"
          textAnchor="middle"
          textLength="295"
          lengthAdjust="spacingAndGlyphs"
          fill="#fffbe7"
          stroke="#9b1b16"
          strokeWidth="4"
          paintOrder="stroke"
        >
          GULLY WARS
        </text>
      </g>
    </svg>
  )
}
function Avatar() {
  return (
    <svg viewBox="0 0 50 50" className="avatar">
      <circle cx="25" cy="25" r="25" fill="#ffbd2a" />
      <path fill="#172339" d="M5 50Q6 38 23 36T46 50" />
      <path fill="#af542c" d="M19 32h13v10l-6 3-7-4z" />
      <path
        fill="#ffac65"
        stroke="#452333"
        strokeWidth="1.6"
        d="M11 18l28-4-2 17-5 6-7 3-9-5-2-4Q6 30 10 25l3 1z"
      />
      <path
        fill="#20192c"
        d="M13 27L7 15l4-1-4-6 8 2 3-6 2 3 11-6-1 5 9-1-2 4 7 4-5 10-2 4-3-12-7 6 1-4-12 5-1 6z"
      />
      <path stroke="#ed3224" strokeWidth="4" d="M10 20L40 15" />
      <path stroke="#361e2d" strokeWidth="2.3" d="M18 23l5 2m11-3-5 2m-8 2v3m10-4v3" />
      <path fill="white" d="M22 32l9-2q-3 7-9 2" />
    </svg>
  )
}
export function Menu({ name, open, sound, toggle }) {
  const practice = useUI((s) => s.practiceSettings)
  const online = useUI((s) => s.connected)
  return (
    <div className="menu">
      <div className="top">
        <button className="profile" onClick={() => open('Edit name')}>
          <Avatar />
          {name}
          <Pencil size={16} />
        </button>
        <span />
        <button className="square" onClick={toggle} aria-label={sound ? 'Mute' : 'Unmute'}>
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        <button className="square" onClick={() => open('Settings')} aria-label="Settings">
          <Settings />
        </button>
      </div>
      <div className="hero">
        <Logo />
        <nav>
          <button className="action gold" onClick={() => enter('public', name)}>
            <Play fill="currentColor" />
            Play online
            <ChevronsRight />
          </button>
          <button className="action" onClick={() => enter('create', name)}>
            <Plus />
            Create room
            <ChevronRight />
          </button>
          <button className="action" onClick={() => open('Join room')}>
            <LogIn />
            Join room
            <ChevronRight />
          </button>
          <div className="quickMatch">
            <button onClick={() => enter('practice', name)}>
              <img src={'/courts/' + practice.arena + '.jpg'} alt="" />
              <span>
                Practice vs bot
                <small>
                  {arenaInfo[practice.arena][0]} · {practice.team} v {practice.team}
                </small>
              </span>
            </button>
            <button
              onClick={() => open('Practice settings')}
              aria-label="Practice settings"
              title="Change arena and bots"
            >
              <SlidersHorizontal size={19} />
            </button>
          </div>
        </nav>
      </div>
      <footer>
        <a href="/#games" className="help libraryBack">‹  All games</a>
        <div className={'status ' + (online ? 'ok' : '')}>
          <i />
          {online ? 'Server online' : 'Connecting…'}
        </div>
        <button className="help" onClick={() => open('How to play')}>
          <CircleHelp size={20} />
          How to play
        </button>
      </footer>
    </div>
  )
}

const optionText = {
  rounds: ['Rounds', (n) => n],
  duration: ['Round length', (n) => n + ' sec'],
  attempts: ['Tries to break', (n) => n],
  team: ['Team size', (n) => n + ' v ' + n],
  skill: ['Bot skill', (n) => ['Easy', 'Normal', 'Hard'][n]],
}
const { duration, rounds, attempts } = matchOptions
const numberOptions = { duration, rounds, attempts }
export const practiceOptions = { ...numberOptions, team: [1, 2, 3, 4], skill: [0, 1, 2] }
export const arenaInfo = {
  gully: ['Mohalla Gully', 'Market lane, chai stall, kites'],
  school: ['School Ground', 'Playground after the last bell'],
  office: ['Tech Park', 'Office courtyard and parking'],
  beach: ['Sunset Beach', 'Soft sand, slow bounces, sea'],
}
function ArenaPicker({ value, change }) {
  return (
    <div className="arenas" role="radiogroup" aria-label="Arena">
      {arenas.map((a) => (
        <button
          key={a}
          role="radio"
          aria-checked={value === a}
          className={'arena' + (value === a ? ' on' : '')}
          style={{
            backgroundImage:
              'linear-gradient(0deg,#071322 0%,#091321a3 35%,transparent 80%), url(/courts/' + a + '.jpg)',
          }}
          onClick={() => change(a)}
        >
          <b>{arenaInfo[a][0]}</b>
          <small>{arenaInfo[a][1]}</small>
        </button>
      ))}
    </div>
  )
}
function MatchSettings({ options, change, choices = numberOptions }) {
  return (
    <div className="matchOptions">
      {Object.entries(choices).map(([key, values]) => (
        <label key={key}>
          {optionText[key][0]}
          <select value={options[key]} onChange={(e) => change({ [key]: Number(e.target.value) })}>
            {values.map((n) => (
              <option value={n} key={n}>
                {optionText[key][1](n)}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}
export function Lobby() {
  const room = useUI((s) => s.room)
  const [copied, copy] = useState(false)
  if (!room) return <div className="loading">Joining room…</div>
  const me = room.members.find((m) => m.id === r.id)
  const host = room.host === r.id
  const sizes = [0, 1].map((t) => room.members.filter((m) => m.team === t).length)
  const balanced = sizes.every((n) => n > 0 && n <= 4)
  const canStart = balanced && room.members.every((m) => m.online && (m.id === room.host || m.ready))
  const arrange = host && !room.public
  async function clipboard() {
    try {
      await navigator.clipboard.writeText(room.code)
      copy(true)
      setTimeout(() => copy(false), 1700)
    } catch {
      set({ error: 'Select the room code to copy it.' })
    }
  }
  return (
    <div className="veil">
      <section className={arrange ? 'panel lobby arranging' : 'panel lobby'}>
        <button className="close" aria-label="Leave room" onClick={leave}>
          <ArrowLeft />
        </button>
        <h2>{room.public ? 'Quick match' : 'Private room'}</h2>
        <div className="code">
          Room code <strong>{room.code}</strong>
          <button onClick={clipboard} aria-label="Copy code">
            {copied ? <Check /> : <Copy />}
          </button>
        </div>
        {host && !room.public ? (
          <div className="hostOptions">
            <ArenaPicker value={room.options.arena} change={(arena) => configure({ arena })} />
            <MatchSettings options={room.options} change={configure} />
            <StoneControls options={room.options} change={configure} roomWide />
          </div>
        ) : (
          <p>
            <strong className="yellow">{arenaInfo[room.options.arena]?.[0]}</strong> · {room.options.rounds}{' '}
            rounds · {room.options.duration} seconds each · {room.options.attempts} tries to break
            <StoneSummary options={room.options} />
          </p>
        )}
        <div className="roster">
          {arrange && room.members.length > 1 && (
            <button className="practice shuffle" onClick={shuffle}>
              <Shuffle size={16} /> Shuffle teams
            </button>
          )}
          {[0, 1].map((t) => (
            <div key={t} className="team">
              <h3 className={t ? 'blue' : 'yellow'}>
                {t ? 'Blue • Defends first' : 'Gold • Attacks first'} <small>{sizes[t]}/4</small>
              </h3>
              {room.members
                .filter((m) => m.team === t)
                .map((m) => (
                  <div key={m.id} className="row">
                    <span>
                      {m.name}
                      {m.id === room.host ? ' ★' : ''}
                      {m.id === me?.id ? ' (you)' : ''}
                    </span>
                    <small>
                      {!m.online
                        ? 'Reconnecting'
                        : m.id === room.host && !room.public
                          ? 'Host'
                          : m.ready
                            ? '✓ Ready'
                            : 'Waiting'}
                    </small>
                    {arrange && (
                      <button
                        className="swap"
                        disabled={sizes[1 - t] >= 4}
                        onClick={() => moveTeam(m.id, 1 - t)}
                        aria-label={'Move ' + m.name + ' to ' + (t ? 'Gold' : 'Blue')}
                        title={'Move to ' + (t ? 'Gold' : 'Blue')}
                      >
                        <ArrowLeftRight size={15} />
                        {t ? 'Gold' : 'Blue'}
                      </button>
                    )}
                  </div>
                ))}
              {!sizes[t] && (
                <p>{arrange && room.members.length > 1 ? 'Move a player here' : 'Waiting for players…'}</p>
              )}
            </div>
          ))}
        </div>
        <p>
          <Users size={17} /> {room.members.length} / 8 &nbsp; · &nbsp;{' '}
          {room.public
            ? 'Starts when everyone is ready'
            : host
              ? room.members.length > 1 && !balanced
                ? 'Both teams need a player'
                : 'Guests must be ready'
              : 'Host starts the match'}
        </p>
        {host && !room.public ? (
          <button className="action gold" disabled={!canStart} onClick={start}>
            Start match
          </button>
        ) : (
          <button className="action gold" onClick={() => ready(!me?.ready)}>
            {me?.ready ? 'Cancel ready' : 'Ready up'}
          </button>
        )}
      </section>
    </div>
  )
}

function StoneSummary({ options }) {
  const key = keyLabel(options.stoneKey)
  return (
    <span className="stoneSummary">
      <b>Stones</b>
      {options.autoPick ? 'Auto pickup' : key + ' to pick up'} ·{' '}
      {options.autoStack ? 'Auto stack' : key + ' to stack'}
      <small>Ball pickup is always automatic.</small>
    </span>
  )
}

function StoneControls({ options, change, roomWide = false }) {
  const { autoPick, autoStack, stoneKey } = options
  return (
    <fieldset className="stoneControls">
      <legend>Stones{roomWide && ' · All players'}</legend>
      <div>
        <button
          className="row"
          role="switch"
          aria-label="Auto pickup"
          aria-checked={autoPick}
          onClick={() => change({ autoPick: !autoPick })}
        >
          Auto pickup <strong>{autoPick ? 'On' : 'Off'}</strong>
        </button>
        <button
          className="row"
          role="switch"
          aria-label="Auto stack"
          aria-checked={autoStack}
          onClick={() => change({ autoStack: !autoStack })}
        >
          Auto stack <strong>{autoStack ? 'On' : 'Off'}</strong>
        </button>
      </div>
      <label>
        <span>
          {autoPick && autoStack
            ? 'Manual action key'
            : autoPick
              ? 'Stack key'
              : autoStack
                ? 'Pickup key'
                : 'Pick up / stack key'}
          <small>Ball pickup is always automatic.</small>
        </span>
        <select
          aria-label="Stone action key"
          value={stoneKey}
          onChange={(e) => change({ stoneKey: e.target.value })}
        >
          {stoneKeys.map((code) => (
            <option value={code} key={code}>
              {keyLabel(code)}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  )
}

export function Modal({ title, close, name, rename, sound, toggle, tips, toggleTips }) {
  const { practiceSettings, music, sensitivity, motion, invert, room } = useUI()
  const settings = title === 'Settings' || title === 'Practice settings'
  const [practice, showPractice] = useState(title === 'Practice settings')
  const panel = useRef()
  const save = (opts) => {
    localStorage.practice = JSON.stringify(opts)
    set({ practiceSettings: opts })
  }
  useEffect(() => {
    const previous = document.activeElement
    const dialog = panel.current
    if (!dialog.contains(previous)) dialog.querySelector('button').focus({ preventScroll: true })
    return () => previous?.focus({ preventScroll: true })
  }, [])
  function changePractice(patch) {
    save({ ...practiceSettings, ...patch })
    // Local practice can be adjusted while paused. Online settings stay locked.
    if (r.local) Object.assign(r.local.settings, patch)
  }
  function trap(e) {
    if (e.key !== 'Tab') return
    const items = panel.current.querySelectorAll('button:enabled,input:enabled,select:enabled')
    const first = items[0],
      last = items[items.length - 1]
    if (e.shiftKey ? e.target === first : e.target === last) {
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    }
  }
  const host = room?.host === r.id && useUI.getState().mode === 'online'
  const edit = title === 'Edit name',
    join = title === 'Join room'
  const [value, change] = useState(edit ? name : '')
  function submit(e) {
    e.preventDefault()
    if (!value.trim()) return
    if (join) enter('join', name, value.trim())
    else rename(value.trim())
    close()
  }
  return (
    <div
      className="veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        ref={panel}
        onKeyDown={trap}
        className={settings || title === 'Game menu' ? 'panel preferences' : 'panel'}
        role="dialog"
        aria-modal="true"
        aria-label={settings ? 'Settings' : title}
      >
        <button className="close" aria-label="Close" onClick={close}>
          <X />
        </button>
        <h2>{settings ? 'Settings' : title}</h2>
        {settings && (
          <div className="chooser">
            <button aria-pressed={!practice} onClick={() => showPractice(false)}>
              Controls & audio
            </button>
            <button aria-pressed={practice} onClick={() => showPractice(true)}>
              Practice match
            </button>
          </div>
        )}
        {practice && (
          <>
            <ArenaPicker
              value={practiceSettings.arena}
              change={(arena) => save({ ...practiceSettings, arena })}
            />
            <MatchSettings choices={practiceOptions} options={practiceSettings} change={changePractice} />
            <StoneControls options={practiceSettings} change={changePractice} />
            <button
              className="action gold"
              onClick={() => {
                close()
                enter('practice', name)
              }}
            >
              <Play size={18} fill="currentColor" /> Start practice
            </button>
          </>
        )}
        {(edit || join) && (
          <form onSubmit={submit}>
            <label>
              {join ? 'Room code' : 'Guest name'}
              <input
                autoFocus
                maxLength={join ? 5 : 16}
                minLength={join ? 5 : 1}
                required
                placeholder={join ? 'ABCDE' : 'Your name'}
                value={value}
                onChange={(e) => change(join ? e.target.value.toUpperCase() : e.target.value)}
              />
            </label>
            <button className="action gold">{join ? 'Join room' : 'Save'}</button>
          </form>
        )}
        {title === 'How to play' && (
          <>
            <h3 className="yellow">Attack</h3>
            <p>
              Knock down the tower, then run over a glowing stone and return to the center. By default you
              pick up and stack stones automatically. The host can turn off either action before the match.
              Press the key shown on screen (E by default) near the stone or tower, or tap Pick up or Stack on
              touch screens. Rebuild all seven before time runs out.
            </p>
            <h3 className="blue">Defend</h3>
            <p>
              Walk over the red ball to pick it up (or catch it as it comes to you), then tag every attacker
              with a direct hit. Bounces don’t count. Teams swap each round.
            </p>
            <h3>Throwing</h3>
            <p>
              Like a slingshot: aim with the mouse, hold Space to pull back and watch the arc grow, release to
              throw. Look up for a lob, down for a flat throw. Right-click cancels. Your last shot stays as a
              faint arc.
            </p>
            <h3>Moving and hiding</h3>
            <p>
              Click the game to capture the mouse. WASD moves, the mouse turns the camera. F jumps onto
              crates, carts and benches. C ducks behind low walls and under benches, barriers and nets. Shift
              sprints until you run out of breath.
            </p>
            <h3>Have fun</h3>
            <p>
              {emotes.map(([, icon, name], i) => i + 1 + ' ' + icon + ' ' + name).join(' · ')}. M toggles
              music. Hosts pause with P.
            </p>
            <button onClick={close} className="action gold">
              Got it
            </button>
          </>
        )}
        {((settings && !practice) || title === 'Game menu') && (
          <>
            {title === 'Game menu' && host && (
              <div className="hostRow">
                <button
                  className="row"
                  onClick={() => {
                    pause(!room.paused)
                    close()
                  }}
                >
                  {room.paused ? 'Resume match' : 'Pause match'} <strong>Host</strong>
                </button>
                <button
                  className="row"
                  onClick={() => {
                    stop()
                    close()
                  }}
                >
                  End match <strong>Host</strong>
                </button>
              </div>
            )}
            {title === 'Game menu' &&
              (room ? (
                <StoneSummary options={room.options} />
              ) : (
                <StoneControls options={practiceSettings} change={changePractice} />
              ))}
            <button className="row" role="switch" aria-checked={sound} onClick={toggle}>
              Game audio <strong>{sound ? 'On' : 'Off'}</strong>
            </button>
            <button
              className="row"
              role="switch"
              aria-checked={music}
              onClick={() => {
                localStorage.music = music ? 'off' : 'on'
                set({ music: !music })
              }}
            >
              Background music <strong>{music ? 'On' : 'Off'}</strong>
            </button>
            <label className="row slider">
              Mouse sensitivity <strong>{sensitivity.toFixed(1)}×</strong>
              <input
                type="range"
                min="0.3"
                max="2.5"
                step="0.1"
                value={sensitivity}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  localStorage.sensitivity = v
                  set({ sensitivity: v })
                }}
              />
            </label>
            <button
              className="row"
              role="switch"
              aria-checked={invert}
              onClick={() => {
                localStorage.invert = invert ? 'off' : 'on'
                set({ invert: !invert })
              }}
            >
              Invert mouse Y <strong>{invert ? 'On' : 'Off'}</strong>
            </button>
            <label className="row slider">
              Camera motion <strong>{motion ? Math.round(motion * 100) + '%' : 'Off'}</strong>
              <input
                aria-label="Camera motion"
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={motion}
                onChange={(e) => {
                  const v = Number(e.target.value)
                  localStorage.motion = v
                  set({ motion: v })
                }}
              />
            </label>
            <button className="row" role="switch" aria-checked={tips} onClick={toggleTips}>
              Control hints <strong>{tips ? 'On' : 'Off'}</strong>
            </button>
            {title === 'Game menu' && (
              <>
                <button
                  className="action gold"
                  onClick={() => {
                    close()
                    lock()
                  }}
                >
                  Resume
                </button>
                <button
                  className="practice"
                  onClick={() => {
                    close()
                    leave()
                  }}
                >
                  Leave match
                </button>
              </>
            )}
          </>
        )}
      </section>
    </div>
  )
}
