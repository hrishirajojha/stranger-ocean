import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { ACESFilmicToneMapping, Fog, PMREMGenerator, Vector3 } from "three";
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
    const pm = new PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.fog = new Fog("#0b1a2e", 220, 4200);
    return () => pm.dispose();
  }, [scene, gl]);

  useFrame((_, dt) => {
    const L = runtime.live;
    lerpLive(L, target.current, 1 - Math.exp(-Math.min(dt, 0.1) * 0.7));
    L.lightDir.copy(dirFrom(L.lightElev, L.lightAz, dir));
    scene.environmentIntensity = 0.12 + L.ambient * 0.45;
    scene.fog?.color.copy(L.fog);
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

export default function OceanCanvas() {
  const tier = useTier();
  const mode = useStore((s) => s.oceanMode);
  const top = tier === "high" ? maxDpr() : Math.min(maxDpr(), 1.25);
  const [dpr, setDpr] = useState(top);
  useEffect(() => setDpr(top), [top]);

  return (
    <div className={`ocean-canvas ${mode === "explore" ? "is-interactive" : ""}`} data-testid="ocean-canvas">
      <Canvas
        dpr={[0.75, dpr]}
        gl={{ antialias: tier === "high", powerPreference: "high-performance" }}
        camera={{ fov: 50, near: 0.05, far: 20000, position: [0, 2.4, 8] }}
        onCreated={({ gl }) => { gl.toneMapping = ACESFilmicToneMapping; }}
      >
        <PerformanceMonitor
          onDecline={() => { setDpr(1); if (useStore.getState().prefs.quality === "auto") useStore.getState().setAutoTier("low"); }}
          onIncline={() => setDpr((d) => Math.min(d + 0.25, top))}
        />
        <Suspense fallback={null}><Scene3D /></Suspense>
      </Canvas>
    </div>
  );
}
