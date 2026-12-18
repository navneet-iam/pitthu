'use client'
import { useEffect, useRef, useState } from 'react'
import { isReload } from './navigation'
import { VolumeX, Volume2, AudioLines } from 'lucide-react'

const source = '/navtron/flight.mp3'
const key = 'navtron:score'
const cueSeconds = 70
const positionKey = key + source + ':' + cueSeconds
export default function Sound() {
  const [status, display] = useState('loading')
  const [level, setLevel] = useState(0.58)
  const controls = useRef()
  useEffect(() => {
    const audio = new Audio()
    const restart = isReload()
    let volume = 0.58,
      muted = false,
      frame,
      disposed = false,
      context,
      gain
    try {
      const pref = JSON.parse(localStorage.getItem(key))
      if (pref?.level > 0 && pref.level <= 1) volume = pref.level
      muted = !restart && !!pref?.muted
      if (restart) {
        sessionStorage.removeItem(positionKey)
        localStorage.setItem(key, JSON.stringify({ level: volume, muted: false }))
      }
    } catch {}
    setLevel(volume)
    let start = cueSeconds
    if (!restart) {
      try {
        const resume = Number(sessionStorage.getItem(positionKey))
        if (Number.isFinite(resume) && resume > cueSeconds) start = resume
      } catch {}
    }
    audio.preload = 'metadata'
    audio.volume = volume
    audio.src = source
    // Seek before play(), then check again on browsers that defer the seek until metadata loads.
    audio.currentTime = start
    const loopStart = () => (cueSeconds < audio.duration ? cueSeconds : 0)
    audio.onloadedmetadata = () => {
      if (start >= audio.duration) audio.currentTime = loopStart()
      else if (audio.currentTime < start) audio.currentTime = start
    }
    audio.onended = () => {
      audio.currentTime = loopStart()
      play(false)
    }
    const saveTime = () => {
      if (audio.currentTime)
        try {
          sessionStorage.setItem(positionKey, String(audio.currentTime))
        } catch {}
    }
    const save = () => {
      try {
        localStorage.setItem(key, JSON.stringify({ level: volume, muted }))
      } catch {}
    }
    function fade(to) {
      cancelAnimationFrame(frame)
      if (gain) {
        gain.gain.setTargetAtTime(to, context.currentTime, 0.085)
        return
      }
      const from = audio.volume,
        start = performance.now()
      function step(now) {
        const t = Math.min(1, (now - start) / 320)
        audio.volume = from + (to - from) * t
        if (t < 1) frame = requestAnimationFrame(step)
      }
      frame = requestAnimationFrame(step)
    }
    function unbind() {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('touchend', unlock)
      window.removeEventListener('click', unlock)
      window.removeEventListener('keydown', unlock)
    }
    function failed() {
      unbind()
      if (!disposed) display('error')
    }
    audio.onerror = failed
    async function play(gesture) {
      if (disposed) return
      unbind()
      if (gesture && !context && window.AudioContext && new URL(audio.src).origin === location.origin) {
        try {
          context = new AudioContext()
          gain = context.createGain()
          gain.gain.value = 0
          context.createMediaElementSource(audio).connect(gain).connect(context.destination)
          audio.volume = 1
        } catch {
          gain = null
        }
      }
      if (context?.state === 'suspended') context.resume().catch(() => {})
      try {
        await audio.play()
        if (disposed) return
        display(muted ? 'muted' : 'playing')
        fade(muted ? 0 : volume)
      } catch (e) {
        if (disposed) return
        if (e.name !== 'NotAllowedError') return failed()
        display('blocked')
        if (!gesture) {
          window.addEventListener('pointerdown', unlock)
          window.addEventListener('touchend', unlock)
          window.addEventListener('click', unlock)
          window.addEventListener('keydown', unlock)
        }
      }
    }
    function unlock(e) {
      if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return
      if (e.target.closest?.('.np-sound') || e.metaKey || e.ctrlKey || e.key === 'Tab') return
      play(true)
    }
    function change(next, off) {
      muted = off
      if (next > 0) volume = next
      setLevel(volume)
      save()
      if (audio.paused && !muted) play(true)
      else {
        display(muted ? 'muted' : 'playing')
        fade(muted ? 0 : volume)
      }
    }
    controls.current = {
      toggle: () => change(volume, !audio.paused && !muted),
      adjust: (n) => change(n, n === 0),
    }
    // Delay the single autoplay attempt past React's dev-only effect replay.
    const timer = setTimeout(() => (muted ? display('muted') : play(false)), 0)
    window.addEventListener('pagehide', saveTime)
    return () => {
      disposed = true
      unbind()
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      saveTime()
      window.removeEventListener('pagehide', saveTime)
      audio.onerror = audio.onended = audio.onloadedmetadata = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      context?.close()
    }
  }, [])
  const playing = status === 'playing'
  const blocked = status === 'blocked'
  return (
    <div className="np-sound" data-state={status}>
      <button
        aria-label={
          playing
            ? 'Mute soundtrack'
            : status === 'error'
              ? 'Sound unavailable'
              : status === 'muted'
                ? 'Unmute soundtrack'
                : 'Turn sound on'
        }
        disabled={status === 'error'}
        onClick={() => controls.current?.toggle()}
      >
        {playing ? <AudioLines /> : blocked || status === 'loading' ? <Volume2 /> : <VolumeX />}
        {status === 'loading'
          ? null
          : status === 'error'
            ? 'Sound unavailable'
            : playing || blocked
              ? 'Sound on'
              : 'Sound off'}
      </button>
      {(playing || status === 'muted') && (
        <input
          type="range"
          min="0"
          max="100"
          aria-label="Soundtrack volume"
          value={status === 'muted' ? 0 : Math.round(level * 100)}
          onChange={(e) => controls.current?.adjust(+e.target.value / 100)}
        />
      )}
    </div>
  )
}
