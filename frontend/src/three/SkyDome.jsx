import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, ShaderMaterial, Color, Vector3 } from "three";
import { runtime } from "@/lib/store";
import { MOON_DIR } from "@/lib/environment";

const vert = `
varying vec3 vDir;
void main(){
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const frag = `
uniform vec3 uTop, uHorizon, uLight, uFog, uCloud, uSunDir, uMoonDir, uIsland;
uniform float uSun, uMoon, uStars, uClouds, uTime;
varying vec3 vDir;
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n2(p); p*=2.03; a*=.5; } return v; }
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uTop, pow(clamp(h,0.,1.), 0.42));
  col = mix(col, uFog, smoothstep(0.04, -0.06, h));
  float sd = max(dot(d, uSunDir), 0.);
  col += uLight * (pow(sd, 6.)*0.28 + pow(sd, 60.)*0.35 + pow(sd, 700.)*0.6) * uSun;
  col += mix(uLight, vec3(1.0, 0.9, 0.76), 0.6) * smoothstep(0.99855, 0.99945, sd) * 1.5 * uSun;
  float md = max(dot(d, uMoonDir), 0.);
  float disc = smoothstep(0.99962, 0.99982, md);
  float crater = fbm(d.xy*900.)*0.16;
  col += vec3(0.94,0.96,1.0) * disc * (1.2 - crater) * uMoon;
  col += vec3(0.7,0.78,0.95) * (pow(md, 60.)*0.12 + pow(md, 900.)*0.32 + pow(md, 5000.)*0.35) * uMoon;
  vec3 sp = d * 380.;
  vec3 cell = floor(sp);
  float r = hash(cell);
  float star = step(0.9965, r) * smoothstep(0.32, 0.0, length(fract(sp)-0.5)) * smoothstep(0.02, 0.25, h);
  float tw = 0.55 + 0.45*sin(uTime*(1.5+r*3.) + r*80.);
  col += vec3(0.9,0.94,1.0) * star * tw * uStars * (0.6 + r*0.8);
  vec2 uv = d.xz / (h + 0.12) * 0.55 + vec2(uTime*0.006, uTime*0.002);
  float c = fbm(uv*1.4);
  c = smoothstep(0.48, 0.86, c) * smoothstep(0.0, 0.18, h) * uClouds;
  vec3 cc = uCloud + uLight * pow(sd, 4.) * 0.35 * uSun;
  col = mix(col, cc, c*0.85);
  float az = atan(d.x, d.z);
  float ridge = (fbm(vec2(az*2.6, 1.7))*1.1 - 0.38) * 0.11;
  ridge *= smoothstep(-0.15, -0.55, cos(az)) * smoothstep(0.08, 0.3, abs(sin(az)));
  if (h > -0.02 && h < ridge) col = mix(uIsland, uFog, 0.25 + 0.45 * clamp(h / max(ridge, 0.001), 0., 1.));
  gl_FragColor = vec4(col, 1.0);
}`;

export default function SkyDome() {
  const mat = useMemo(() => new ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new Color() }, uHorizon: { value: new Color() }, uLight: { value: new Color() },
      uFog: { value: new Color() }, uCloud: { value: new Color() }, uIsland: { value: new Color() }, uSunDir: { value: new Vector3(0, 1, 0) },
      uMoonDir: { value: MOON_DIR.clone() }, uSun: { value: 1 }, uMoon: { value: 0 }, uStars: { value: 0 },
      uClouds: { value: 0.5 }, uTime: { value: 0 },
    },
  }), []);

  useFrame((_, dt) => {
    const L = runtime.live; if (!L) return;
    const u = mat.uniforms;
    u.uTop.value.copy(L.skyTop); u.uHorizon.value.copy(L.skyHorizon); u.uLight.value.copy(L.light);
    u.uFog.value.copy(L.fog); u.uCloud.value.copy(L.cloud); u.uSunDir.value.copy(L.lightDir);
    u.uIsland.value.copy(L.underDeep).lerp(L.skyTop, 0.35).multiplyScalar(0.75);
    u.uSun.value = L.sun; u.uMoon.value = L.moon; u.uStars.value = L.stars; u.uClouds.value = L.clouds;
    u.uTime.value += dt;
  });

  return (
    <mesh material={mat} frustumCulled={false} renderOrder={-1}>
      <sphereGeometry args={[4000, 48, 24]} />
    </mesh>
  );
}
