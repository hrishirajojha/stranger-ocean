import { useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, DoubleSide, Euler, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, RingGeometry, SphereGeometry, Vector3 } from "three";
import { runtime, useStore, useTier } from "@/lib/store";
import { sound } from "@/lib/sound";
import { buildBottle, corkMat, glassMat, paperMat, twineMat } from "./bottleGeometry";
import { waveHeight } from "./waves";
import { EYE, fovFor, pitchFor } from "./CameraRig";

export const wave = waveHeight;
export const BOTTLE_SCALE = 0.3 / 1.545;
const R_BODY = 0.305;

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const pickTint = (r) => (r < 0.72 ? "#f2f9f7" : r < 0.88 ? "#4f8a52" : "#a8681f");

// Place bottles evenly in screen space between 3 m and 20 m, rejecting overlaps.
function layout(n, w, h) {
  const r = rng(7), fov = fovFor(w), aspect = w / h;
  const tv = Math.tan(MathUtils.degToRad(fov / 2)), th = tv * aspect, pitch = -pitchFor(fov);
  const ndcAt = (d) => Math.tan(pitch - Math.atan(EYE / d)) / tv;
  const yNear = Math.max(ndcAt(w < 768 ? 2.3 : 3), -0.97), yFar = ndcAt(20);
  const out = [];
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const ny = yNear + (yFar - yNear) * r();
    const ang = pitch - Math.atan(ny * tv);
    const d = EYE / Math.tan(ang);
    if (d < 2.2 || d > 21) continue;
    const nx = (r() * 2 - 1) * 1.08;
    const scale = BOTTLE_SCALE * (0.92 + r() * 0.16);
    const rs = (0.62 * 1.545 * scale) / d / tv;
    const sx = nx * aspect, ok = out.every((o) => Math.hypot(o.sx - sx, (o.ny - ny) * 1.6) > (o.rs + rs) * 1.08);
    if (!ok) continue;
    const s = r();
    out.push({ sx, ny, rs, x: nx * th * d, z: -d, scale, shape: s < 0.7 ? 0 : 1, tint: pickTint(r()), phase: r() * 10, lag: 0.2 + r() * 0.35, yaw: (r() - 0.5) * 2.6 });
  }
  return out;
}

const proxyMat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const proxyGeo = new SphereGeometry(1, 8, 6);
const noRaycast = () => null;

