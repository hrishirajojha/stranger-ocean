import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, events as pointerEvents, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, Color, Fog, HalfFloatType, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointsMaterial, Scene, ShaderMaterial, Vector3, WebGLRenderTarget } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { runtime, useStore, useTier } from "@/lib/store";
import { dirFrom, lerpLive, paramsAt } from "@/lib/environment";
import SkyDome from "./SkyDome";
import OceanWater from "./OceanWater";
import Bottles from "./Bottles";
import HeroBottle from "./HeroBottle";
import ReleaseBottle from "./ReleaseBottle";
import CameraRig from "./CameraRig";
import LandingBottle from "./LandingBottle";
import { Bubbles, GodRays, Plankton, SurfaceUnderside, UnderDome } from "./Underwater";

if (!runtime.underCam) runtime.underCam = new PerspectiveCamera(50, 1, 0.05, 2000);
if (runtime.waterline === undefined) runtime.waterline = 0.55;

function EnvDriver() {
  const hour = useStore((s) => s.hour);
  const { scene, gl } = useThree();
  const target = useRef(paramsAt(hour));
  const dir = useMemo(() => new Vector3(), []);
  if (!runtime.live) { runtime.live = paramsAt(hour); runtime.live.lightDir = new Vector3(); }

  useEffect(() => { target.current = paramsAt(hour); }, [hour]);
  useEffect(() => {
    const pm = new PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    return () => pm.dispose();
  }, [scene, gl]);

  useFrame((_, dt) => {
    const L = runtime.live;
    lerpLive(L, target.current, 1 - Math.exp(-Math.min(dt, 0.1) * 0.7));
    L.lightDir.copy(dirFrom(L.lightElev, L.lightAz, dir));
    scene.environmentIntensity = 0.15 + L.ambient * 0.5;
    gl.toneMappingExposure = L.exposure;
  });
  return null;
}

function Lights() {
  const dl = useRef(), hl = useRef();
  useFrame(() => {
    const L = runtime.live; if (!L || !dl.current) return;
    dl.current.position.copy(L.lightDir).multiplyScalar(100);
    dl.current.color.copy(L.light); dl.current.intensity = L.lightIntensity;
    hl.current.color.copy(L.skyTop).lerp(L.skyHorizon, 0.5); hl.current.groundColor.copy(L.under);
    hl.current.intensity = L.ambient * 1.7;
  });
  return (<><directionalLight ref={dl} /><hemisphereLight ref={hl} /></>);
}

function Glow() {
  const tier = useTier();
  const n = tier === "high" ? 520 : 160;
  const geo = useMemo(() => {
    const g = new BufferGeometry(), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = (Math.random() - 0.5) * 70; a[i * 3 + 1] = 0.04; a[i * 3 + 2] = -2 - Math.random() * 80; }
    g.setAttribute("position", new BufferAttribute(a, 3));
    return g;
  }, [n]);
  const mat = useMemo(() => new PointsMaterial({ color: "#5fe0ff", size: 0.09, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }), []);
  useFrame(({ clock }) => { const L = runtime.live; if (L) mat.opacity = L.glow * (0.45 + 0.3 * Math.sin(clock.elapsedTime * 0.8)); });
  return <points geometry={geo} material={mat} />;
}

