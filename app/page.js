'use client'
import { practiceDefaults } from '../client/runtime'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { Menu, Modal, Lobby } from '../client/Menu'
import Hud from '../client/Hud'
import { connect } from '../client/network'
import { useUI, set, reset } from '../client/runtime'
import { unlock, volume, sound as play } from '../client/audio'
import { arenas } from '../shared/arena'
const Arena = dynamic(() => import('../scene/Arena'), { ssr: false })
export default function Page() {
  const mode = useUI((s) => s.mode),
    error = useUI((s) => s.error)
  const [name, rename] = useState('Guest'),
    [modal, open] = useState(''),
    [sound, mute] = useState(true)
  const [tips, show] = useState(true),
    [match, restart] = useState(0)
  const playing = mode === 'practice' || mode === 'online'
  useEffect(() => {
    localStorage.playerName ||= 'Guest' + Math.floor(1000 + Math.random() * 9000)
    rename(localStorage.playerName)
    mute(localStorage.sound !== 'off')
    show(localStorage.tips !== 'off')
    set({
      music: localStorage.music !== 'off',
      invert: localStorage.invert === 'on',
      sensitivity: Math.min(2.5, Math.max(0.3, Number(localStorage.sensitivity) || 1)),
    })
    try {
      const saved = JSON.parse(localStorage.practice || '{}'),
        base = practiceDefaults()
      for (const key in base) if (Number.isFinite(saved[key])) base[key] = saved[key]
      if (arenas.includes(saved.arena)) base.arena = saved.arena
      set({ practiceSettings: base })
    } catch {
      localStorage.removeItem('practice')
    }
    return connect()
  }, [])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => set({ error: '' }), 4500)
    return () => clearTimeout(t)
  }, [error])
  useEffect(() => {
    set({ blocked: !!modal })
    const esc = (e) => {
      if (e.code === 'Escape') open(modal ? '' : playing ? 'Game menu' : '')
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [modal, playing])
  useEffect(() => {
    if (mode !== 'home') open('')
  }, [mode])
  // Escape releases the mouse first. Treat that as opening the game menu, as
  // long as the round is running and nothing else asked for the cursor.
  useEffect(() => {
    if (!playing) return
    let was = !!document.pointerLockElement
    const change = () => {
      const now = !!document.pointerLockElement
      const { blocked, hud, room } = useUI.getState()
      if (was && !now && !blocked && !room?.paused && hud && ['countdown', 'serve', 'chase'].includes(hud.phase)) open('Game menu')
      was = now
    }
    document.addEventListener('pointerlockchange', change)
    return () => document.removeEventListener('pointerlockchange', change)
  }, [playing])
  const props = {
    name,
    open,
    sound,
    toggle: () => {
      volume(!sound)
      mute(!sound)
    },
    tips,
  }
  return (
    <main
      className={playing ? 'game' : 'home'}
      onPointerDown={(e) => {
        unlock()
        if (e.target.closest('button')) play('tap')
      }}
      onKeyDown={unlock}
    >
      {mode === 'home' && <Menu {...props} />}
      {mode === 'lobby' && <Lobby />}
      {playing && (
        <>
          <Arena practice={mode === 'practice'} name={name} match={match} />
          <Hud
            open={open}
            tips={tips}
            rematch={() => {
              reset()
              restart((v) => v + 1)
            }}
          />
        </>
      )}
      {modal && (
        <Modal
          {...props}
          title={modal}
          close={() => open('')}
          rename={(n) => {
            rename(n)
            localStorage.playerName = n
          }}
          toggleTips={() => {
            localStorage.tips = tips ? 'off' : 'on'
            show(!tips)
          }}
        />
      )}
      {error && <div className="error">{error}</div>}
    </main>
  )
}
