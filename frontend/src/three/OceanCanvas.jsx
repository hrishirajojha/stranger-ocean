import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping, AdditiveBlending, BufferAttribute, BufferGeometry, Fog, PMREMGenerator, PointsMaterial, Vector3 } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { runtime, useStore, useTier } from "@/lib/store";
import { dirFrom, lerpLive, paramsAt } from "@/lib/environment";
import SkyDome from "./SkyDome";
import OceanWater from "./OceanWater";
import Bottles from "./Bottles";
import HeroBottle from "./HeroBottle";
import ReleaseBottle from "./ReleaseBottle";
import CameraRig from "./CameraRig";

function EnvDriver() {
  const hour = useStore((s) => s.hour);
  const { scene, gl } = useThree();
  const target = useRef(paramsAt(hour));
  const dir = useMemo(() => new Vector3(), []);
  if (!runtime.live) { runtime.live = paramsAt(hour); runtime.live.lightDir = new Vector3(); }

  useEffect(() => { target.current = paramsAt(hour); }, [hour]);
  useEffect(() => {
    scene.fog = new Fog(runtime.live.fog.clone(), 40, 900);
    const pm = new PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    return () => pm.dispose();
  }, [scene, gl]);

  useFrame((_, dt) => {
    const L = runtime.live;
    lerpLive(L, target.current, 1 - Math.exp(-Math.min(dt, 0.1) * 0.7));
    L.lightDir.copy(dirFrom(L.lightElev, L.lightAz, dir));
    scene.fog?.color.copy(L.fog);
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
    hl.current.color.copy(L.skyTop).lerp(L.skyHorizon, 0.5); hl.current.groundColor.copy(L.water);
    hl.current.intensity = L.ambient * 1.6;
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
  useFrame(({ clock }) => {
    const L = runtime.live; if (!L) return;
    mat.opacity = L.glow * (0.45 + 0.3 * Math.sin(clock.elapsedTime * 0.8));
  });
  return <points geometry={geo} material={mat} />;
}

function Scene() {
  return (
    <>
      <EnvDriver />
      <Lights />
      <SkyDome />
      <OceanWater />
      <Bottles />
      <Glow />
      <HeroBottle />
      <ReleaseBottle />
      <CameraRig />
    </>
  );
}

export default function OceanCanvas() {
  const tier = useTier();
  const mode = useStore((s) => s.oceanMode);
  const [dpr, setDpr] = useState(tier === "high" ? 1.5 : 1);
  useEffect(() => setDpr(tier === "high" ? 1.5 : 1), [tier]);

  return (
    <div className={`ocean-canvas ${mode === "explore" ? "is-interactive" : ""}`} data-testid="ocean-canvas">
      <Canvas
        dpr={[0.75, dpr]}
        gl={{ antialias: tier === "high", powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.1, far: 12000, position: [0, 2.5, 9] }}
        onCreated={({ gl }) => { gl.toneMapping = ACESFilmicToneMapping; }}
      >
        <PerformanceMonitor
          onDecline={() => { setDpr(1); if (useStore.getState().prefs.quality === "auto") useStore.getState().setAutoTier("low"); }}
          onIncline={() => setDpr((d) => Math.min(d + 0.25, tier === "high" ? 1.75 : 1.25))}
        />
        <Suspense fallback={null}><Scene /></Suspense>
      </Canvas>
    </div>
  );
}
