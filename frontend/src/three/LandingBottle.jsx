import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useStore } from "@/lib/store";
import { buildBottle, corkMat, glassMat, paperMat, twineMat } from "./bottleGeometry";
import { wave } from "./Bottles";

export default function LandingBottle() {
  const mode = useStore((s) => s.oceanMode);
  const geo = useMemo(() => buildBottle(0, 40), []);
  const ref = useRef();
  const size = useThree((s) => s.size);
  useFrame(({ clock }, dt) => {
    const g = ref.current; if (!g) return;
    const t = clock.elapsedTime, mobile = size.width < 768;
    const show = mode === "hero";
    const target = show ? 1.35 : 0.0001;
    g.scale.setScalar(g.scale.x + (target - g.scale.x) * (1 - Math.exp(-Math.min(dt, 0.1) * 2.5)));
    g.visible = g.scale.x > 0.01;
    const x = mobile ? 0.05 : 1.75, z = mobile ? 1.6 : 2.7;
    g.position.set(x + Math.sin(t * 0.3) * 0.06, wave(x, z, t) * 1.2 - 0.08, z);
    g.rotation.set(Math.sin(t * 0.7) * 0.06, 0.4 + Math.sin(t * 0.25) * 0.15, -0.62 + Math.sin(t * 0.9) * 0.07, "YXZ");
  });
  return (
    <group ref={ref} scale={0.0001}>
      <mesh geometry={geo.paper} material={paperMat} /><mesh geometry={geo.twine} material={twineMat} />
      <mesh geometry={geo.cork} material={corkMat} />
      <mesh geometry={geo.glass} material={glassMat} renderOrder={3} />
      <pointLight color="#ffe2c4" intensity={0.8} distance={3} position={[0.3, 0.3, 0.5]} />
    </group>
  );
}
