import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { DoubleSide, MeshBasicMaterial, Vector3 } from "three";
import { runtime, useStore } from "@/lib/store";
import { sound } from "@/lib/sound";
import { buildBottle, corkMat, glassMat, paperMat, twineMat } from "./bottleGeometry";
import { wave, BOTTLE_SCALE } from "./Bottles";

export default function ReleaseBottle() {
  const tick = useStore((s) => s.releaseTick);
  if (!tick) return null;
  return <ReleaseInner key={tick} />;
}

function ReleaseInner() {
  const geo = useMemo(() => buildBottle(0, 30), []);
  const ringMats = useMemo(() => [0, 1].map(() => new MeshBasicMaterial({ color: "#f8f5ef", transparent: true, opacity: 0, side: DoubleSide, depthWrite: false })), []);
  const camera = useThree((s) => s.camera);
  const group = useRef(), rings = [useRef(), useRef()];
  const st = useRef(null);
  const fired = useRef(false);

  useFrame(({ clock }) => {
    if (!st.current) {
      const fwd = new Vector3(); camera.getWorldDirection(fwd);
      const flat = new Vector3(fwd.x, 0, fwd.z).normalize();
      const origin = camera.position.clone().addScaledVector(fwd, 2.2).add(new Vector3(0, -0.55, 0));
      const splash = camera.position.clone().addScaledVector(flat, 5); splash.y = 0;
      st.current = { t0: clock.elapsedTime, origin, splash, flat };
    }
    const { t0, origin, splash, flat } = st.current;
    const e = clock.elapsedTime - t0;
    const g = group.current;
    if (e < 1.3) {
      const p = e / 1.3;
      g.position.lerpVectors(origin, splash, p * p);
      g.position.y += Math.sin(p * Math.PI) * 1.3 * (1 - p * 0.4);
      g.rotation.set(0, 0, Math.PI / 2 * p + 0.3);
      g.scale.setScalar(0.5 + (BOTTLE_SCALE - 0.5) * p);
    } else {
      if (!fired.current) { fired.current = true; sound.play("splash"); }
      const d = e - 1.3;
      const dist = 8 * (1 - Math.exp(-d * 0.12));
      g.position.copy(splash).addScaledVector(flat, dist);
      g.position.y = wave(g.position.x, g.position.z, runtime.waveTime) - 0.02;
      g.scale.setScalar(BOTTLE_SCALE);
      g.rotation.set(Math.sin(clock.elapsedTime) * 0.06, Math.atan2(flat.x, flat.z) + Math.PI / 2, Math.PI / 2 - 0.14);
      g.visible = d < 14;
      rings.forEach((r, i) => {
        const k = Math.max(0, d - i * 0.35);
        r.current.position.set(splash.x, 0.03, splash.z);
        r.current.scale.setScalar(0.3 + k * 1.4); r.current.position.y = wave(splash.x, splash.z, runtime.waveTime) + 0.015;
        ringMats[i].opacity = Math.max(0, 0.55 * (1 - k / 1.8));
      });
    }
  });

  return (
    <>
      <group ref={group}>
        <mesh geometry={geo.paper} material={paperMat} /><mesh geometry={geo.twine} material={twineMat} />
        <mesh geometry={geo.cork} material={corkMat} />
        <mesh geometry={geo.glass} material={glassMat} renderOrder={3} />
      </group>
      {rings.map((r, i) => (
        <mesh key={i} ref={r} renderOrder={6} rotation={[-Math.PI / 2, 0, 0]} material={ringMats[i]}>
          <ringGeometry args={[0.42, 0.5, 48]} />
        </mesh>
      ))}
    </>
  );
}
