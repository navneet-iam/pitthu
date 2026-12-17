import {useEffect,useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {layouts} from '../shared/arena'
import {runtime} from '../client/runtime'
import {builder} from './environment'
import {car,boatHull} from './places'

const ink='#273340',cream='#fff2c5',wood='#b36632'
// Two-wheeled handcart base shared by the fruit cart and the bhel cart.
function cartBase(box,add,w,d,color){
  for(const k of [-1,1]){
    for(const m of [-1,1]){
      const x=k*.82,z=m*.48
      add('ring',ink,x,.36,z,.72,.72,1.35)
      for(let j=0;j<5;j++)box('#aaad9a',x,.36,z,.62,.02,.027,0,0,j*Math.PI/5)
      add('pole',ink,x,.36,z,.13,.15,.13,Math.PI/2)
    }
  }
  box('#105354',0,.6,0,w-.12,.49,d-.36)
  box(wood,0,.826,0,w,.115,d)
  for(const k of [-1,1]){
    box(color,0,.956,k*d*.47,w,.224,.08)
    box(cream,0,.91,k*d*.47,w,.042,.092)
    box(color,k*w*.484,.956,0,.085,.224,d)
  }
}
const postColors={school:['#2a5d9f','#2a5d9f'],office:['#d9dde2','#9aa1a8'],beach:['#f4f4f0','#2a7fd4']}
function model(o,arena){
  const {box,add,build}=builder()
  const {w,d,kind}=o,h=o.top-o.bottom
  const color=o.x>0?'#df3425':'#00847d'
  // Which way the prop faces: towards the centre of the court.
  const fz=-Math.sign(o.z)||1,side=Math.sign(o.x)||1
  if(kind==='awning'){
    for(let i=0;i<12;i++){
      const x=w*((i+.5)/12-.5),c=i%2?color:cream
      box(c,x,h*.5,0,w/12+.003,h,d)
      for(const z of [-1,1])add('pole',c,x,.005,z*d/2,w/12,w*.017,w/12,Math.PI/2)
    }
    for(const x of [-1,1])box(ink,x*1.44,.004,0,.072,.07,d)
  }else if(kind==='post'){
    const [a,b]=postColors[arena]||[ink,cream]
    box(a,0,h/2,0,w,h,d)
    for(let y=.1;y<h;y+=.36)box(b,0,y,0,w+.005,.15,d+.005)
  }else if(kind==='panel'){
    box('#563527',0,h/2,0,w,h,d-.05)
    for(let i=0;i<12;i++)box(i%3===0?'#99572c':wood,0,(i+.5)*h/12,0,w-.05,h/12-.014,d)
    for(const k of [-1,1])box(color,k*w*.47,h/2,0,.145,h,d+.04)
  }else if(kind==='crate'){
    box('#71361d',0,h/2,0,w-.06,h-.02,d-.06)
    for(const k of [-1,1]){
      for(let j=0;j<6;j++){
        const c=['#d48c45','#ba662e','#cc7d3e'][j%3]
        box(c,0,(j+.5)*h/6,k*(d/2-.022),w,h/6-.012,.043)
        box(c,k*(w/2-.022),(j+.5)*h/6,0,.043,h/6-.012,d)
        box(c,0,h-.019,(j-2.5)*d/6,w,.039,d/6-.012)
      }
      for(const m of [-1,1])box('#e4a664',m*(w/2-.06),h/2,k*(d/2-.025),.12,h,.09)
      box('#f5be73',0,h/2,k*(d/2+.012),Math.hypot(w-.18,h-.15),.122,.048,0,0,Math.atan2(h-.15,w-.18))
      box(ink,0,h-.052,k*(d/2+.029),w,.08,.025)
    }
  }else if(kind==='takht'){
    // Wooden platform bed on four turned legs, with a durrie on top. The
    // mesh origin sits at the underside, so the legs reach down to the ground.
    const g=o.bottom
    box(wood,0,h-.06,0,w,.12,d)
    box('#8a4a24',0,.03,0,w-.1,.06,d-.1)
    for(const x of [-1,1])for(const z of [-1,1]){
      add('pole','#6e3a1c',x*(w/2-.1),-g/2,z*(d/2-.1),.11,g,.11)
      add('round','#7e4523',x*(w/2-.1),-g*.45,z*(d/2-.1),.17,.12,.17)
    }
    box('#c4302b',0,h+.006,0,w-.18,.012,d-.16)
    for(let i=0;i<7;i++)box(i%2?'#f2c14e':'#1f5f8b',0,h+.013,(i-3)*(d-.2)/7,w-.2,.004,.05)
    add('round','#e9dcc0',0,h+.08,d/2-.4,w-.4,.16,.38)
  }else if(kind==='wall'){
    // Old brick wall with chipped plaster and a painted wicket.
    const rows=8
    for(let j=0;j<rows;j++)for(let i=0;i<5;i++){
      const off=j%2?.5:0
      const z=((i+off)/5-.5)*d+d/10
      if(Math.abs(z)>d/2-.02)continue
      box(['#a4462c','#b95634','#94402a'][(i+j)%3],0,(j+.5)*h/rows,z,w,h/rows-.015,d/5-.02)
    }
    box('#e7d6b8',0,h*.45,-d*.12,w+.02,h*.55,d*.55)
    for(const f of [-1,1])for(let i=-1;i<=1;i++)box('#fbfbf2',f*(w/2+.006),h*.42,-d*.12+i*.08,.004,h*.55,.025)
    box('#7b736c',0,h+.025,0,w+.05,.05,d+.04)
  }else if(kind==='drum'){
    add('pole','#1d78c4',0,h/2,0,w,h,w)
    for(const y of [.18,.5,.82])add('ring','#155a96',0,h*y,0,w*1.08,w*1.08,1.2,Math.PI/2)
    add('pole','#155a96',0,h+.01,0,w*.98,.03,w*.98)
    add('pole','#f2f2f2',w*.2,h+.035,0,.12,.04,.12)
  }else if(kind==='cart'){
    cartBase(box,add,w,d,color)
    for(let i=0;i<14;i++)for(let j=0;j<6;j++){
      const c=i<5?'#ffb113':i<10?'#86ad24':'#ed4326'
      add('round',c,(i-6.5)*.16,1.063+Math.sin(i+j)*.03,(j-2.5)*.168,.18,.19,.17)
    }
  }else if(kind==='bhel'){
    // Bhel puri cart: steel bowls of puffed rice and sev, corn on a coal brazier.
    cartBase(box,add,w,d,o.x>0?'#e8442e':'#2a7fd4')
    for(let i=0;i<4;i++){
      const x=side*(.75-i*.36)
      add('pole','#c9ced4',x,.93,-.15,.32,.08,.32)
      add('round',['#f3e2b0','#f2c94c','#c4302b','#5f9e3a'][i],x,.99,-.15,.28,.12,.28)
    }
    add('round','#f3e2b0',side*.2,1.02,.24,.7,.24,.5)
    const bx=-side*.85
    box('#2b2f33',bx,.95,0,.5,.14,.6)
    for(let i=0;i<6;i++)add('round',i%2?'#ff6a1a':'#3a2a22',bx+((i%3)-1)*.13,1.03,(i<3?-1:1)*.12,.12,.07,.12)
    for(const k of [-1,1])add('pole','#f2c94c',bx+k*.09,1.08,0,.07,.32,.07,Math.PI/2)
    add('pole','#c9ced4',side*.95,1.2,.45,.03,.5,.03)
    add('round','#ffe8a0',side*.95,1.48,.45,.14,.18,.14)
  }else if(kind==='shed'){
    for(let i=0;i<16;i++)box(i%2?'#b8bec4':'#98a0a8',w*((i+.5)/16-.5),h*.5,0,w/16+.003,h*.7,d+.1)
    for(const z of [-1,1])box('#2a5d9f',0,h*.15,z*(d/2+.05),w+.1,h*.3,.08)
  }else if(kind==='cycles'){
    box('#5b6168',0,.55,0,w,.05,.05)
    for(const k of [-1,1])box('#5b6168',k*w/2,.28,0,.05,.55,.05)
    for(const [cx,col] of [[-w/4,'#c4302b'],[w/4,'#1f5f8b']]){
      for(const k of [-1,1])add('ring','#1d1f22',cx+k*.46,.33,0,.7,.7,1.6)
      box(col,cx,.55,0,.9,.045,.045,0,0,.08)
      box(col,cx-.08,.42,0,.7,.045,.045,0,0,-.62)
      box(col,cx-.24,.52,0,.045,.4,.045,0,0,.25)
      box(col,cx+.4,.55,0,.045,.48,.045,0,0,-.25)
      box('#2b2f33',cx-.28,.76,0,.22,.05,.12)
      box('#2b2f33',cx+.36,.82,0,.05,.05,.5)
      box('#c9ced4',cx+.55,.7,0,.3,.05,.22)
    }
  }else if(kind==='cooler'){
    box('#c9ced4',0,h*.38,0,w,h*.76,d)
    box('#aeb4bb',0,h*.88,0,w*.92,h*.24,d*.92)
    box('#1f5f8b',0,h*.62,fz*(d/2+.005),w*.8,.2,.01)
    for(const k of [-1,1])add('pole','#e0e3e6',k*.2,h*.47,fz*(d/2+.05),.05,.12,.05,Math.PI/2)
    box('#7b8288',0,h*.38,fz*(d/2+.06),w*.7,.03,.14)
  }else if(kind==='tyres'){
    const cols=['#f2b51d','#c4302b','#2a7fd4']
    box('#8a5a3a',0,.03,0,w,.06,d)
    for(let i=0;i<3;i++){
      const x=(i-1)*w/3
      add('pole',cols[i],x,h-.36,0,.72,.26,.72,Math.PI/2)
      add('pole','#2b2f33',x,h-.36,0,.38,.28,.38,Math.PI/2)
    }
  }else if(kind==='desk'){
    const top='#b07a45',metal='#3d4650',back=-fz
    box(top,0,h-.03,back*d*.18,w,.05,d*.55,-back*.12)
    box(top,0,h-.32,back*d*.18,w-.1,.03,d*.45)
    box(top,0,.44,-back*d*.3,w,.05,d*.32)
    for(const k of [-1,1]){
      box(metal,k*(w/2-.06),h/2,back*d*.18,.05,h,.05)
      box(metal,k*(w/2-.06),.22,-back*d*.3,.05,.44,.05)
      box(metal,k*(w/2-.06),.05,0,.05,.05,d)
    }
    add('pole','#2b2f33',w*.3,h+.01,back*d*.3,.06,.03,.06)
  }else if(kind==='climber'){
    // Deck on four tall posts; origin at the underside so legs reach down.
    const g=o.bottom,cols=['#c4302b','#2a7fd4','#f2b51d','#2bb673']
    box('#f2b51d',0,h-.05,0,w,.1,d)
    box('#2bb673',0,.02,0,w-.08,.04,d-.08)
    let n=0
    for(const x of [-1,1])for(const z of [-1,1]){
      const len=g+h+.6
      add('pole',cols[n++],x*(w/2-.05),-g+len/2,z*(d/2-.05),.08,len,.08)
    }
    for(const x of [-1,1])box('#2a7fd4',x*(w/2-.05),h+.55,0,.05,.05,d-.1)
    for(let y=-g+.25;y<0;y+=.28)box('#c9ced4',0,y,d/2-.05,w-.1,.04,.04)
  }else if(kind==='mural'){
    box('#f5f1e6',0,h/2,0,w,h,d)
    const cols=['#e8442e','#f2b51d','#2bb673','#2a7fd4','#d9579a','#ff7a1a']
    for(const f of [-1,1])for(let i=0;i<6;i++)box(cols[i],f*(w/2+.004),h*.5,(i-2.5)*d/6.4,.006,h*.42,d/7.5)
    box('#9b3b2e',0,h+.025,0,w+.05,.05,d+.04)
  }else if(kind==='bin'){
    add('pole','#2f7a55',0,h*.46,0,w*.9,h*.92,w*.9)
    add('pole','#25603f',0,h*.95,0,w,h*.1,w)
    box('#ffffff',0,h*.6,fz*w*.45,w*.5,.12,.01)
  }else if(kind==='pergola'){
    for(let i=0;i<9;i++)box('#8b5a2b',w*((i+.5)/9-.5),h*.55,0,.1,h*.5,d+.2)
    for(const z of [-1,1])box('#6e4520',0,h*.2,z*(d/2-.05),w+.2,h*.4,.12)
    for(let i=0;i<14;i++)add('round',['#4b8b3f','#5f9e3a','#3f7d3a'][i%3],Math.sin(i*2.3)*w*.42,h+.06,Math.cos(i*1.7)*d*.4,.6,.22,.5)
    for(let i=0;i<5;i++)add('round','#d9579a',Math.sin(i*4.1)*w*.4,h+.14,Math.cos(i*3.3)*d*.38,.12,.1,.12)
  }else if(kind==='counter'){
    box('#2b2f33',0,h/2,0,w,h,d)
    box('#8b5a2b',0,h*.48,fz*(d/2+.005),w,h*.86,.01)
    box(o.x>0?'#c8102e':'#2a7fd4',0,h*.78,fz*(d/2+.012),w,.14,.01)
    box('#e9e4da',0,h+.02,0,w+.06,.04,d+.06)
    box('#c9ced4',-.8*side,h+.27,0,.45,.5,.38)
    box('#2b2f33',-.8*side,h+.2,fz*.2,.3,.14,.02)
    for(let i=0;i<4;i++)add('pole','#ffffff',side*(.1+i*.18),h+.08,0,.08,.11,.08)
  }else if(kind==='vending'){
    box('#c8102e',0,h/2,0,w,h,d)
    box('#1c2a3a',-w*.1,h*.6,fz*(d/2+.005),w*.62,h*.62,.01)
    const goods=['#f2b51d','#2bb673','#e8442e','#2a7fd4','#ffffff','#ff7a1a']
    for(let r=0;r<5;r++)for(let c=0;c<4;c++)box(goods[(r+c)%6],-w*.1+(c-1.5)*w*.14,h*.38+r*h*.1,fz*(d/2+.012),.09,.11,.01)
    box('#e0e3e6',w*.33,h*.62,fz*(d/2+.006),.15,h*.3,.01)
    box('#111111',-w*.1,h*.14,fz*(d/2+.006),w*.6,.14,.01)
  }else if(kind==='car'){
    car(add,box,0,0,o.x>0?'#c8102e':'#e8e8ea','x')
  }else if(kind==='planter'){
    box('#b9bcc0',0,h*.4,0,w,h*.8,d)
    box('#d2d6db',0,h*.8,0,w+.06,.05,d+.06)
    for(let i=0;i<6;i++)add('round',['#4b8b3f','#3f7d3a','#5f9e3a'][i%3],(i/5-.5)*(w-.4),h*.92,Math.sin(i*2)*.12,.48,.4,.48)
    for(let i=0;i<7;i++)add('round',i%2?'#ffd23a':'#d9579a',(i/6-.5)*(w-.3),h+.06,Math.cos(i*2.6)*.18,.09,.08,.09)
  }else if(kind==='boom'){
    for(let i=0;i<9;i++)box(i%2?'#ffffff':'#d9251d',w*((i+.5)/9-.5),h/2,0,w/9+.002,h,d)
  }else if(kind==='pillar'){
    box('#f2c200',0,h/2,0,w,h,d)
    for(let i=0;i<4;i++)box('#1d1f22',0,.15+i*.28,0,w+.01,.1,d+.01)
    add('round','#ff3b2f',0,h+.06,0,.14,.14,.14)
  }else if(kind==='hedge'){
    box('#3f7d3a',0,(h-.1)/2,0,w,h-.1,d)
    for(let i=0;i<7;i++)add('round',['#4b8b3f','#3f7d3a','#56963f'][i%3],0,h-.12,(i/6-.5)*(d-.4),w,.3,.5)
    for(let i=0;i<9;i++)add('round','#fff3f6',Math.sin(i*3)*w*.4,h*.5+Math.cos(i*2)*.2,(i/8-.5)*d,.05,.05,.05)
  }else if(kind==='pot'){
    add('pole','#f4f0e6',0,h*.36,0,w,h*.72,w)
    add('pole','#c96f3b',0,h*.62,0,w*1.02,.06,w*1.02)
    add('round','#4b8b3f',0,h*.86,0,w*.95,.45,w*.95)
    for(let i=0;i<6;i++)box('#3f8f3a',Math.cos(i)*.22,h+.15,Math.sin(i)*.22,.1,.04,.5,.5,Math.PI/2-i)
  }else if(kind==='umbrella'){
    add('cone',o.x>0?'#e8442e':'#2a7fd4',0,h*.5,0,w,h,d)
    add('cone','#ffffff',0,h*.78,0,w*.34,h*.5,d*.34)
    add('ring','#ffffff',0,.01,0,w*1.08,w*1.08,.8,Math.PI/2)
  }else if(kind==='lounger'){
    const c=o.x>0?'#2a7fd4':'#e8442e'
    box('#f4f4f0',0,.2,0,w,.05,d)
    for(const k of [-1,1])for(const m of [-1,1])box('#f4f4f0',k*(w/2-.08),.1,m*(d/2-.05),.05,.2,.05)
    for(let i=0;i<5;i++)box(i%2?'#ffffff':c,-w*.12+(i-2)*.24,.25,0,.24,.03,d*.85)
    box(c,side*w*.36,.42,0,.6,.04,d*.85,0,0,side*.9)
  }else if(kind==='kulfi'){
    box('#f4f4f0',0,h*.55,0,w,h*.6,d)
    box('#2a7fd4',0,h*.62,0,w+.01,.12,d+.01)
    for(let i=0;i<3;i++)add('pole','#c9ced4',0,h*.86+.02,(i-1)*.36,.26,.05,.26)
    for(const k of [-1,1]){
      add('pole','#2b2f33',k*(w/2+.04),.3,-d*.2,.6,.06,.6,0,0,Math.PI/2)
      add('pole','#c9ced4',k*(w/2+.06),.3,-d*.2,.12,.07,.12,0,0,Math.PI/2)
    }
    box('#c9ced4',0,h*.78,d/2+.22,w*.8,.04,.04)
    for(const k of [-1,1])box('#c9ced4',k*w*.4,h*.78,d/2+.11,.04,.04,.22)
    add('round','#c9a33a',w*.3,h+.04,d*.3,.08,.06,.08)
  }else if(kind==='boat'){
    boatHull(add,box,0,0,0,o.x>0?'#1f6fb2':'#2bb673',o.x>0?'#f2b51d':'#ffffff',3.8,'x')
    for(const k of [-1,1])box('#8b5a2b',k*.5,.7,.3*k,1.6,.04,.08,0,.4*k)
    add('round','#3a3f2a',-.6,.7,0,.6,.18,.5)
  }else if(kind==='net'){
    box('#f4f4f0',0,h-.035,0,.07,.07,d)
    box('#f4f4f0',0,.03,0,.05,.05,d)
    for(let i=1;i<23;i++)box('#1d1f22',0,h/2,(i/23-.5)*d,.012,h-.06,.012)
    for(let j=1;j<7;j++)box('#1d1f22',0,j*h/7,0,.012,.012,d)
  }else if(kind==='rocks'){
    const greys=['#8a8178','#9b9185','#766e66','#a89f92','#857b70']
    const list=[[-.75,.9,.86],[-.3,.7,.8],[.15,.86,.9],[.55,.6,.75],[.85,.48,.6]]
    list.forEach(([z,hh,ww],i)=>add('round',greys[i],((i%2)-.5)*.12,hh/2,z*(d/2),ww*w,hh,.62,0,i))
    for(let i=0;i<6;i++)add('round',greys[i%5],Math.sin(i*2.2)*w*.5,.06,Math.cos(i*1.4)*d*.45,.16,.12,.16)
  }else if(kind==='coconuts'){
    add('pole','#8a6a3e',0,.25,0,w,.5,w)
    add('ring','#6b4f2c',0,.5,0,w*1.05,w*1.05,1,Math.PI/2)
    for(let i=0;i<7;i++){
      const a=i*.9,r=i<6?.17:0
      add('round',i%2?'#5f8f2a':'#6fa83a',Math.cos(a)*r,i<6?.58:.7,Math.sin(a)*r,.26,.28,.26)
    }
  }
  return build()
}

function Prop({o,arena}){
  const geo=useMemo(()=>model(o,arena),[o,arena])
  const mat=useRef()
  const bounds=useMemo(()=>new T.Box3(new T.Vector3(o.x-o.w/2,o.bottom,o.z-o.d/2),new T.Vector3(o.x+o.w/2,o.top,o.z+o.d/2)).expandByScalar(.11),[o])
  const ray=useMemo(()=>new T.Ray(),[])
  const point=useMemo(()=>new T.Vector3(),[])
  useFrame(({camera})=>{
    const p=runtime.nodes[runtime.id]?.group
    if(!p)return
    ray.origin.copy(camera.position)
    ray.direction.copy(p.position).sub(camera.position)
    ray.direction.y+=1.14
    const dist=ray.direction.length()
    ray.direction.normalize()
    // Only fade pieces between this player's body and their camera.
    const obscures=bounds.containsPoint(ray.origin)||(ray.intersectBox(bounds,point)&&point.distanceTo(ray.origin)<dist)
    mat.current.opacity=obscures?.12:1
    mat.current.depthWrite=!obscures
  })
  return <mesh castShadow receiveShadow position={[o.x,o.bottom,o.z]} geometry={geo}>
    <meshLambertMaterial ref={mat} vertexColors transparent/>
  </mesh>
}
export default function Cover({arena}){
  return (layouts[arena]||layouts.gully).map((o,i)=><Prop key={arena+i} o={o} arena={arena}/>)
}
