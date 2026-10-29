import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Quaternion, Vector3, Euler } from "three";
import { runtime, useStore } from "@/lib/store";
import { sound } from "@/lib/sound";
import { buildBottle, corkMat, glassMat, paperMat, twineMat } from "./bottleGeometry";

const ease = (x) => 1 - Math.pow(1 - x, 3);

export default function HeroBottle() {
  const selection = useStore((s) => s.selection);
  const webgl = useStore((s) => s.webgl);
  if (!selection || !webgl || !selection.pos) return null;
  return <HeroInner key={selection.key} sel={selection} />;
}

function HeroInner({ sel }) {
  const geo = useMemo(() => buildBottle(0, 36), []);
  const cork = useMemo(() => corkMat.clone(), []);
  const group = useRef(), corkRef = useRef(), paperRef = useRef();
  const start = useRef(null), fired = useRef({});
  const mainCam = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useMemo(() => ({ fwd: new Vector3(), right: new Vector3(), up: new Vector3(), target: new Vector3(), pos: new Vector3(), q: new Quaternion(), qz: new Quaternion(), e: new Euler() }), []);

  useFrame(({ clock }) => {
    const st = useStore.getState();
    const speed = st.prefs.reducedMotion ? 2.5 : 1;
    if (start.current === null) start.current = clock.elapsedTime;
    const e = (clock.elapsedTime - start.current) * speed;
    const reading = st.phase === "reading";
    const mobile = size.width < 768;
    const camera = mainCam;

    camera.getWorldDirection(v.fwd);
    v.right.crossVectors(v.fwd, camera.up).normalize();
    v.up.crossVectors(v.right, v.fwd).normalize();
    v.target.copy(camera.position).addScaledVector(v.fwd, 3.1).addScaledVector(v.up, -0.3);
    if (reading) {
      v.target.addScaledVector(v.fwd, 1.2);
      if (mobile) v.target.addScaledVector(v.up, -2.2);
      else v.target.addScaledVector(v.right, 3.1).addScaledVector(v.up, -0.9);
    }

    const p = ease(Math.min(e / 1.6, 1));
    v.pos.lerpVectors(sel.pos, v.target, p);
    v.pos.y += Math.sin(p * Math.PI) * 0.9 + (p >= 1 ? Math.sin(clock.elapsedTime * 1.2) * 0.04 : 0);
    group.current.position.lerp(v.pos, reading ? 0.06 : 1);
    group.current.scale.setScalar(MathUtils.lerp(runtime.scales?.[sel.index] ?? 0.2, 1, p));

    const tilt = MathUtils.lerp(Math.PI / 2 - 0.1, 1.05, p) + Math.sin(clock.elapsedTime * 0.9) * 0.04;
    v.qz.setFromEuler(v.e.set(0.15 * Math.sin(clock.elapsedTime * 0.6), (1 - p) * 2.4, tilt));
    v.q.copy(camera.quaternion).multiply(v.qz);
    group.current.quaternion.slerp(v.q, 0.12);

    if (e > 0.05 && !fired.current.move) { fired.current.move = 1; sound.play("move"); }
    const ck = MathUtils.clamp((e - 1.7) / 0.7, 0, 1);
    corkRef.current.position.y = ck * 0.7;
    corkRef.current.rotation.x = ck * 2.2;
    cork.opacity = 1 - ck;
    corkRef.current.visible = ck < 1;
    if (ck > 0 && !fired.current.cork) { fired.current.cork = 1; sound.play("cork"); }
    const pk = MathUtils.clamp((e - 2.3) / 0.6, 0, 1);
    paperRef.current.position.y = ease(pk) * 0.42;
    if (pk > 0 && !fired.current.paper) { fired.current.paper = 1; sound.play("paper"); }
    if (e > 2.9 && st.phase === "approach") st.setPhase("reading");
  });

  return (
    <group ref={group} position={sel.pos}>
      <group ref={paperRef}><mesh geometry={geo.paper} material={paperMat} /><mesh geometry={geo.twine} material={twineMat} /></group>
      <mesh ref={corkRef} geometry={geo.cork} material={cork} />
      <mesh geometry={geo.glass} material={glassMat} renderOrder={3} />
      <pointLight color="#ffd8b0" intensity={1.2} distance={3} position={[0.4, 0.2, 0.6]} />
    </group>
  );
}
