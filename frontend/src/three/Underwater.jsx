import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, MeshBasicMaterial, PlaneGeometry, PointsMaterial, ShaderMaterial, Vector3 } from "three";
import { runtime, useTier } from "@/lib/store";
import { haloTexture } from "./Bottles";

const NOISE = `
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<4;i++){ v+=a*n2(p); p*=2.07; a*=.5; } return v; }
float caustic(vec2 p, float t){ float a = n2(p + vec2(t*0.3, t*0.2)); float b = n2(p*1.7 - vec2(t*0.25, -t*0.15));
  return pow(1.0 - abs(a - b), 6.0); }`;

export function UnderDome() {
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { uUnder: { value: new Color() }, uDeep: { value: new Color() }, uLight: { value: new Color() }, uSky: { value: new Color() }, uSun: { value: new Vector3() }, uTime: { value: 0 }, uRays: { value: 1 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 uUnder, uDeep, uLight, uSky, uSun; uniform float uTime, uRays; varying vec3 vDir; ${NOISE}
      void main(){ vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uDeep, uUnder, smoothstep(-0.6, 0.35, h));
        float win = smoothstep(0.55, 0.8, h);
        vec2 uv = d.xz/(h+0.3)*3.0;
        col = mix(col, mix(uUnder*1.6, uSky, 0.35) + uLight*caustic(uv, uTime)*0.25*uRays, win*0.8);
        float sd = max(dot(d, normalize(vec3(uSun.x, max(uSun.y,0.3), uSun.z))), 0.);
        col += uLight * pow(sd, 10.) * 0.35 * uRays;
        gl_FragColor = vec4(col, 1.); }`,
  }), []);
  useFrame((_, dt) => {
    const L = runtime.live; if (!L) return;
    const u = mat.uniforms;
    u.uUnder.value.copy(L.under); u.uDeep.value.copy(L.underDeep); u.uLight.value.copy(L.light); u.uSky.value.copy(L.skyHorizon);
    u.uSun.value.copy(L.lightDir); u.uRays.value = L.rays; u.uTime.value += dt;
  });
  return <mesh material={mat} frustumCulled={false} renderOrder={-1}><sphereGeometry args={[900, 32, 16]} /></mesh>;
}

export function SurfaceUnderside() {
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, fog: false,
    uniforms: { uUnder: { value: new Color() }, uLight: { value: new Color() }, uSky: { value: new Color() }, uTime: { value: 0 }, uRays: { value: 1 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uUnder, uLight, uSky; uniform float uTime, uRays; varying vec3 vW; ${NOISE}
      void main(){ float dist = length(vW - cameraPosition);
        float c = caustic(vW.xz*0.35, uTime*1.4);
        float rip = fbm(vW.xz*0.6 + uTime*0.15);
        vec3 col = mix(uUnder*1.45, uSky*0.9, 0.3) + uLight*(c*0.55 + rip*0.12)*uRays;
        float fade = exp(-dist*0.045);
        gl_FragColor = vec4(mix(uUnder, col, fade), 0.62*fade + 0.25); }`,
  }), []);
  useFrame((_, dt) => {
    const L = runtime.live; if (!L) return;
    const u = mat.uniforms;
    u.uUnder.value.copy(L.under); u.uLight.value.copy(L.light); u.uSky.value.copy(L.skyTop).lerp(L.skyHorizon, 0.5);
    u.uRays.value = L.rays; u.uTime.value += dt;
  });
  return <mesh material={mat} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} renderOrder={1}><planeGeometry args={[400, 400, 1, 1]} /></mesh>;
}

