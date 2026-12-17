import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'

// Sky dome with drifting fbm clouds and a sun glow. Colours and the sun
// direction come from the arena theme, matching the shadow-casting light.
const vertex = 'varying vec3 v; void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'
const fragment = `
varying vec3 v; uniform float time; uniform vec3 sunPos,low,high,glow,cloudTint; uniform float cover;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
void main(){
  vec3 d=normalize(v-cameraPosition);
  vec3 sunDir=normalize(sunPos);
  float sun=max(dot(d,sunDir),0.);
  float h=d.y;
  vec3 sky=mix(low,high,smoothstep(-.04,.55,h));
  sky=mix(sky,high*1.15+.08,smoothstep(.55,1.,h)*.4);
  sky+=glow*(pow(sun,7.)*.42);
  if(h>0.){
    vec2 uv=d.xz/(h+.14)*1.25+vec2(time*.011,time*.004);
    float c=fbm(uv);
    float amount=smoothstep(cover,cover+.28,c)*smoothstep(.0,.16,h);
    float shade=fbm(uv*2.1+vec2(3.1,7.7));
    vec3 cloud=mix(cloudTint,vec3(1.,.98,.94),shade)+glow*pow(sun,5.)*.45;
    sky=mix(sky,cloud,amount*.92);
  }
  sky+=vec3(1.,.82,.55)*pow(sun,700.)*3.2;
  gl_FragColor=vec4(sky,1.);
  #include <colorspace_fragment>
}`
export default function Sky({ theme }) {
  const uniforms = useMemo(() => {
    const v = (a) => ({ value: new T.Vector3(...a) })
    return {
      time: { value: 0 },
      sunPos: v(theme.sun.position),
      low: v(theme.sky.low),
      high: v(theme.sky.high),
      glow: v(theme.sky.glow),
      cloudTint: v(theme.sky.cloud),
      cover: { value: theme.sky.cover },
    }
  }, [theme])
  useFrame(({ clock }) => {
    uniforms.time.value = clock.elapsedTime
  })
  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[80, 48, 24]} />
      <shaderMaterial
        side={T.BackSide}
        depthWrite={false}
        fog={false}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
      />
    </mesh>
  )
}
