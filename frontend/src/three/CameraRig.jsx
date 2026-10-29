import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3 } from "three";
import { runtime, useStore } from "@/lib/store";

const pitchFor = (row, fov) => -Math.atan((0.5 - row) * 2 * Math.tan(MathUtils.degToRad(fov / 2)));

const LAYOUT = {
  hero: { line: [0.54, 0.39], horizon: [0.46, 0.32], yA: 0.38, yU: -0.12, z: 6 },
  explore: { line: [0.27, 0.23], horizon: [0.2, 0.17], yA: 0.4, yU: -0.14, z: 8 },
  ambient: { line: [0.57, 0.45], horizon: [0.49, 0.38], yA: 0.38, yU: -0.12, z: 7 },
};

export default function CameraRig() {
  const mode = useStore((s) => s.oceanMode);
  const sweepTick = useStore((s) => s.sweepTick);
  const { camera, gl, size } = useThree();
  const st = useRef({ yaw: 0, yawT: 0, pitch: 0, pitchT: 0, px: 0, py: 0, sweep: -1e9, down: null, line: 0.56, pA: 0, pU: 0, yA: 0.55, yU: -0.85, z: 6 });
  const v = useMemo(() => ({ pos: new Vector3(), look: new Vector3() }), []);

  useEffect(() => {
    const fov = size.width < 768 ? 66 : size.width < 1024 ? 56 : 50;
    [camera, runtime.underCam].forEach((c) => { c.fov = fov; c.aspect = size.width / size.height; c.updateProjectionMatrix(); });
  }, [size.width, size.height, camera]);

  useEffect(() => { if (sweepTick) st.current.sweep = performance.now(); }, [sweepTick]);

  useEffect(() => {
    const el = gl.domElement, s = st.current;
    const down = (e) => { s.down = { x: e.clientX, y: e.clientY }; };
    const move = (e) => {
      if (window.matchMedia("(hover: hover)").matches) { s.px = e.clientX / window.innerWidth - 0.5; s.py = e.clientY / window.innerHeight - 0.5; }
      if (!s.down || mode !== "explore") return;
      s.yawT = MathUtils.clamp(s.yawT - (e.clientX - s.down.x) * 0.0035, -0.9, 0.9);
      s.pitchT = MathUtils.clamp(s.pitchT + (e.clientY - s.down.y) * 0.0012, -0.1, 0.12);
      s.down = { x: e.clientX, y: e.clientY };
    };
    const up = () => { s.down = null; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { el.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [gl, mode]);

  useFrame((_, dt) => {
    const s = st.current, state = useStore.getState(), U = runtime.underCam;
    const mobile = size.width < 768, mi = mobile ? 1 : 0;
    const Lo = LAYOUT[mode] || LAYOUT.ambient;
    const reading = state.phase === "reading";
    const k = 1 - Math.exp(-dt * 2.2), k2 = 1 - Math.exp(-dt * 1.4);
    const lineT = reading && mode === "explore" ? 0.12 : Lo.line[mi];
    s.line += (lineT - s.line) * k2;
    runtime.waterline = s.line;
    const horizonRow = Lo.horizon[mi] - (Lo.line[mi] - lineT);
    s.pA += (pitchFor(horizonRow, camera.fov) - s.pA) * k2;
    s.yA += (Lo.yA - s.yA) * k2; s.yU += (Lo.yU - s.yU) * k2; s.z += (Lo.z - s.z) * k2;

    const sw = MathUtils.clamp((performance.now() - s.sweep) / 2000, 0, 1);
    const sweepAmt = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) : 0;
    s.yaw += (s.yawT + sweepAmt * 0.6 - s.yaw) * k;
    s.pitch += (s.pitchT - s.pitch) * k;
    const hero = mode !== "explore";
    const t = performance.now();
    const x = s.px * (hero ? 0.5 : 0.3) + Math.sin(t * 0.00012) * 0.15;
    const z = s.z - sweepAmt * 6 - (state.selection ? 1 : 0);
    const bob = Math.sin(t * 0.0006) * 0.05;

    v.pos.set(x, s.yA + bob, z);
    camera.position.lerp(v.pos, k);
    camera.rotation.set(s.pA + s.pitch * 0.4, -s.yaw, 0, "YXZ");

    v.pos.set(x, s.yU + bob * 0.5, z);
    U.position.lerp(v.pos, k);
    U.rotation.set(s.pA + s.pitch * 0.4, -s.yaw, 0, "YXZ");
    U.updateMatrixWorld();
  });

  return null;
}
