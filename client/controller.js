import { runtime as r, command, interact, handleStone, stoneControls, release, useUI, suspended, set } from './runtime'
import { steer, rotate } from './view'
import { pause } from './network'
import { unlock } from './audio'

export const emoteKeys = { Digit1: 'shout', Digit2: 'wave', Digit3: 'dance', Digit4: 'taunt', Digit5: 'clap', Digit6: 'namaste' }
export function emote(name) {
  if (!suspended()) command({ type: 'gesture', name })
}
export function jump() {
  if (suspended()) return
  command({ type: 'jump' })
  r.jumpAt = performance.now()
}
export function lock() {
  const canvas = r.canvas
  if (!canvas || document.pointerLockElement === canvas || !canvas.requestPointerLock || matchMedia('(pointer: coarse)').matches) return
  // Raw input avoids OS mouse acceleration where the browser supports it.
  const attempt = canvas.requestPointerLock({ unadjustedMovement: true })
  attempt?.catch?.(() => canvas.requestPointerLock()?.catch?.(() => {}))
}
export function bindControls(canvas) {
  const held = new Set()
  let orbit = null
  r.canvas = canvas
  function keys() {
    const has = (a, b) => Number(held.has(a) || held.has(b))
    steer(
      r,
      has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'),
      has('KeyS', 'ArrowDown') - has('KeyW', 'ArrowUp'),
      held.has('ShiftLeft') || held.has('ShiftRight'),
      false,
      held.has('KeyC'),
    )
  }
  function down(e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || useUI.getState().blocked) return
    const room = useUI.getState().room
    if (e.code === 'KeyP' && room?.host === r.id) {
      pause(!room.paused)
      return
    }
    if (e.code === 'KeyM') {
      const music = !useUI.getState().music
      localStorage.music = music ? 'on' : 'off'
      set({ music })
      return
    }
    if (suspended()) return
    unlock()
    if (e.code === 'Space') {
      e.preventDefault()
      interact()
      return
    }
    if (e.code === stoneControls(useUI.getState()).stoneKey) {
      e.preventDefault()
      return handleStone()
    }
    if (e.code === 'KeyF') return jump()
    if (emoteKeys[e.code]) return emote(emoteKeys[e.code])
    if (e.code === 'Tab') e.preventDefault()
    held.add(e.code)
    keys()
  }
  function up(e) {
    if (e.code === 'Space') release(suspended())
    held.delete(e.code)
    keys()
  }
  function stop() {
    held.clear()
    steer(r, 0, 0)
    orbit = null
    r.view.orbit = false
    release(true)
  }
  const look = (dx, dy) => {
    const { sensitivity, invert } = useUI.getState()
    rotate(r, dx * sensitivity, dy * sensitivity * (invert ? -1 : 1))
  }
  function press(e) {
    if (suspended()) return
    if (e.pointerType === 'mouse') {
      // Right button cancels a wind-up, like letting a slingshot go slack.
      if (e.button === 2) return release(true)
      if (e.button === 0 && document.pointerLockElement !== canvas) lock()
      if (document.pointerLockElement === canvas || e.button !== 0) return
    }
    if (orbit) return
    // Capture can fail while a pointer lock request is pending. Dragging
    // still works without it, as the move listener sits on the document.
    try {
      canvas.setPointerCapture(e.pointerId)
    } catch {}
    orbit = { id: e.pointerId, x: e.clientX, y: e.clientY }
    r.view.orbit = true
  }
  function motion(e) {
    if (document.pointerLockElement === canvas) {
      // Ignore the occasional huge jump some browsers report when locking.
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return
      look(e.movementX * 0.0024, e.movementY * 0.0018)
      return
    }
    if (orbit?.id !== e.pointerId) return
    const sensitivity = e.pointerType === 'mouse' ? 0.006 : 0.009
    look((e.clientX - orbit.x) * sensitivity, (e.clientY - orbit.y) * sensitivity * 0.5)
    orbit.x = e.clientX
    orbit.y = e.clientY
  }
  function lift(e) {
    if (e.pointerId === orbit?.id) {
      orbit = null
      r.view.orbit = false
    }
  }
  function lockChange() {
    set({ locked: document.pointerLockElement === canvas })
  }
  const menu = (e) => e.preventDefault()
  const events = { keydown: down, keyup: up, blur: stop, pointerup: lift, pointercancel: lift }
  for (const key in events) window.addEventListener(key, events[key])
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('contextmenu', menu)
  document.addEventListener('pointermove', motion)
  document.addEventListener('pointerlockchange', lockChange)
  const interval = setInterval(() => {
    if (!suspended()) command({ type: 'move', ...r.input })
  }, 33)
  const unsubscribe = useUI.subscribe((state) => {
    const over = state.hud?.phase === 'result'
    if (suspended() || over) {
      if (suspended()) stop()
      // Free the cursor for menus and the result screen buttons.
      if (document.pointerLockElement === canvas) document.exitPointerLock()
    }
  })
  return () => {
    clearInterval(interval)
    stop()
    unsubscribe()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    canvas.removeEventListener('pointerdown', press)
    canvas.removeEventListener('contextmenu', menu)
    document.removeEventListener('pointermove', motion)
    document.removeEventListener('pointerlockchange', lockChange)
    for (const key in events) window.removeEventListener(key, events[key])
    r.canvas = null
    set({ locked: false })
  }
}
