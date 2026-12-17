import test from 'node:test'
import assert from 'node:assert/strict'
import rapier from '@dimforge/rapier3d-compat'
import { Game } from '../shared/game.js'
import { distance, RULES, center,height,fling,move,idle } from '../shared/rules.js'
import { layouts,canStand,arenas,inside,tall,use } from '../shared/arena.js'
import { integrate } from '../shared/physics.js'
const obstacles=layouts.gully
await rapier.init()
const fresh = () =>
  new Game(rapier, [
    { id: 'a', team: 0 },
    { id: 'b', team: 1 },
  ])
function step(g, n) {
  for (let i = 0; i < n; i++) g.step()
}
function serve(g) {
  step(g, 180)
  const [a, b] = g.players
  g.command(b, { type: 'charge' })
  g.command(b, { type: 'throw', x: 0, z: 0 })
  assert.equal(g.ball.owner, 'a')
  g.command(a, { type: 'charge' })
  step(g, 30)
  g.command(a, { type: 'throw', x: 0, z: 0 })
  step(g, 125)
  assert.equal(g.phase, 'chase')
  assert.equal(g.stones.filter((s) => s.state === 'loose').length, 7)
}
function run(g, p, target) {
  for (let i = 0; i < 260; i++) {
    const d = distance(p, target)
    if (d < 0.94 || g.phase !== 'chase') return
    g.command(p, { type: 'move', x: (target.x - p.x) / d, z: (target.z - p.z) / d })
    // Hop over low cover between the runner and the stone.
    if (i % 20 === 19 && Math.hypot(p.vx, p.vz) < 1) g.command(p, { type: 'jump' })
    g.step()
  }
  assert.fail('Could not reach target')
}
test('seven physical pickups, ordered rebuild, role swap and match finish', () => {
  const g = fresh()
  serve(g)
  const a = g.players[0]
  for (let i = 0; i < 7; i++) {
    for (let retry = 0; retry < 8 && a.carry === null && g.phase === 'chase'; retry++) {
      const t = g.stones
        .filter((s) => s.state === 'loose')
        .sort((s, t) => distance(s, a) - distance(t, a))[0]
      if (!t) break
      // Walking onto a loose stone picks it up without a button press.
      run(g, a, t)
      g.step()
    }
    if (g.phase !== 'chase') break
    run(g, a, center)
    g.step()
  }
  assert.equal(g.phase, 'break')
  assert.deepEqual(g.score, [1, 0])
  g.stones.forEach((s, i) => assert.equal(s.y, (i + 0.5) * height))
  step(g, 420)
  assert.equal(g.ball.owner, 'b')
  step(g, 1900)
  assert.equal(g.phase, 'result')
  assert.deepEqual(g.score, [2, 0])
})
test('direct tag drops carried stone, ends round, and prevents further play', () => {
  const g = fresh()
  serve(g)
  const [a, b] = g.players
  a.x = 3
  a.z = 0
  b.x = 6
  b.z = 0
  Object.assign(g.stones[4], { x: 3, z: 0 })
  g.give(b)
  g.command(a,{type:"pickup"})
  g.step()
  assert.notEqual(a.carry, null)
  g.command(b, { type: 'charge' })
  step(g, 10)
  g.command(b, { type: 'throw', x: 3, z: 0 })
  step(g, 24)
  assert.equal(a.out, true)
  assert.equal(a.carry, null)
  assert.equal(g.stones.filter((s) => s.state === 'loose').length, 7)
  assert.deepEqual(g.score, [0, 1])
})
test('movement clamped and invalid input ignored, bounced ball cannot tag', () => {
  const g = fresh()
  serve(g)
  const a = g.players[0]
  g.command(a, { type: 'move', x: NaN, z: Infinity })
  g.command(a, { type: 'move', x: 1e12, z: 1e12 })
  const start = { ...a }
  step(g, 8)
  assert.ok(distance(a, start) <= (8 * RULES.speed) / 60)
  for (let i = 0; i < 25; i++) {
    g.command(a, { type: 'move', x: 1, z: 1 })
    step(g, 10)
  }
  assert.equal(a.x, 10)
  assert.equal(a.z, 9)
  g.ball = { x: 10, y: 0.11, z: 9, vx: 0, vy: -4, vz: 0, live: true, age: 0.3 }
  g.step()
  assert.equal(a.out, false)
})
test('jump, land on a crate, jump again and reject airborne boosts',()=>{
  const g=fresh();serve(g)
  const a=g.players[0]
  Object.assign(a,{x:3.4,z:-3})
  g.command(a,{type:'jump'})
  for(let tick=0;tick<26;tick++){
    g.command(a,{type:'move',x:.64,z:0})
    g.step()
  }
  assert.ok(a.y>1.15)
  const vy=a.vy
  g.command(a,{type:'jump'})
  assert.equal(a.vy,vy)
  g.command(a,{type:'move',x:0,z:0})
  step(g,30)
  assert.equal(a.y,1.15)
  g.command(a,{type:'jump'});step(g,17)
  assert.ok(a.y>2.38)
})
test('ball hits cover, attackers can dodge by jumping and only defenders pick up',()=>{
  const g=fresh();serve(g)
  const [a,b]=g.players
  Object.assign(a,{x:7.4,z:-3})
  g.ball={x:7.4,y:1.1,z:-4.7,vx:0,vy:0,vz:22,age:.7,live:true}
  step(g,5)
  assert.ok(!g.ball.live && g.ball.vz<0 && !a.out)
  Object.assign(a,{x:2,z:4,y:1.1,vy:1})
  g.ball={x:2,y:.65,z:4,vx:0,vy:0,vz:0,live:true,age:1}
  g.step()
  assert.equal(a.out,false)
  // The attacker standing on the ball can't take it; a defender scoops it up.
  Object.assign(a,{y:0,vy:0})
  g.ball.live=false;g.step()
  assert.ok(!g.ball.owner)
  b.x=2.3;b.z=4
  g.step()
  assert.equal(g.ball.owner,b.id)
})
test('round options, gesture cooldown and smaller tower',()=>{
  const g=new Game(rapier,[{id:'a',team:0},{id:'b',team:1}],()=>{},{duration:30,rounds:1})
  step(g,180)
  assert.equal(g.snapshot().time,30)
  assert.ok(g.stones.at(-1).y<.5)
  const p=g.players[0]
  g.command(p,{type:'gesture',name:'wave'})
  g.command(p,{type:'gesture',name:'dance'})
  assert.equal(p.emote,'wave')
  step(g,1801)
  assert.equal(g.phase,'result')
})

