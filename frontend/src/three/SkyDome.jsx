import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, Color, ShaderMaterial, Vector3 } from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { runtime } from "@/lib/store";
import { dirFrom } from "@/lib/environment";

const nightFrag = `
uniform vec3 uMoonDir, uTop, uHorizon; uniform float uNight, uMoon, uStars, uTime;
varying vec3 vDir;
float hash(vec3 p){ p = fract(p*0.3183099 + .1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.45, h));
  col = mix(col, uHorizon * 1.25, exp(-max(h, 0.0) * 28.0) * 0.6);
  vec3 cell = floor(d * 380.0);
  float s = hash(cell);
  float star = step(0.9972, s) * smoothstep(0.03, 0.2, h);
  float tw = 0.65 + 0.35 * sin(uTime * (0.6 + s * 2.0) + s * 40.0);
  col += vec3(0.85, 0.9, 1.0) * star * tw * (s - 0.9972) * 330.0 * uStars;
  float md = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.95, 0.96, 1.0) * smoothstep(0.99955, 0.9998, md) * 1.6 * uMoon;
  col += vec3(0.6, 0.7, 0.9) * (pow(md, 900.0) * 0.35 + pow(md, 60.0) * 0.08) * uMoon;
  float a = uNight * (h < 0.0 ? 1.0 : 1.0);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export default function SkyDome() {
  const sky = useMemo(() => { const s = new Sky(); s.scale.setScalar(9000); s.material.depthWrite = false; return s; }, []);
  const night = useMemo(() => new ShaderMaterial({
    side: BackSide, transparent: true, depthWrite: false, fog: false,
    uniforms: { uMoonDir: { value: new Vector3() }, uTop: { value: new Color("#040d1c") }, uHorizon: { value: new Color("#123050") },
      uNight: { value: 0 }, uMoon: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }",
    fragmentShader: nightFrag,
  }), []);
  const sun = useMemo(() => new Vector3(), []);

  useFrame(({ camera }, dt) => {
    const L = runtime.live; if (!L) return;
    const u = sky.material.uniforms;
    u.turbidity.value = L.turbidity; u.rayleigh.value = L.rayleigh;
    u.mieCoefficient.value = L.mie; u.mieDirectionalG.value = 0.82;
    u.sunPosition.value.copy(dirFrom(L.sunElev, L.lightAz, sun));
    sky.position.copy(camera.position);
    const n = night.uniforms;
    n.uMoonDir.value.copy(L.lightDir); n.uNight.value = L.night; n.uMoon.value = L.moon; n.uStars.value = L.stars; n.uTime.value += dt;
  });

  return (
    <>
      <primitive object={sky} renderOrder={-2} />
      <mesh material={night} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[8500, 48, 24]} /></mesh>
    </>
  );
}
