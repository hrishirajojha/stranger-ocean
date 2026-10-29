import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3 } from "three";
import { runtime, useStore } from "@/lib/store";

export const EYE = 1.5;
export const HORIZON_NDC = 0.1;
export const fovFor = (w) => (w < 768 ? 64 : w < 1024 ? 56 : 50);
export const pitchFor = (fov) => -Math.atan(HORIZON_NDC * Math.tan(MathUtils.degToRad(fov / 2)));

export default function CameraRig() {
  const mode = useStore((s) => s.oceanMode);
  const sweepTick = useStore((s) => s.sweepTick);
  const { camera, gl, size } = useThree();
  const st = useRef({ yaw: 0, yawT: 0, pitch: 0, pitchT: 0, px: 0, py: 0, sweep: -1e9, down: null });
  const v = useMemo(() => ({ pos: new Vector3() }), []);

  useEffect(() => { runtime.camera = camera; runtime.underCam = camera; }, [camera]);

  useEffect(() => {
    camera.fov = fovFor(size.width);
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
      s.yawT = MathUtils.clamp(s.yawT - (e.clientX - s.down.x) * 0.002, -0.22, 0.22);
      s.pitchT = MathUtils.clamp(s.pitchT + (e.clientY - s.down.y) * 0.0008, -0.06, 0.05);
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
    const k = 1 - Math.exp(-dt * 2.0);
    const sw = MathUtils.clamp((performance.now() - s.sweep) / 2000, 0, 1);
    const sweepAmt = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) : 0;
    s.yaw += (s.yawT + sweepAmt * 0.15 - s.yaw) * k;
    s.pitch += (s.pitchT - s.pitch) * k;
    const t = performance.now() * 0.001;
    const boat = Math.sin(t * 0.55) * 0.035 + Math.sin(t * 0.31 + 1) * 0.02;
    v.pos.set(s.px * 0.12, EYE + boat, -sweepAmt * 1.5 - (state.selection ? 0.3 : 0));
    camera.position.lerp(v.pos, k);
    camera.rotation.set(pitchFor(camera.fov) + s.pitch - s.py * 0.01 + Math.sin(t * 0.47) * 0.004, -s.yaw, Math.sin(t * 0.39) * 0.006, "YXZ");
  });

  return null;
}