const rayMat = () => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false,
  uniforms: { uColor: { value: new Color() }, uI: { value: 0 }, uTime: { value: 0 }, uSeed: { value: Math.random() * 10 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 uColor; uniform float uI, uTime, uSeed; varying vec2 vUv;
    void main(){ float edge = smoothstep(0., 0.5, vUv.x) * smoothstep(1., 0.5, vUv.x);
      float v = pow(vUv.y, 1.6); float flick = 0.65 + 0.35*sin(uTime*0.7 + uSeed*3.) * sin(uTime*0.43 + uSeed);
      gl_FragColor = vec4(uColor * edge*edge * v * flick * uI, 1.); }`,
});

export function GodRays() {
  const tier = useTier();
  const n = tier === "high" ? 14 : 7;
  const rays = useMemo(() => Array.from({ length: n }, () => ({
    x: (Math.random() - 0.5) * 22, z: 4 - Math.random() * 30, w: 0.8 + Math.random() * 2.4, tilt: (Math.random() - 0.5) * 0.25, m: rayMat(),
  })), [n]);
  const refs = useRef([]);
  useFrame(({ clock, camera }) => {
    const L = runtime.live; if (!L) return;
    const cam = runtime.underCam || camera;
    rays.forEach((r, i) => {
      const mesh = refs.current[i]; if (!mesh) return;
      r.m.uniforms.uColor.value.copy(L.light).lerp(L.under, 0.35);
      r.m.uniforms.uI.value = 0.22 * L.rays;
      r.m.uniforms.uTime.value = clock.elapsedTime;
      mesh.rotation.set(0, Math.atan2(cam.position.x - r.x, cam.position.z - r.z), r.tilt + Math.sin(clock.elapsedTime * 0.2 + i) * 0.04);
    });
  });
  const geo = useMemo(() => { const g = new PlaneGeometry(1, 14); g.translate(0, -7, 0); return g; }, []);
  return rays.map((r, i) => (
    <mesh key={i} ref={(el) => (refs.current[i] = el)} geometry={geo} material={r.m} position={[r.x, 0, r.z]} scale={[r.w, 1, 1]} frustumCulled={false} />
  ));
}

export function Bubbles() {
  const tier = useTier();
  const n = tier === "high" ? 320 : 120;
  const { geo, speed } = useMemo(() => {
    const g = new BufferGeometry(), a = new Float32Array(n * 3), sp = new Float32Array(n);
    for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * 18; a[i * 3 + 1] = -Math.random() * 9; a[i * 3 + 2] = 5 - Math.random() * 26; sp[i] = 0.25 + Math.random() * 0.6; }
    g.setAttribute("position", new BufferAttribute(a, 3));
    return { geo: g, speed: sp };
  }, [n]);
  const mat = useMemo(() => new PointsMaterial({ map: haloTexture, color: "#dff6ff", size: 0.07, transparent: true, opacity: 0.7, depthWrite: false, blending: AdditiveBlending }), []);
  useFrame(({ clock }, dt) => {
    const a = geo.attributes.position.array, t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      a[i * 3 + 1] += speed[i] * dt;
      a[i * 3] += Math.sin(t * 2 + i) * 0.002;
      if (a[i * 3 + 1] > -0.05) a[i * 3 + 1] = -9;
    }
    geo.attributes.position.needsUpdate = true;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

export function Plankton() {
  const tier = useTier();
  const n = tier === "high" ? 700 : 260;
  const geo = useMemo(() => {
    const g = new BufferGeometry(), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * 30; a[i * 3 + 1] = -Math.random() * 10; a[i * 3 + 2] = 6 - Math.random() * 36; }
    g.setAttribute("position", new BufferAttribute(a, 3));
    return g;
  }, [n]);
  const mat = useMemo(() => new PointsMaterial({ map: haloTexture, color: "#bfe9f0", size: 0.05, transparent: true, opacity: 0.35, depthWrite: false, blending: AdditiveBlending }), []);
  const ref = useRef();
  useFrame(({ clock }) => {
    const L = runtime.live; if (!L || !ref.current) return;
    ref.current.position.y = Math.sin(clock.elapsedTime * 0.2) * 0.2;
    ref.current.position.x = Math.sin(clock.elapsedTime * 0.05) * 0.6;
    mat.color.set(L.glow > 0.3 ? "#5fe0ff" : "#bfe9f0");
    mat.opacity = 0.3 + L.glow * 0.4;
    mat.size = 0.05 + L.glow * 0.04;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

export function Islands() {
  const items = useMemo(() => {
    const mk = (seed) => {
      const g = new ConeGeometry(1, 1, 28, 6, true);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i);
        const k = 1 + Math.sin(p.getX(i) * 5 + seed) * 0.18 + Math.sin(p.getZ(i) * 9 + seed * 2) * 0.1;
        p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
        p.setY(i, y + Math.sin(p.getX(i) * 7 + seed) * 0.05);
      }
      g.computeVertexNormals();
      return g;
    };
    return [[-420, -640, 260, 70, 1], [-250, -720, 160, 42, 2], [380, -600, 300, 85, 3], [560, -700, 180, 50, 4], [140, -820, 120, 28, 5]]
      .map(([x, z, w, h, s]) => ({ x, z, w, h, geo: mk(s) }));
  }, []);
  const mat = useMemo(() => new MeshBasicMaterial({ color: "#000", fog: true }), []);
  useFrame(() => {
    const L = runtime.live; if (!L) return;
    mat.color.copy(L.underDeep).lerp(L.fog, 0.25).multiplyScalar(0.8);
  });
  return items.map((it, i) => <mesh key={i} geometry={it.geo} material={mat} position={[it.x, it.h / 2 - 4, it.z]} scale={[it.w, it.h, it.w * 0.5]} />);
}
