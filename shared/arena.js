// Collision layouts for every arena, shared by the simulation, prediction and
// scene. Sizes in metres. Every obstacle is an axis-aligned box from `bottom`
// to `top`. A box with a raised bottom (awning, takht, net) can be passed
// under if the player fits. Each layout is mirrored through the centre so both
// ends of the court get the same cover.
export const arenas=['gully','school','office','beach']
export const layouts={}
function layout(name,build){
  const list=[]
  const add=(kind,x,z,w,d,top,bottom=0)=>list.push({kind,x,z,w,d,top,bottom})
  for(const side of [-1,1])build(add,side)
  layouts[name]=list
}
layout('gully',(add,side)=>{
  const x=7.4*side,z=-3*side
  add('awning',x,z,3.2,2.6,2.38,2.18)
  add('panel',x,z-1.18*side,3.1,.19,2.18)
  for(const k of [-1,1])add('post',x+k*1.45,z+1.15*side,.13,.13,2.18)
  add('crate',x-2.38*side,z,1.14,1.22,1.15)
  add('cart',6.65*side,3.3*side,2.45,1.22,1.18)
  add('crate',-3.75*side,6.9*side,1.45,1.24,.89)
  // Wooden takht: crouch to crawl under it, or jump on top.
  add('takht',8.6*side,5.6*side,1.25,2.3,1.24,1.1)
  // Half-height brick wall to crouch behind.
  add('wall',4.75*side,1.9*side,.34,2.1,.98)
  add('drum',8.75*side,7.75*side,.66,.66,.94)
  add('drum',-8.95*side,-1.1*side,.66,.66,.94)
})
layout('school',(add,s)=>{
  // Cycle shed: walk under the tin roof, hide behind the parked cycles.
  add('shed',7.2*s,-3.4*s,3.4,2.4,2.42,2.2)
  for(const k of [-1,1])for(const m of [-1,1])add('post',7.2*s+k*1.6,-3.4*s+m*1.1,.12,.12,2.2)
  add('cycles',7.2*s,-4.25*s,2.9,.5,.95)
  add('cooler',4.95*s,-3*s,.8,.7,1.5)
  add('tyres',6.4*s,3.6*s,2.2,.9,.72)
  add('desk',-3.6*s,7*s,1.5,.7,.8)
  // Climbing frame with a deck: crawl under or climb on top.
  add('climber',8.7*s,6.2*s,1.2,2.2,1.24,1.1)
  add('mural',4.2*s,1.6*s,.34,2.2,1)
  add('bin',8.9*s,8*s,.6,.6,.9)
  add('bin',-8.8*s,-1.6*s,.6,.6,.9)
})
layout('office',(add,s)=>{
  // Café pergola with a coffee counter at the back.
  add('pergola',7.3*s,-3.2*s,3.2,2.6,2.4,2.2)
  for(const k of [-1,1])for(const m of [-1,1])add('post',7.3*s+k*1.5,-3.2*s+m*1.2,.14,.14,2.2)
  add('counter',7.3*s,-4.05*s,2.6,.55,1.1)
  add('vending',4.95*s,-3*s,.9,.8,1.85)
  add('car',6.4*s,3.7*s,3.6,1.7,1.38)
  add('planter',-3.6*s,7.1*s,1.7,.8,.75)
  // Parking boom barrier: duck under the arm or jump over it.
  add('boom',8.25*s,6.1*s,2.7,.14,1.2,1.08)
  add('pillar',9.8*s,6.1*s,.36,.36,1.25)
  add('hedge',4.2*s,1.6*s,.6,2.2,1.02)
  add('pot',8.9*s,8.1*s,.7,.7,.92)
  add('pot',-8.8*s,-1.6*s,.7,.7,.92)
})
layout('beach',(add,s)=>{
  // A big beach umbrella on one pole, a lounger in its shade.
  add('umbrella',7.2*s,-3.3*s,3,3,2.45,2.15)
  add('post',7.2*s,-3.3*s,.12,.12,2.15)
  add('lounger',7.2*s,-4.3*s,1.9,.7,.5)
  add('kulfi',4.9*s,-3*s,.9,1.3,1.25)
  add('boat',6.4*s,3.7*s,3.8,1.3,1.05)
  add('bhel',-3.8*s,7.3*s,2.45,1.22,1.18)
  // Volleyball net: it stops the ball, and you can duck under it.
  add('net',8.9*s,6*s,.06,3.4,2.25,1.2)
  for(const m of [-1,1])add('post',8.9*s,6*s+m*1.75,.1,.1,2.25)
  add('rocks',4.2*s,1.6*s,.9,2.1,.9)
  add('coconuts',8.9*s,8.3*s,.7,.7,.8)
  add('coconuts',-8.8*s,-1.6*s,.7,.7,.8)
})
// How the ball behaves on the ground: sand swallows bounce, tiles return it.
export const grounds={
  gully:{bounce:.48,roll:.945},
  school:{bounce:.45,roll:.94},
  office:{bounce:.58,roll:.958},
  beach:{bounce:.24,roll:.88},
}
// The simulation reads the active layout. Each Game selects its own arena
// before it steps, so rooms with different arenas share one server process.
export let current='gully',obstacles=layouts.gully,ground=grounds.gully
export function use(name){
  if(!layouts[name])name='gully'
  current=name
  obstacles=layouts[name]
  ground=grounds[name]
}
export const STAND=1.87,CROUCH=1.05
export const tall=p=>p.crouch?CROUCH:STAND
export const inside=(p,o,pad=0)=>Math.abs(p.x-o.x)<o.w/2+pad&&Math.abs(p.z-o.z)<o.d/2+pad
export function surface(p,pad=0){
  let h=0
  for(const o of obstacles)if(o.top<=p.y+.001&&inside(p,o,pad))h=Math.max(o.top,h)
  return h
}
// True when nothing overhead stops a crouching player from standing up.
export function canStand(p){
  for(const o of obstacles){
    if(!inside(p,o,.24)||p.y>=o.top-.001)continue
    if(p.y+STAND>o.bottom+.001&&p.y+CROUCH<=o.bottom+.001)return false
  }
  return true
}
export function grounded(p){
  return p.vy===0&&Math.abs(p.y-surface(p,.24))<=.001
}
export function jump(p){
  if(!grounded(p))return false
  if(p.crouch){
    if(!canStand(p))return false
    p.crouch=false
  }
  p.vy=7.15
  return true
}
export function moveVertical(p,dt){
  const before=p.y,h=tall(p)
  p.vy-=18*dt
  p.y+=p.vy*dt
  let floor=0,ceiling=Infinity
  for(const o of obstacles){
    if(!inside(p,o,.24))continue
    if(before>=o.top-.001)floor=Math.max(floor,o.top)
    if(before+h<=o.bottom+.001)ceiling=Math.min(ceiling,o.bottom-h)
  }
  if(p.y<=floor){p.y=floor;p.vy=0}
  if(p.y>ceiling){p.y=ceiling;p.vy=0}
}
export function blockSide(p,k,old){
  const h=tall(p)
  for(const o of obstacles){
    if(p.y>=o.top-.001||p.y+h<=o.bottom+.001||!inside(p,o,.24))continue
    p[k]=old
    p['v'+k]=0
    break
  }
}
export function rebound(b,prev,r){
  for(const o of obstacles){
    if(!inside(b,o,r)||b.y+r<=o.bottom||b.y-r>=o.top)continue
    if(prev.y-r>=o.top-.001){
      b.y=o.top+r
      b.vy=b.vy<-.8?-b.vy*.42:0
      b.vx*=.92;b.vz*=.92
      return prev.vy < -1.5
    }
    if(prev.y+r<=o.bottom+.001){b.y=o.bottom-r;b.vy=-Math.abs(b.vy)*.55;return true}
    const k=Math.abs(prev.x-o.x)>=o.w/2+r?'x':'z'
    b[k]=o[k]+(prev[k]<o[k]?-1:1)*((k==='x'?o.w:o.d)/2+r+.001)
    b['v'+k]*=-.54
    return true
  }
  return false
}