test('manual slingshot throw: aim, power from charge time, capped client power',()=>{
  const g=fresh()
  step(g,180)
  const a=g.players[0]
  assert.equal(g.ball.owner,'a')
  g.command(a,{type:'charge'})
  step(g,6)
  // Claiming full power after a tenth of a second is capped by the server.
  g.command(a,{type:'throw',yaw:Math.PI,pitch:.3,power:1})
  const speed=Math.hypot(g.ball.vx,g.ball.vy,g.ball.vz)
  assert.ok(speed<7+17*.3,'power is capped to measured charge plus slack')
  // Yaw 0 faces -z, matching the camera.
  const v=fling({x:0,z:0,y:0},0,0,1)
  assert.ok(v.vz<-23&&Math.abs(v.vx)<1e-9&&Math.abs(v.vy)<1e-9)
})
test('a well aimed manual throw breaks the tower',()=>{
  const g=fresh()
  step(g,180)
  const a=g.players[0]
  g.command(a,{type:'charge'})
  step(g,12)
  // From (0,6) straight at the tower: yaw 0 faces -z.
  g.command(a,{type:'throw',yaw:0,pitch:.1,power:.253})
  step(g,90)
  assert.equal(g.phase,'chase')
})
test('crouch: slower, shorter hitbox, fits under the takht and stays down until clear',()=>{
  const p={x:0,z:5,y:0,vx:0,vz:0,vy:0}
  for(let i=0;i<60;i++)move(p,{x:1,z:0},1/60)
  const run=p.x
  const q={x:0,z:5,y:0,vx:0,vz:0,vy:0}
  for(let i=0;i<60;i++)move(q,{x:1,z:0,crouch:true},1/60)
  assert.ok(q.x<run*.6)
  const takht=obstacles.find(o=>o.kind==='takht'&&o.z>0)
  // Standing: blocked at the edge. Crouching: walks underneath.
  const stand={x:takht.x,z:takht.z-1.4,y:0,vx:0,vz:0,vy:0}
  for(let i=0;i<90;i++)move(stand,{x:0,z:1},1/60)
  assert.ok(stand.z<takht.z-takht.d/2)
  const duck={x:takht.x,z:takht.z-1.4,y:0,vx:0,vz:0,vy:0}
  for(let i=0;i<30;i++)move(duck,{x:0,z:1,crouch:true},1/60)
  assert.ok(Math.abs(duck.z-takht.z)<takht.d/2)
  assert.equal(canStand(duck),false)
  move(duck,{x:0,z:0},1/60)
  assert.equal(duck.crouch,true)
})
test('sprint is faster and runs out of breath',()=>{
  const p={x:-9,z:0,y:0,vx:0,vz:0,vy:0}
  for(let i=0;i<60;i++)move(p,{x:1,z:0,sprint:true},1/60)
  assert.ok(p.x+9>RULES.speed*1.15)
  for(let i=0;i<180;i++)move(p,{x:i%2?1:-1,z:0,sprint:true},1/60)
  assert.equal(p.tired,true)
  for(let i=0;i<120;i++)move(p,idle(),1/60)
  assert.equal(p.tired,false)
})
test('a crouched attacker behind the wall is safe from a waist-high throw',()=>{
  const g=fresh();serve(g)
  const [a]=g.players
  const wall=obstacles.find(o=>o.kind==='wall'&&o.x>0)
  Object.assign(a,{x:wall.x+.45,z:wall.z,crouch:true})
  g.ball={x:wall.x-3,y:.7,z:wall.z,vx:16,vy:0,vz:0,live:true,age:.3}
  step(g,20)
  assert.equal(a.out,false)
})
test('every gesture is accepted, also during the countdown',()=>{
  const g=fresh()
  const p=g.players[0]
  for(const name of ['shout','wave','dance','taunt','clap','namaste']){
    g.command(p,{type:'gesture',name})
    assert.equal(p.emote,name)
    step(g,100)
  }
})

