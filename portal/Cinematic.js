'use client'
import { useEffect, useRef, useState } from 'react'
import { FastForward, Pause, Play, RotateCcw } from 'lucide-react'
import { isReload } from './navigation'
import { DURATION, REVEAL } from './timeline'

const key = 'navtron:intro:asha'
export default function Cinematic() {
  const stage = useRef(),
    director = useRef(),
    cue = useRef(),
    skipPending = useRef(false)
  const [mode, setMode] = useState('loading')
  useEffect(() => {
    const controller = new AbortController()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let seen = false,
      first = true,
      finished = false
    if (isReload()) {
      if (location.hash === '#games')
        history.replaceState(history.state, '', location.pathname + location.search)
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else {
      try {
        seen = !!sessionStorage.getItem(key)
      } catch {}
    }
    const hero = stage.current.closest('.np-hero')
    if (seen || reduced.matches) hero.dataset.phase = 'title'
    let phase
    function progress(t) {
      const next = t < REVEAL ? 'intro' : 'title'
      if (next !== phase) {
        phase = next
        hero.dataset.phase = next
      }
      if (first) {
        first = false
        try {
          sessionStorage.setItem(key, '1')
        } catch {}
        if (t < DURATION) setMode('opening')
      }
      if (finished && t >= DURATION) return
      finished = false
      if (t >= DURATION) {
        finished = true
        setMode(reduced.matches ? 'paused' : 'idle')
        if (reduced.matches) director.current?.pause(true)
      } else if (cue.current) {
        for (const [i, el] of Array.from(cue.current.children).entries())
          el.firstChild.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (t * 4) / DURATION - i)) + ')'
      }
    }
    function motion() {
      if (!director.current) return
      director.current.skip()
      director.current.pause(reduced.matches)
      setMode(reduced.matches ? 'paused' : 'idle')
    }
    function fallback() {
      if (controller.signal.aborted) return
      hero.dataset.phase = 'title'
      setMode('fallback')
    }
    import('./engine')
      .then(async ({ direct }) => {
        if (controller.signal.aborted) return
        const engine = await direct(
          stage.current,
          reduced.matches,
          seen || skipPending.current,
          progress,
          fallback,
          controller.signal,
        )
        if (controller.signal.aborted) return
        director.current = engine
        if (skipPending.current) engine.skip()
      })
      .catch(fallback)
    reduced.addEventListener('change', motion)
    return () => {
      controller.abort()
      reduced.removeEventListener('change', motion)
    }
  }, [])
  const opening = mode === 'opening' || mode === 'loading',
    paused = mode === 'paused'
  return (
    <>
      <div className="np-stage" ref={stage} aria-hidden="true" data-state={mode} />
      {(paused || mode === 'idle') && (
        <button
          className="np-replay"
          onClick={() => {
            director.current.replay()
            setMode('opening')
          }}
        >
          <RotateCcw size={14} /> Replay intro
        </button>
      )}
      {mode === 'opening' && (
        <div className="np-cue" ref={cue} aria-hidden="true">
          {[0, 1, 2, 3].map((n) => (
            <span key={n}>
              <i />
            </span>
          ))}
        </div>
      )}
      {(opening || paused || mode === 'idle') && (
        <button
          className="np-skip"
          onClick={() => {
            if (opening) {
              if (director.current) director.current.skip()
              else {
                skipPending.current = true
                stage.current.closest('.np-hero').dataset.phase = 'title'
              }
            } else {
              director.current.pause(!paused)
              setMode(paused ? 'idle' : 'paused')
            }
          }}
        >
          {opening ? (
            <>
              Skip intro <FastForward size={15} />
            </>
          ) : paused ? (
            <>
              Play motion <Play size={14} />
            </>
          ) : (
            <>
              Pause motion <Pause size={14} />
            </>
          )}
        </button>
      )}
    </>
  )
}
