import {useEffect,useMemo,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import * as T from 'three'
import {obstacles} from '../shared/arena'
import {runtime} from '../client/runtime'
import {builder} from './environment'

const ink='#273340',cream='#fff2c5',wood='#b36632'
function model(o){
  const {box,add,build}=builder()
  const {w,d,kind}=o,h=o.top-o.bottom
  const color=o.x>0?'#df3425':'#00847d'
  if(kind==='awning'){
    for(let i=0;i<12;i++){
      const x=w*((i+.5)/12-.5),c=i%2?color:cream
      box(c,x,h*.5,0,w/12+.003,h,d)
      for(const z of [-1,1])add('pole',c,x,.005,z*d/2,w/12,w*.017,w/12,Math.PI/2)
    }
    for(const x of [-1,1])box(ink,x*1.44,.004,0,.072,.07,d)
  }else if(kind==='post'){
    box(ink,0,h/2,0,w,h,d)
    for(let y=.1;y<h;y+=.36)box(cream,0,y,0,w+.005,.15,d+.005)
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
  }else{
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
    for(let i=0;i<14;i++)for(let j=0;j<6;j++){
      const c=i<5?'#ffb113':i<10?'#86ad24':'#ed4326'
      add('round',c,(i-6.5)*.16,1.063+Math.sin(i+j)*.03,(j-2.5)*.168,.18,.19,.17)
    }
  }
  return build()
}

function Prop({o}){
  const geo=useMemo(()=>model(o),[o])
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
export default function Cover(){
  return obstacles.map((o,i)=><Prop key={i} o={o}/>)
}
