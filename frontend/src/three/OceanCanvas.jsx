import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping, Mesh, PMREMGenerator, Scene, SphereGeometry, Vector3 } from "three";
import { runtime, useStore, useTier } from "@/lib/store";
import { lerpLive, paramsAt, sunDirFor } from "@/lib/environment";
import SkyDome, { makeSkyMaterial } from "./SkyDome";
import OceanWater from "./OceanWater";
import Bottles from "./Bottles";
import HeroBottle from "./HeroBottle";
import ReleaseBottle from "./ReleaseBottle";
import CameraRig from "./CameraRig";

function EnvDriver() {
  const hour = useStore((s) => s.hour);
  const reduced = useStore((s) => s.prefs.reducedMotion);
  const { scene, gl } = useThree();
  const target = useRef(paramsAt(hour));
  if (!runtime.live) { runtime.live = { ...paramsAt(hour), sunDir: new Vector3() }; runtime.waveTime = 0; }
  const env = useMemo(() => {
    const s = new Scene(), m = makeSkyMaterial();
    s.add(new Mesh(new SphereGeometry(100, 32, 16), m));
    return { scene: s, mat: m, pm: new PMREMGenerator(gl), last: -1, rt: null };
  }, [gl]);

  useEffect(() => { target.current = paramsAt(hour); }, [hour]);
  useEffect(() => () => { env.pm.dispose(); env.rt?.dispose(); }, [env]);

  useFrame((_, dt) => {
    const L = runtime.live, d = Math.min(dt, 0.1);
    runtime.waveTime += d * (reduced ? 0.5 : 1);
    lerpLive(L, target.current, 1 - Math.exp(-d * 1.6));
    sunDirFor(L.dusk, L.sunDir);
    if (Math.abs(L.dusk - env.last) > 0.04 || (env.last !== L.dusk && Math.abs(L.dusk - target.current.dusk) < 0.002 && Math.abs(env.last - L.dusk) > 0.001)) {
      env.mat.uniforms.uSun.value.copy(L.sunDir); env.mat.uniforms.uDusk.value = L.dusk;
      const rt = env.pm.fromScene(env.scene, 0.02);
      env.rt?.dispose(); env.rt = rt; env.last = L.dusk;
      scene.environment = rt.texture;
    }
    gl.toneMappingExposure = 1 - L.dusk * 0.25;
  });
  return null;
}

function Lights() {
  const dl = useRef(), hl = useRef();
  useFrame(() => {
    const L = runtime.live; if (!L || !dl.current) return;
    dl.current.position.copy(L.sunDir).multiplyScalar(100);
    dl.current.color.setRGB(1, 0.96 - L.dusk * 0.3, 0.9 - L.dusk * 0.5);
    dl.current.intensity = 2.2 - L.dusk * 1.4;
    hl.current.color.setRGB(0.62 - L.dusk * 0.2, 0.74 - L.dusk * 0.35, 0.92 - L.dusk * 0.35);
    hl.current.groundColor.setRGB(0.03, 0.12, 0.22);
    hl.current.intensity = 1.1 - L.dusk * 0.55;
  });
  return (<><directionalLight ref={dl} /><hemisphereLight ref={hl} /></>);
}

function Scene3D() {
  return (
    <>
      <EnvDriver />
      <Lights />
      <SkyDome />
      <OceanWater />
      <Bottles />
      <HeroBottle />
      <ReleaseBottle />
      <CameraRig />
    </>
  );
}

const maxDpr = () => Math.min(window.devicePixelRatio || 1, 2);

export const FilmLook = () => (<><div className="ocean-vignette" aria-hidden /><div className="ocean-grain" aria-hidden /></>);

export default function OceanCanvas() {
  const tier = useTier();
  const mode = useStore((s) => s.oceanMode);
  const top = tier === "high" ? maxDpr() : Math.min(maxDpr(), 1.5);
  const [dpr, setDpr] = useState(top);
  useEffect(() => setDpr(top), [top]);

  return (
    <div className={`ocean-canvas ${mode === "explore" || mode === "hero" ? "is-interactive" : ""}`} data-testid="ocean-canvas">
      <Canvas
        dpr={[0.75, dpr]}
        gl={{ antialias: tier === "high", powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.05, far: 20000, position: [0, 1.5, 0] }}
        onCreated={({ gl }) => { gl.toneMapping = ACESFilmicToneMapping; }}
      >
        <PerformanceMonitor
          onDecline={() => { setDpr(1); if (useStore.getState().prefs.quality === "auto") useStore.getState().setAutoTier("low"); }}
          onIncline={() => setDpr((d) => Math.min(d + 0.25, top))}
        />
        <Suspense fallback={null}><Scene3D /></Suspense>
      </Canvas>
      <FilmLook />
    </div>
  );
}
