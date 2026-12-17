import {useMemo,useEffect} from 'react'
import * as T from 'three'
import {builder} from './environment'

const shopNames=[['शर्मा चाय','SHARMA  TEA  STALL','#ae2417'],['अपना किराना','APNA  GENERAL  STORE','#006462'],['गली स्पोर्ट्स','GULLY  SPORTS','#174675'],['मीठा पान','MEETHA  PAAN','#92334a']]
function sign(i){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=200
  const c=canvas.getContext('2d')
  const [name,sub,bg]=shopNames[i]
  c.fillStyle=bg;c.fillRect(0,0,768,200)
  c.lineWidth=6;c.strokeStyle='#ffc752';c.strokeRect(9,9,750,182)
  c.fillStyle='#ffe480';c.font='bold 95px sans-serif';c.textAlign='center'
  c.fillText(name,384,108,680)
  c.fillStyle='#fffde0';c.font='900 42px sans-serif';c.fillText(sub,384,166,720)
  for(let j=0;j<3800;j++){
    c.fillStyle='#41241333';c.fillRect(Math.random()*768,Math.random()*200,Math.random()*5,2)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
const stalls=[[-5,-11],[5,-11],[5,11],[-5,11]]
function scenery(){
  const {box,add,build}=builder(),dark='#26303a',gold='#f5a82c'
  for(let i=0;i<stalls.length;i++){
    const [x,z]=stalls[i],side=Math.sign(z)
    box('#513533',x,1.46,z+side*.6,4.4,2.94,.99)
    for(let n=0;n<14;n++){
      const dx=(n-6.5)*.315
      box(n%2?'#faf1bf':shopNames[i][2],x+dx,2.023,z,.316,.14,1.2,-side*.21)
    }
    for(let row=0;row<3;row++){
      box('#ad7545',x,1+row*.32,z,4.32,.053,.44)
      for(let j=0;j<16;j++)box(['#f55529','#dda41f','#259073','#dbd49b'][j%4],x+(j-7.5)*.26,1.14+row*.32,z,.195,.244,.18)
    }
    for(const k of [-1,1])box('#f9db8a',x+k*2.1,1.25,z,.17,2.5,.3)
  }
  for(const k of [-1,1]){
    // Power distribution poles and drooping insulated wires.
    for(const x of [-11.6,0,11.6]){
      add('pole','#6b5746',x,3.85,k*12.5,.165,7.7,.165)
      for(const y of [5.92,6.38,7.24]){
        box(dark,x,y,k*12.5,.18,.095,1.8)
        for(const m of [-1,1])add('pole','#e0e3d9',x,y+.11,k*12.5+m*.76,.108,.22,.108)
      }
    }
    for(let j=0;j<4;j++)for(let m=0;m<48;m++){
      const x=-11.6+(m+.5)*11.6/24,t=(m%24+.5)/24
      const depth=.46+j*.097
      box(dark,x,7.4-j*.39-Math.sin(t*Math.PI)*depth,12.5*k+j*.25,.499,.024,.021,0,0,-Math.cos(t*Math.PI)*depth*Math.PI/11.6)
    }
    // Laundry, rooftop antennas, satellite dishes and potted marigolds.
    for(let n=-2;n<=2;n++){
      const x=4.9*n,h=[9,5.6,7,4.8,8.6][n+2]
      add('pole',dark,x-.85,h+.83,14.9*k,.055,1.62,.055)
      add('round','#e3dac6',x-.85,h+1.25,14.85*k,.9,.79,.14,-k*.5,.32)
      box(dark,x,3.89,k*13.31,4.8,.025,.04)
      if(n%2)for(let j=0;j<5;j++){
        box(['#ec512a','#eecc56','#fce5d1','#297888','#b23466'][j],x+(j-2)*.8,3.54,k*13.28,.68,.78,.06,0,0,.07*j-.13)
      }
    }
    for(let i=0;i<9;i++){
      const x=k*(9.6-i*.16),z=k*9.64
      add('pole','#b64324',x,1.33,z,.34,.33,.34)
      add('round','#63912e',x,1.62,z,.47,.58,.4)
      add('round',i%2?gold:'#ff5e38',x,1.9,z,.23,.28,.23)
    }
  }
  // Chai on the wall ledge: a stove, a steaming kettle and cutting-chai glasses.
  box('#3a3f45',-6.4,1.22,-10.2,.34,.1,.3)
  add('pole','#c9ccd0',-6.4,1.4,-10.2,.26,.26,.26)
  add('round','#c9ccd0',-6.4,1.54,-10.2,.24,.1,.24)
  add('pole','#c9ccd0',-6.24,1.45,-10.2,.035,.22,.035,0,0,-.9)
  add('ring','#2b2f33',-6.4,1.62,-10.2,.32,.32,.6)
  for(let i=0;i<4;i++){
    add('pole','#e8d9b8',-5.95+i*.12,1.22,-10.12,.06,.1,.06)
    add('pole','#9b5a2a',-5.95+i*.12,1.205,-10.12,.052,.07,.052)
  }
  // Marigold garlands hanging across each stall front.
  for(let i=0;i<stalls.length;i++){
    const [x,z]=stalls[i],side=Math.sign(z)
    for(let n=0;n<26;n++){
      const t=n/25,dx=(t-.5)*4.2
      add('round',n%3?'#ff9f1a':'#ffd23a',x+dx,2.18-Math.sin(t*Math.PI*3)**2*.22,z-side*.62,.09,.09,.09)
    }
  }
  // Black and yellow three-wheeler parked across the boundary.
  const x=-8.45,z=-9.55
  box('#142f2c',x,.61,z,2.56,.78,.9)
  box(gold,x,.96,z,2.55,.28,.94)
  box('#20252b',x-.11,1.88,z,2.47,.21,1.04)
  for(const dx of [-1.19,-.36,.51,1.02])box(dark,x+dx,1.45,z,.079,.95,.93)
  box('#3d615f',x+.99,1.43,z,.1,.74,.9,0,0,.27)
  box('#e8c149',x+.02,1.33,z-.34,2.15,.82,.1)
  for(const dx of [-.83,1.06]){
    add('pole',dark,x+dx,.36,z+.3,.65,.43,.65,Math.PI/2)
    add('pole','#afbbc0',x+dx,.36,z+.53,.29,.04,.29,Math.PI/2)
  }
  add('round','#fff7ae',x+1.26,.72,z+.32,.25,.25,.25)
  return build()
}
// Hand-painted posters pasted on the side houses.
const posterArt=[
  ['GULLY PREMIER LEAGUE','Sunday 4 PM · Mohalla ground','#ffd23a','#c0261f'],
  ['पिट्ठू CHAMPIONSHIP','Mohalla Cup 2026','#1f5f8b','#ffe7a0'],
  ['DIWALI MELA','Jhoole · Chaat · Music','#ff7a1a','#fff6d8'],
  ['CHAI ₹10','Sharma Tea Stall','#2f7d4f','#fff1c2'],
]
function poster(i){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=360
  const c=canvas.getContext('2d'),[title,sub,bg,ink]=posterArt[i]
  c.fillStyle=bg;c.fillRect(0,0,256,360)
  c.fillStyle=ink;c.textAlign='center'
  c.font='900 40px sans-serif'
  const words=title.split(' ')
  words.forEach((w,k)=>c.fillText(w,128,70+k*46,236))
  c.beginPath();c.arc(128,215,48,0,7);c.fill()
  c.fillStyle=bg;c.beginPath();c.arc(128,215,30,0,7);c.fill()
  c.fillStyle=ink;c.font='700 21px sans-serif';c.fillText(sub,128,310,236)
  for(let j=0;j<2600;j++){c.fillStyle=j%2?'#ffffff22':'#3a221522';c.fillRect(Math.random()*256,Math.random()*360,Math.random()*4,2)}
  c.fillStyle='#00000018';c.fillRect(0,0,256,10);c.fillRect(0,0,8,360)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
const posterSpots=[[14.32,1.6,-4.9],[14.32,1.75,5.1],[-14.32,1.65,0.1],[-14.32,1.6,-9.4]]
export default function Bazaar(){
  const props=useMemo(()=>scenery(),[])
  const textures=useMemo(()=>shopNames.map((_,i)=>sign(i)),[])
  const posters=useMemo(()=>posterArt.map((_,i)=>poster(i)),[])
  useEffect(()=>()=>[...textures,...posters].forEach(t=>t.dispose()),[textures,posters])
  return <>
    <mesh geometry={props} castShadow receiveShadow><meshLambertMaterial vertexColors/></mesh>
    {stalls.map(([x,z],i)=><mesh key={i} position={[x,2.73,z-Math.sign(z)*.18]} rotation-y={z>0?Math.PI:0}>
      <planeGeometry args={[4.42,1.1]}/><meshBasicMaterial map={textures[i]}/>
    </mesh>)}
    {posterSpots.map(([x,y,z],i)=><mesh key={'poster'+i} position={[x,y,z]} rotation-y={x>0?-Math.PI/2:Math.PI/2} rotation-z={(i%2?.03:-.025)}>
      <planeGeometry args={[.95,1.34]}/><meshLambertMaterial map={posters[i]}/>
    </mesh>)}
  </>
}