const compFrag = `
uniform sampler2D tUnder; uniform float uLine, uTime; uniform vec3 uEdge;
varying vec2 vUv;
void main(){
  float x = vUv.x;
  float line = uLine + 0.011*sin(x*8.0 + uTime*1.2) + 0.005*sin(x*21.0 - uTime*2.0) + 0.0025*sin(x*55.0 + uTime*3.4);
  float d = line - vUv.y;
  if (d < -0.012) discard;
  vec2 uv = vUv + vec2(0.0025*sin(vUv.y*38.0 + uTime*1.8), 0.0018*sin(vUv.x*27.0 + uTime*1.5));
  vec3 under = texture2D(tUnder, uv).rgb;
  under += uEdge * smoothstep(0.06, 0.0, d) * 0.18;
  float below = smoothstep(-0.0015, 0.0015, d);
  float edge = exp(-pow(d / 0.0035, 2.0));
  vec3 col = mix(under, uEdge * 1.4, edge * 0.55);
  gl_FragColor = vec4(col, max(below, edge * 0.85));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function Renderer({ above, under }) {
  const { gl, scene, camera, size } = useThree();
  const tier = useTier();
  const rt = useMemo(() => new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: tier === "high" ? 4 : 0 }), [tier]);
  const ortho = useMemo(() => new OrthographicCamera(-1, 1, 1, -1, 0, 1), []);
  const comp = useMemo(() => {
    const m = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      uniforms: { tUnder: { value: null }, uLine: { value: 0.45 }, uTime: { value: 0 }, uEdge: { value: new Color() } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
      fragmentShader: compFrag,
    });
    const s = new Scene(); const mesh = new Mesh(new PlaneGeometry(2, 2), m); mesh.frustumCulled = false; s.add(mesh);
    return { s, m };
  }, []);
  const fogs = useMemo(() => ({ above: new Fog("#000", 160, 2600), under: new Fog("#000", 1.5, 34) }), []);

  useEffect(() => {
    const k = (tier === "high" ? 0.8 : 0.55) * gl.getPixelRatio();
    rt.setSize(Math.max(4, Math.floor(size.width * k)), Math.max(4, Math.floor(size.height * k)));
    return () => rt.dispose();
  }, [size, tier, gl, rt]);

  useFrame((state) => {
    const L = runtime.live; if (!L) return;
    gl.autoClear = false;
    gl.setRenderTarget(null); gl.clear();
    above.current.visible = true; under.current.visible = false;
    fogs.above.color.copy(L.fog); scene.fog = fogs.above;
    gl.render(scene, camera);
    above.current.visible = false; under.current.visible = true;
    fogs.under.color.copy(L.under).lerp(L.underDeep, 0.45); scene.fog = fogs.under;
    gl.setRenderTarget(rt); gl.clear(); gl.render(scene, runtime.underCam);
    gl.setRenderTarget(null);
    const u = comp.m.uniforms;
    u.tUnder.value = rt.texture; u.uLine.value = 1 - runtime.waterline; u.uTime.value = state.clock.elapsedTime;
    u.uEdge.value.copy(L.skyHorizon).lerp(new Color("#ffffff"), 0.5).multiplyScalar(0.6 + L.ambient * 0.5);
    gl.render(comp.s, ortho);
    above.current.visible = true;
  }, 1);
  return null;
}

function Scene3D() {
  const above = useRef(), under = useRef();
  return (
    <>
      <EnvDriver />
      <Lights />
      <group ref={above}><SkyDome /><OceanWater /><Glow /></group>
      <group ref={under} visible={false}><UnderDome /><SurfaceUnderside /><GodRays /><Bubbles /><Plankton /></group>
      <Bottles />
      <LandingBottle />
      <HeroBottle />
      <ReleaseBottle />
      <CameraRig />
      <Renderer above={above} under={under} />
    </>
  );
}

const splitEvents = (store) => ({
  ...pointerEvents(store),
  compute(event, state) {
    state.pointer.set((event.offsetX / state.size.width) * 2 - 1, -(event.offsetY / state.size.height) * 2 + 1);
    const cam = event.offsetY / state.size.height > runtime.waterline ? runtime.underCam : state.camera;
    state.raycaster.setFromCamera(state.pointer, cam);
  },
});

export default function OceanCanvas() {
  const tier = useTier();
  const mode = useStore((s) => s.oceanMode);
  const [dpr, setDpr] = useState(tier === "high" ? 1.5 : 1);
  useEffect(() => setDpr(tier === "high" ? 1.5 : 1), [tier]);

  return (
    <div className={`ocean-canvas ${mode === "explore" ? "is-interactive" : ""}`} data-testid="ocean-canvas">
      <Canvas
        dpr={[0.75, dpr]} events={splitEvents}
        gl={{ antialias: tier === "high", powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.05, far: 12000, position: [0, 0.5, 6] }}
        onCreated={({ gl }) => { gl.toneMapping = ACESFilmicToneMapping; }}
      >
        <PerformanceMonitor
          onDecline={() => { setDpr(1); if (useStore.getState().prefs.quality === "auto") useStore.getState().setAutoTier("low"); }}
          onIncline={() => setDpr((d) => Math.min(d + 0.25, tier === "high" ? 1.75 : 1.25))}
        />
        <Suspense fallback={null}><Scene3D /></Suspense>
      </Canvas>
    </div>
  );
}
