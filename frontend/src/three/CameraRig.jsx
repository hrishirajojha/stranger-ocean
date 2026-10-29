import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, Vector3 } from "three";
import { useStore } from "@/lib/store";

export default function CameraRig() {
  const mode = useStore((s) => s.oceanMode);
  const sweepTick = useStore((s) => s.sweepTick);
  const { camera, gl, size } = useThree();
  const st = useRef({ yaw: 0, yawT: 0, pitch: 0, pitchT: 0, px: 0, py: 0, sweep: -10, down: null });
  const v = useMemo(() => ({ pos: new Vector3(), look: new Vector3(), lookCur: new Vector3(0, 0.5, -20) }), []);

  useEffect(() => {
    camera.fov = size.width < 768 ? 64 : size.width < 1024 ? 56 : 50;
    camera.updateProjectionMatrix();
  }, [size.width, camera]);

  useEffect(() => { if (sweepTick) st.current.sweep = performance.now(); }, [sweepTick]);

  useEffect(() => {
    const el = gl.domElement, s = st.current;
    const down = (e) => { s.down = { x: e.clientX, y: e.clientY }; };
    const move = (e) => {
      if (window.matchMedia("(hover: hover)").matches) {
        s.px = e.clientX / window.innerWidth - 0.5; s.py = e.clientY / window.innerHeight - 0.5;
      }
      if (!s.down || mode !== "explore") return;
      s.yawT = MathUtils.clamp(s.yawT - (e.clientX - s.down.x) * 0.0035, -0.9, 0.9);
      s.pitchT = MathUtils.clamp(s.pitchT + (e.clientY - s.down.y) * 0.0015, -0.12, 0.16);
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
    const mobile = size.width < 768;
    const hero = mode !== "explore";
    const sw = MathUtils.clamp((performance.now() - s.sweep) / 2000, 0, 1);
    const sweepAmt = sw > 0 && sw < 1 ? Math.sin(sw * Math.PI) : 0;
    const k = 1 - Math.exp(-dt * 2.2);
    s.yaw += (s.yawT + sweepAmt * 0.6 - s.yaw) * k;
    s.pitch += (s.pitchT - s.pitch) * k;
    const focus = state.selection ? 1 : 0;
    v.pos.set(
      s.px * (hero ? 0.9 : 0.4) + Math.sin(performance.now() * 0.00012) * 0.25,
      (hero ? 2.3 : 3.1) + (mobile ? 0.7 : 0) - s.py * 0.3 + Math.sin(performance.now() * 0.0003) * 0.06,
      (hero ? 9 : 10) + (mobile ? 1.5 : 0) - sweepAmt * 6 - focus * 1.2,
    );
    camera.position.lerp(v.pos, k);
    const dirY = (hero ? -0.06 : -0.15) + s.pitch;
    v.look.set(camera.position.x + Math.sin(s.yaw) * 20, camera.position.y + dirY * 20, camera.position.z - Math.cos(s.yaw) * 20);
    v.lookCur.lerp(v.look, k);
    camera.lookAt(v.lookCur);
  });

  return null;
}
