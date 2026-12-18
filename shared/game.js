import {jump,moveVertical,surface,grounded,use} from './arena.js'
import {
  RULES as R,
  STEP,
  idle,
  center,
  distance,
  clamp,
  move,
  launch,
  fling,
  height,
  settings,
  gestures,
  nearbyStone,
  canStack,
} from './rules.js'
import { integrate, scatter, stackHit, bodyHit } from './physics.js'

const nearest = (p, list) =>
  list.reduce((best, t) => (!best || distance(p, t) < distance(p, best) ? t : best), null)
// Bot tuning per practice skill: reaction delay before throwing (ticks),
// aim error (metres), running speed and how often they dodge.
const SKILL=[
  {wait:170,serveWait:58,error:1.05,lead:0,run:.56,dodge:.25},
  {wait:118,serveWait:40,error:.6,lead:.55,run:.7,dodge:.5},
  {wait:76,serveWait:28,error:.3,lead:1,run:.84,dodge:.8},
]
export class Game {
  constructor(rapier, roster, emit = () => {},options) {
    this.rapier = rapier
    this.settings=settings(options)
    this.arena=this.settings.arena
    use(this.arena)
    this.skill=SKILL[[0,1,2].includes(options?.skill)?options.skill:1]
    this.emit = emit
    this.players = roster.map(({ id, name, team, bot }) => ({
      id, name, team, bot,
    }))
    this.round = 0
    this.score = [0, 0]
    this.tick = 0
    this.startRound()
  }
  startRound() {
    this.dispose()
    this.round++
    this.attack = (this.round - 1) % 2
    this.phase = 'countdown'
    this.time = R.countdown
    this.reason = ''
    this.winner = null
    this.attempts = this.settings.attempts
    const slots = [0, 0]
    for (const p of this.players) {
      const i = slots[p.team]++,
        attacking = p.team === this.attack
      Object.assign(p, {
        x: attacking ? [0, -3, 3, 6][i] : [2.15, -2.15, 5.6, -5.6][i],
        z: attacking ? 6 : -5,
        vx: 0,y:0,vy:0,emote:null,emoteTick:-200,
        vz: 0,
        out: false,
        carry: null,
        input: idle(),
        charge: null,
        action: '',
        acted: -100,
        aim: null,
        crouch:false,stamina:1,tired:false,
        dodge:0,
      })
    }
    this.stones = Array.from({ length: 7 }, (_, id) => ({
      id,
      x: 0,
      z: 0,
      y: (id + 0.5) * height,
      state: 'stack',
    }))
    this.give(this.attackers()[0])
  }
  attackers() {
    return this.players.filter((p) => p.team === this.attack && !p.out)
  }
  act(p, action) {
    p.action = action
    p.acted = this.tick
  }
  give(p) {
    p.charge = null
    this.ball = { owner: p.id, x: p.x, z: p.z, y: p.y+1.32 }
    this.act(p, 'catch')
  }
  emote(p,name){
    p.emote=name;p.emoteTick=this.tick
    this.emit(name,p.id)
  }
  // Bots react to the match with the same gestures players use.
  react(team,name,chance=.6){
    for(const p of this.players)
      if(p.bot&&!p.out&&p.team===team&&Math.random()<chance&&this.tick-p.emoteTick>150){
        this.emote(p,name)
        return
      }
  }
  end(team, reason) {
    this.dispose()
    this.score[team]++
    this.winner = team
    this.reason = reason
    this.phase = this.round >= this.settings.rounds ? 'result' : 'break'
    this.time = R.intermission
    this.emit('end', team)
    this.react(team,'dance',.9)
  }
  command(p, data) {
    if (!p || p.out || !data) return
    if (data.type === 'stone') {
      if (this.phase !== 'chase' || p.team !== this.attack) return
      // A delayed or repeated request must never perform the opposite action.
      const picking = p.carry === null
      if (data.action === (picking ? 'pick' : 'stack') && !(picking ? this.settings.autoPick : this.settings.autoStack)) {
        this.collect(p)
      }
      return
    }
    use(this.arena)
    if(data.type==='gesture'&&gestures.includes(data.name)&&this.phase!=='result'&&this.tick-p.emoteTick>=100){
      this.emote(p,data.name)
      return
    }
    if(!['serve', 'chase'].includes(this.phase))return
    if(data.type==='jump'){
      if(jump(p))this.emit('jump',p.id)
      return
    }
    if (data.type === 'move') {
      if (Number.isFinite(data.x) && Number.isFinite(data.z)) {
        p.input = { x: clamp(data.x, -1, 1), z: clamp(data.z, -1, 1), sprint: data.sprint === true, crouch: data.crouch === true }
        p.lastMove = this.tick
      }
      return
    }
    if (this.ball.owner !== p.id) return
    if (data.type === 'cancel') p.charge = null
    if (data.type === 'charge' && p.charge === null) p.charge = this.tick
    if (data.type !== 'throw' || p.charge === null) return
    // The authority measures how long the throw was charged. A client may
    // report a slightly different power for its own preview, never more.
    const measured = clamp(((this.tick - p.charge) * STEP) / R.chargeTime, 0, 1)
    let ball
    if(Number.isFinite(data.yaw)&&Number.isFinite(data.pitch)){
      const power=Number.isFinite(data.power)?Math.min(clamp(data.power,0,1),measured+.2):measured
      ball=fling(p,data.yaw,clamp(data.pitch,-.7,1.25),power)
      p.aim={x:p.x+Math.sin(data.yaw)*5,z:p.z-Math.cos(data.yaw)*5}
    }else if(Number.isFinite(data.x)&&Number.isFinite(data.z)){
      const target = { x: clamp(data.x, -12, 12), z: clamp(data.z, -11, 11) }
      const opponent=this.attackers().find(t=>t.id===data.targetId)
      if(opponent)target.y=opponent.y
      if (distance(p, target) < 0.1) {
        p.charge = null
        return
      }
      ball=launch(p, target, measured)
      p.aim = target
    }else return
    this.ball = { ...ball, age: 0, live: true }
    p.charge = null
    this.act(p, 'throw')
    this.emit('throw', p.id)
  }
  bot(p) {
    const b = this.ball,
      a = p.team === this.attack,
      k=this.skill
    p.input = idle()
    if (b.owner === p.id) {
      if (this.tick - (a ? this.serveTick : p.acted) < (a ? k.serveWait : k.wait)) return
      if (p.charge === null) {
        this.command(p, { type: 'charge' })
        if (!a) this.emit('dodge')
      }
      if (!a && this.tick - p.charge === 22) {
        const t = nearest(p, this.attackers())
        // Lead a running target by its velocity over the flight time.
        const flight=distance(p,t)/18*k.lead
        const e=k.error
        p.aim = { x: t.x+t.vx*flight + (Math.random() - 0.5)*e, z: t.z+t.vz*flight+(Math.random()-.5)*e, id:t.id }
      }
      if (this.tick - p.charge > 36) {
        const e=k.error*.42
        const t = a ? {x:(Math.random()-.5)*e,z:(Math.random()-.5)*e} : p.aim
        this.command(p, { type: 'throw', x: t.x, z: t.z,targetId:t.id })
      }
    } else if (this.phase === 'chase') {
      const t = a
        ? p.carry !== null
          ? center
          : nearest(
              p,
              this.stones.filter((s) => s.state === 'loose'),
            )
        : b
      if (!t || (!a && b.owner)) return
      if(distance(p,t)>1 && Math.hypot(p.vx,p.vz)<.5 && this.tick%12===0)jump(p)
      const scale = k.run / Math.max(0.3, distance(p, t))
      p.input = { x: (t.x - p.x) * scale, z: (t.z - p.z) * scale, sprint:a&&p.carry!==null&&distance(p,t)<5, crouch:false }
      // Attackers sidestep or jump when a defender winds up nearby.
      const thrower=a&&this.players.find(d=>d.charge!==null&&d.team!==p.team)
      if(thrower&&distance(thrower,p)<11){
        if(!p.dodge)p.dodge=Math.random()<k.dodge?(Math.random()<.5?-1:1):2
        if(p.dodge===2)return
        const dx=p.x-thrower.x,dz=p.z-thrower.z,l=Math.hypot(dx,dz)||1
        p.input.x=-dz/l*p.dodge*.95;p.input.z=dx/l*p.dodge*.95;p.input.sprint=true
        if(this.tick-thrower.charge===30&&Math.random()<k.dodge*.5)jump(p)
      }else p.dodge=0
    }
  }
  collect(p) {
    if (p.carry !== null) {
      if (!canStack(p)) return
      this.stones[p.carry].state = 'stack'
      p.carry = null
      let count = 0
      // Sort by original size even when teammates return stones out of order.
      for (const s of this.stones)
        if (s.state === 'stack') Object.assign(s, { x: 0, z: 0, y: (count++ + 0.5) * height })
      this.act(p, 'place')
      this.emit('place', count)
      if (count === 7) this.end(this.attack, 'Pitthu! Tower rebuilt')
    } else {
      const s = nearbyStone(p, this.stones)
      if (s) {
        s.state = 'held'
        p.carry = s.id
        this.act(p, 'catch')
        this.emit('pickup', p.id)
      }
    }
  }
  updateBall() {
    const b = this.ball
    if (b.owner) {
      const p = this.players.find((p) => p.id === b.owner)
      b.y=p.y+1.32
      b.x = p.x
      b.z = p.z
      if (this.phase === 'serve' && this.tick - this.serveTick > 600) this.miss()
      return
    }
    b.age += STEP
    const impact = integrate(b)
    if (impact) {
      this.emit('bounce')
      b.live = false
    }
    // At maximum speed travel per step is 0.4 m, below a player's diameter.
    if (b.live) {
      if (stackHit(b,this.stones)) {
        if (this.phase === 'serve') {
          this.phase = 'chase'
          this.physics = scatter(this.rapier, this.stones, b)
          this.emit('smash')
          this.react(this.attack,'shout',.7)
        } else this.emit('bounce')
        b.vx *= 0.37
        b.vz *= 0.37
        b.vy = 2.6
        b.live = false
      } else if (this.phase === 'chase') {
        const p = this.attackers().find((t) => bodyHit(t,b))
        if (p) {
          p.out = true
          p.crouch=false
          this.act(p, 'hit')
          if (p.carry !== null) Object.assign(this.stones[p.carry], { state: 'loose', x: p.x, z: p.z,y:surface(p,.24)+height/2 })
          p.carry = null
          this.emit('hit', p.id)
          b.live = false
          b.vx *= -0.28
          b.vz *= -0.28
          b.vy = 2
          if (!this.attackers().length) return this.end(1 - this.attack, 'All attackers tagged')
          this.react(1-this.attack,'taunt',.55)
        }
      }
    }
    if (this.phase === 'serve') {
      if (!b.live || b.age > 1.9) this.miss()
    } else if (b.age > R.recovery) {
      const p = nearest(
        b,
        this.players.filter((t) => t.team !== this.attack&&!t.out&&b.y<t.y+1.95&&b.y>=t.y-.2),
      )
      // Defenders scoop up or catch the ball automatically when it reaches them.
      if (p && distance(p, b) < R.pickup) {
        this.give(p)
        this.emit('catch', p.id)
      }
    }
  }
  miss() {
    for (const p of this.players) p.charge = null
    if (--this.attempts === 0) return this.end(1 - this.attack, this.settings.attempts===1?'Missed the only try':'Out of tries')
    const team = this.attackers()
    this.give(team[(this.settings.attempts - this.attempts) % team.length])
    this.serveTick = this.tick
    this.emit('miss')
  }
  step() {
    if (this.phase === 'result') return
    use(this.arena)
    this.tick++
    this.time -= STEP
    if (this.time < 1e-6) {
      if (this.phase === 'break') return this.startRound()
      if (this.phase !== 'countdown') return this.end(1 - this.attack, 'Time up')
      this.phase = 'serve'
      this.serveTick = this.tick
      this.time = this.settings.duration
      this.emit('start')
    }
    if (this.phase === 'break' || this.phase === 'countdown') return
    if (this.physics?.step()) this.dispose()
    for (const p of this.players) {
      if (p.out) continue
      if (p.bot) this.bot(p)
      else if (this.tick - p.lastMove > 24) p.input = idle()
      if(this.phase==='serve'){
        p.crouch=false
        moveVertical(p,STEP)
      }
      if (this.phase === 'chase') {
        const air=!grounded(p)
        move(p, p.input, STEP)
        if(air&&grounded(p)&&p.vyLast<-4)this.emit('land',p.id)
        p.vyLast=p.vy
        const auto = p.carry === null ? this.settings.autoPick : this.settings.autoStack
        if (p.team === this.attack && (p.bot || auto)) this.collect(p)
        if (this.winner !== null) return
      }
    }
    this.updateBall()
  }
  snapshot() {
    const { round, phase, score, time, attack, winner, reason, tick, attempts, serveTick } = this
    return {
      round,rounds:this.settings.rounds,arena:this.arena,
      phase,
      score: [...score],
      attack,
      winner,
      reason,
      tick,
      attempts,
      time: Math.ceil(time),
      serveTime: Math.ceil(10 - (tick - serveTick) * STEP) || 0,
      players: this.players.map(({ input, lastMove, dodge, vyLast, ...p }) => p),
      ball: { ...this.ball },
      stones: this.stones.map((s) => ({ ...s })),
    }
  }
  dispose() {
    this.physics?.free()
    this.physics = null
  }
}