test('every arena layout is mirrored, clear of spawns and the tower, and inside the court',()=>{
  const spawns=[[0,6],[-3,6],[3,6],[6,6],[2.15,-5],[-2.15,-5],[5.6,-5],[-5.6,-5]]
  for(const name of arenas){
    const list=layouts[name]
    for(const o of list){
      assert.ok(list.some(m=>m.kind===o.kind&&Math.abs(m.x+o.x)<1e-9&&Math.abs(m.z+o.z)<1e-9),name+' '+o.kind+' has a mirror')
      assert.ok(Math.abs(o.x)+o.w/2<=10.2&&Math.abs(o.z)+o.d/2<=9.2,name+' '+o.kind+' inside the court')
      assert.ok(Math.hypot(Math.max(0,Math.abs(o.x)-o.w/2),Math.max(0,Math.abs(o.z)-o.d/2))>1.6,name+' '+o.kind+' clear of the tower')
      for(const [x,z] of spawns)if(o.bottom<1.87)assert.ok(!inside({x,z},o,.24),name+' spawn '+x+','+z+' clear of '+o.kind)
    }
  }
})
test('bot matches finish in every arena and nobody ends up inside cover',()=>{
  for(const arena of arenas){
    const roster=[0,1,2,3,4,5].map(i=>({id:'p'+i,name:'P'+i,team:i%2,bot:true}))
    const g=new Game(rapier,roster,()=>{},{arena,duration:30,rounds:2})
    assert.equal(g.snapshot().arena,arena)
    for(let i=0;i<60*80&&g.phase!=='result';i++){
      g.step()
      if(i%7)continue
      for(const p of g.players)for(const o of layouts[arena])
        assert.ok(!(inside(p,o,.2)&&p.y<o.top-.02&&p.y+tall(p)>o.bottom+.02),arena+': '+p.id+' inside '+o.kind)
    }
    assert.equal(g.phase,'result',arena+' match finished')
    g.dispose()
  }
  use('gully')
})
test('the ball dies in beach sand and bounces higher on the office court',()=>{
  const apex=name=>{
    use(name)
    const b={x:0,y:2.5,z:0,vx:0,vy:0,vz:0}
    let falling=true,top=0
    for(let i=0;i<240;i++){
      integrate(b)
      if(falling&&b.vy>0)falling=false
      if(!falling)top=Math.max(top,b.y)
    }
    return top
  }
  const beach=apex('beach'),office=apex('office'),gully=apex('gully')
  assert.ok(beach<gully&&gully<office,[beach,gully,office].join())
})
