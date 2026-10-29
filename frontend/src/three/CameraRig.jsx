import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3 } from "three";
import { runtime, useStore } from "@/lib/store";

const pitchFor = (row, fov) => -Math.atan((0.5 - row) * 2 * Math.tan(MathUtils.degToRad(fov / 2)));

const LAYOUT = {
  hero: { horizon: [0.48, 0.4], y: 2.1, z: 7 },
  explore: { horizon: [0.3, 0.27], y: 2.6, z: 8 },
  ambient: { horizon: [0.5, 0.42], y: 2.2, z: 7 },
};

export default function CameraRig() {
  const mode = useStore((s) => s.oceanMode);
  const sweepTick = useStore((s) => s.sweepTick);
  const { camera, gl, size } = useThree();
  const st = useRef({ yaw: 0, yawT: 0, pitch: 0, pitchT: 0, px: 0, py: 0, sweep: -1e9, down: null, p: 0, y: 2.2, z: 7 });
  const v = useMemo(() => ({ pos: new Vector3() }), []);

  useEffect(() => { runtime.camera = camera; runtime.underCam = camera; }, [camera]);

  useEffect(() => {
    camera.fov = size.width < 768 ? 64 : size.width < 1024 ? 56 : 50;
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
  }, [size.width, size.height, camera]);

  useEffect(() => { if (sweepTick) st.current.sweep = performance.now(); }, [sweepTick]);

  useEffect(() => {
    const el = gl.domElement, s = st.current;
    const down = (e) => { s.down = { x: e.clientX, y: e.clientY }; };
    const move = (e) => {
      if (window.matchMedia("(hover: hover)").matches) { s.px = e.clientX / window.innerWidth - 0.5; s.py = e.clientY / window.innerHeight - 0.5; }
      if (!s.down || mode !== "explore") return;
      s.yawT = MathUtils.clamp(s.yawT - (e.clientX - s.down.x) * 0.0035, -0.9, 0.9);
      s.pitchT = MathUtils.clamp(s.pitchT + (e.clientY - s.down.y) * 0.0012, -0.12, 0.1);
      s.down = { x: e.clientX, y: e.clientY };
    };
    const up = () => { s.down = null; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => { el.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
  }, [gl, mode]);

  useFrame((_, dt) => {
    const s = st.current, state = useStore.getState();
    const mi = size.width < 768 ? 1 : 0;
    const Lo = LAYOUT[mode] || LAYOUT.ambient;
    const k = 1 - Math.exp(-dt * 2.0), k2 = 1 - Math.exp(-dt * 1.2);
    s.p += (pitchFor(Lo.horizon[mi], camera.fov) - s.p) * k2;
    s.y += (Lo.y - s.y) * k2; s.z += (Lo.z - s.z) * k2;

    const sw = MathUtils.clamp((performance.now() - s.sweep) / 2000, 0, 1);
    const sweepAmt = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) : 0;
    s.yaw += (s.yawT + sweepAmt * 0.6 - s.yaw) * k;
    s.pitch += (s.pitchT - s.pitch) * k;
    const t = performance.now();
    const x = s.px * (mode !== "explore" ? 0.5 : 0.3) + Math.sin(t * 0.0001) * 0.15;
    const z = s.z - sweepAmt * 6 - (state.selection ? 1 : 0);
    const bob = Math.sin(t * 0.0004) * 0.04;

    v.pos.set(x, s.y + bob, z);
    camera.position.lerp(v.pos, k);
    camera.rotation.set(s.p + s.pitch - s.py * 0.02, -s.yaw, 0, "YXZ");
  });

  return null;
}