export default function Bottles() {
  const tier = useTier();
  const mode = useStore((s) => s.oceanMode);
  const selection = useStore((s) => s.selection);
  const size = useThree((s) => s.size);
  const mobile = size.width < 768;
  const count = mobile ? 90 : tier === "high" ? 200 : 150;
  const wb = Math.round(size.width / 40), hb = Math.round(size.height / 40);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => layout(count, size.width, size.height), [count, wb, hb]);
  const geos = useMemo(() => [buildBottle(0, tier === "high" ? 20 : 12), buildBottle(1, tier === "high" ? 20 : 12)], [tier]);
  const groups = useMemo(() => [0, 1].map((s) => data.map((d, i) => (d.shape === s ? i : -1)).filter((i) => i >= 0)), [data]);
  const local = useMemo(() => data.map((d, i) => groups[d.shape].indexOf(i)), [data, groups]);
  const glass = [useRef(), useRef()], paper = [useRef(), useRef()], cork = [useRef(), useRef()], twine = [useRef(), useRef()];
  const proxy = useRef();
  const tmp = useMemo(() => ({ m: new Matrix4(), q: new Quaternion(), e: new Euler(0, 0, 0, "YXZ"), p: new Vector3(), s: new Vector3(), zero: new Matrix4().makeScale(0, 0, 0) }), []);
  const interactive = mode === "explore" || mode === "hero";

  useEffect(() => {
    [0, 1].forEach((s) => {
      const g = glass[s].current; if (!g) return;
      groups[s].forEach((gi, li) => g.setColorAt(li, new Color(data[gi].tint)));
      if (g.instanceColor) g.instanceColor.needsUpdate = true;
    });
    runtime.positions = data.map(() => new Vector3());
    runtime.scales = data.map((d) => d.scale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, groups]);

  useFrame((_, dt) => {
    const t = runtime.waveTime || 0;
    const kf = 1 - Math.exp(-Math.min(dt, 0.1) / 0.07);
    const { m, q, e, p, s, zero } = tmp;
    data.forEach((d, i) => {
      const x = d.x + Math.sin(t * 0.35 + d.phase) * 0.03, z = d.z + Math.cos(t * 0.28 + d.phase) * 0.03;
      const T = t;
      const hy = waveHeight(x, z, T);
      const ca = Math.cos(d.yaw), sa = Math.sin(d.yaw), L = 0.18;
      const along = (waveHeight(x + ca * L, z - sa * L, T) - waveHeight(x - ca * L, z + sa * L, T)) / (2 * L);
      const across = (waveHeight(x + sa * L, z + ca * L, T) - waveHeight(x - sa * L, z - ca * L, T)) / (2 * L);
      d.sy = d.sy === undefined ? hy : d.sy + (hy - d.sy) * kf; d.sa = (d.sa ?? along) + (along - (d.sa ?? along)) * kf; d.sc = (d.sc ?? across) + (across - (d.sc ?? across)) * kf;
      p.set(x, d.sy - (R_BODY * d.scale) / 3, z);
      e.set(-Math.atan(d.sc) * 0.8 + Math.sin(t * 0.6 + d.phase) * 0.04, d.yaw + Math.sin(t * 0.21 + d.phase) * 0.05,
        -Math.PI / 2 + 0.13 + Math.atan(d.sa) * 0.75 + Math.sin(t * 0.5 + d.phase * 1.3) * 0.015);
      q.setFromEuler(e);
      if (runtime.positions[i]) runtime.positions[i].copy(p);
      s.setScalar(d.scale * (runtime.hover === i ? 1.05 : 1));
      m.compose(p, q, s);
      const hidden = selection && selection.index === i;
      const li = local[i], sh = d.shape, mm = hidden ? zero : m;
      glass[sh].current?.setMatrixAt(li, mm);
      paper[sh].current?.setMatrixAt(li, mm);
      cork[sh].current?.setMatrixAt(li, mm);
      twine[sh].current?.setMatrixAt(li, mm);
      s.setScalar(Math.max(0.17, -d.z * 0.016));
      m.compose(p, q.identity(), s);
      proxy.current?.setMatrixAt(i, hidden ? zero : m);
    });
    [glass, paper, cork, twine].forEach((arr) => arr.forEach((r) => r.current && (r.current.instanceMatrix.needsUpdate = true)));
    if (proxy.current) { proxy.current.instanceMatrix.needsUpdate = true; proxy.current.computeBoundingSphere(); }
  });

  const onOver = (e) => { if (!interactive) return; e.stopPropagation(); runtime.hover = e.instanceId; document.body.style.cursor = "pointer"; };
  const onOut = () => { runtime.hover = -1; document.body.style.cursor = ""; };
  const onClick = (e) => {
    if (!interactive || e.delta > 8 || useStore.getState().selection) return;
    e.stopPropagation();
    const i = e.instanceId;
    runtime.flash = { idx: i, t: lastClock.t };
    runtime.hover = -1; document.body.style.cursor = "";
    sound.play("clink");
    sound.play("select");
    if (mode === "hero") { window.dispatchEvent(new CustomEvent("lts-open-bottle", { detail: i })); return; }
    useStore.getState().selectBottle(i, runtime.positions[i].clone());
  };

  return (
    <>
      <ClockTap />
      <Ripple />
      {mode === "explore" && <HoverLabel />}
      {[0, 1].map((s) => (
        <group key={`${s}-${data.length}-${tier}-${wb}-${hb}`}>
          <instancedMesh ref={paper[s]} args={[geos[s].paper, paperMat, groups[s].length]} frustumCulled={false} />
          <instancedMesh ref={twine[s]} args={[geos[s].twine, twineMat, groups[s].length]} frustumCulled={false} />
          <instancedMesh ref={cork[s]} args={[geos[s].cork, corkMat, groups[s].length]} frustumCulled={false} />
          <instancedMesh ref={glass[s]} args={[geos[s].glass, glassMat, groups[s].length]} frustumCulled={false} renderOrder={2} />
        </group>
      ))}
      <instancedMesh
        key={`proxy-${data.length}-${wb}-${hb}`} ref={proxy} args={[proxyGeo, proxyMat, data.length]}
        raycast={interactive ? InstancedMesh.prototype.raycast : noRaycast}
        onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}
      />
    </>
  );
}

const lastClock = { t: 0 };
const rippleMats = [0, 1, 2].map(() => new MeshBasicMaterial({ color: "#eaf6fa", transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }));
const rippleGeo = new RingGeometry(0.46, 0.5, 64);
function Ripple() {
  const refs = [useRef(), useRef(), useRef()];
  const center = useMemo(() => new Vector3(), []);
  const lastT = useRef(-1);
  useFrame(({ clock }) => {
    const f = runtime.flash, age = clock.elapsedTime - f.t;
    const active = f.idx >= 0 && age >= 0 && age < 2 && runtime.positions[f.idx];
    if (active && lastT.current !== f.t) { lastT.current = f.t; center.copy(runtime.positions[f.idx]); }
    refs.forEach((r, i) => {
      const m = r.current; if (!m) return;
      const k = age - i * 0.28;
      if (!active || k < 0) { rippleMats[i].opacity = 0; return; }
      m.position.set(center.x, waveHeight(center.x, center.z, runtime.waveTime) + 0.015, center.z);
      m.rotation.set(-Math.PI / 2, 0, 0);
      m.scale.setScalar(0.3 + k * 1.1);
      rippleMats[i].opacity = Math.max(0, 0.45 * (1 - k / 1.4));
    });
  });
  return refs.map((r, i) => <mesh key={i} ref={r} geometry={rippleGeo} material={rippleMats[i]} renderOrder={6} frustumCulled={false} />);
}
function HoverLabel() {
  const [idx, setIdx] = useState(-1);
  const ref = useRef();
  useFrame(() => {
    if (runtime.hover !== idx) setIdx(runtime.hover);
    if (ref.current && idx >= 0 && runtime.positions[idx]) { ref.current.position.copy(runtime.positions[idx]); ref.current.position.y += 0.25; }
  });
  if (idx < 0) return null;
  return (
    <group ref={ref}>
      <Html center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
        <div className="glass whitespace-nowrap rounded-full px-4 py-2 text-xs text-[#F8F5EF] tracking-wide" data-testid="bottle-hover-label">A letter is waiting for you</div>
      </Html>
    </group>
  );
}
function ClockTap() {
  useFrame(({ clock }) => { lastClock.t = clock.elapsedTime; });
  return null;
}
