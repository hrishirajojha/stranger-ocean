import { useEffect, useMemo } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, DoubleSide, RepeatWrapping, ShaderMaterial, TextureLoader } from "three";
import { runtime, useStore, useTier } from "@/lib/store";
import { SKY_GLSL, skyUniforms } from "./skyShader";
import { GERSTNER_GLSL, waveUniforms } from "./waves";

function polarGrid(rings, segs) {
  const r0 = 0.25, r1 = 6000, q = Math.pow(r1 / r0, 1 / rings);
  const a0 = -Math.PI / 2 - 1.9, a1 = -Math.PI / 2 + 1.9;
  const pos = new Float32Array((rings + 1) * (segs + 1) * 3);
  let o = 0;
  for (let i = 0; i <= rings; i++) {
    const r = i === 0 ? 0 : r0 * Math.pow(q, i);
    for (let j = 0; j <= segs; j++) {
      const a = a0 + ((a1 - a0) * j) / segs;
      pos[o++] = Math.cos(a) * r; pos[o++] = 0; pos[o++] = Math.sin(a) * r;
    }
  }
  const idx = new Uint32Array(rings * segs * 6);
  o = 0;
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * (segs + 1) + j, b = a + segs + 1;
    idx.set([a, b, a + 1, a + 1, b, b + 1], o); o += 6;
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}

const vert = `${GERSTNER_GLSL}
uniform vec3 uCam; uniform float uTime;
varying vec3 vWorld; varying vec3 vN; varying float vCrest; varying float vH;
void main(){
  vec2 p = position.xz + uCam.xz;
  float dist = length(position.xz);
  vec3 disp, n; float crest;
  gerstner(p, uTime, dist, disp, n, crest);
  vec3 w = vec3(p.x + disp.x, disp.y, p.y + disp.z);
  vWorld = w; vN = n; vCrest = crest; vH = disp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const frag = `${SKY_GLSL}
uniform sampler2D tNormal; uniform vec3 uCam; uniform float uTime, uDetail;
varying vec3 vWorld; varying vec3 vN; varying float vCrest; varying float vH;
vec3 nmap(vec2 uv){ vec3 t = texture2D(tNormal, uv).rgb * 2.0 - 1.0; return vec3(t.x, 0.0, t.y); }
void main(){
  vec3 toCam = cameraPosition - vWorld; float dist = length(toCam); vec3 V = toCam / dist;
  vec2 p = vWorld.xz; float t = uTime;
  float fd = exp(-dist / 60.0);
  vec3 det = nmap(p * 0.045 + t * vec2(0.006, 0.011)) * (0.22 + 0.25 * fd)
           + nmap(p * 0.19 - t * vec2(0.017, 0.009)) * (0.28 * fd + 0.05)
           + nmap(p * 0.75 + t * vec2(-0.03, 0.05)) * 0.35 * exp(-dist / 18.0) * uDetail;
  vec3 N = normalize(vN + det * vec3(1.0, 0.0, 1.0));
  float ndv = max(dot(N, V), 0.0);
  float F = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, N); R.y = max(R.y, 0.004); R = normalize(R);
  vec3 refl = skyCol(R);
  vec3 deep = mix(vec3(0.01, 0.07, 0.19), vec3(0.016, 0.035, 0.085), uDusk);
  vec3 turq = mix(vec3(0.04, 0.32, 0.34), vec3(0.12, 0.13, 0.2), uDusk);
  vec2 sunFlat = normalize(uSun.xz + 1e-4);
  float back = 0.4 + 0.6 * max(dot(normalize(-V.xz + 1e-4), sunFlat), 0.0);
  float thin = smoothstep(0.05, 0.32, vH) * back;
  vec3 body = deep + turq * thin * 0.55 + turq * 0.08 * max(N.y - 0.9, 0.0) * 10.0 * (1.0 - uDusk);
  vec3 col = mix(body, refl, F);
  float sd = max(dot(R, uSun), 0.0);
  vec3 sunC = mix(vec3(1.0, 0.96, 0.88), vec3(1.0, 0.55, 0.28), uDusk);
  float glit = pow(sd, mix(1800.0, 700.0, uDusk)) * mix(60.0, 7.0, uDusk) + pow(sd, mix(220.0, 90.0, uDusk)) * mix(0.5, 0.45, uDusk);
  col += sunC * glit;
  vec2 fuv = p * 0.11 + t * 0.01;
  float patchy = texture2D(tNormal, p * 0.004 + vec2(t * 0.002, 0.0)).b;
  float foam = smoothstep(0.62, 0.9, vCrest) * smoothstep(0.62, 0.78, patchy) * smoothstep(0.55, 0.85, texture2D(tNormal, fuv).r);
  col = mix(col, vec3(0.86, 0.9, 0.92) * mix(1.0, 0.7, uDusk), foam * 0.75);
  vec3 hz = normalize(vec3(-V.x, 0.015, -V.z));
  float fog = 1.0 - exp(-dist / mix(1400.0, 1000.0, uDusk));
  col = mix(col, skyCol(hz), fog * 0.85);
  float alpha = clamp(0.68 + F * 2.5 + dist * 0.03, 0.0, 1.0);
  gl_FragColor = vec4(col, alpha);
}`;

export default function OceanWater() {
  const tier = useTier();
  const reduced = useStore((s) => s.prefs.reducedMotion);
  const normals = useLoader(TextureLoader, "/textures/waternormals.jpg");
  normals.wrapS = normals.wrapT = RepeatWrapping;
  const geo = useMemo(() => (tier === "high" ? polarGrid(260, 420) : polarGrid(150, 200)), [tier]);
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: true, side: DoubleSide,
    uniforms: { ...skyUniforms(), ...waveUniforms(), tNormal: { value: normals }, uCam: { value: [0, 0, 0] }, uTime: { value: 0 }, uDetail: { value: 1 } },
    vertexShader: vert, fragmentShader: frag,
  }), [normals]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => { mat.uniforms.uDetail.value = tier === "high" ? 1 : 0.6; }, [tier, mat]);

  useFrame(({ camera, clock }) => {
    const L = runtime.live; if (!L) return;
    const u = mat.uniforms;
    u.uTime.value = runtime.waveTime;
    u.uCam.value = [camera.position.x, 0, camera.position.z];
    u.uSun.value.copy(L.sunDir); u.uDusk.value = L.dusk;
  });
  void reduced;

  return <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />;
}
