// Occasional sea creatures: CC0 photoreal models from Grab3D (see About page), animated in the vertex shader. One creature at a time.
const CDN = "https://cdn.jsdelivr.net/npm/three@0.147.0/examples/js/";
const addScript = (src) => new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });

// Model space notes: dolphin head +z, tail -z, belly y=0; turtle head +z, front flippers |x|>0.27 near z 0..0.3; jelly bell y>0.25, tentacles below.
const DEFORM = {
  dolphin: `float u = clamp((0.5 - transformed.z) / 1.9, 0.0, 1.0);
    transformed.y += uA * u * u * sin(uT - u * 2.4) - uB * transformed.z * transformed.z * 0.12;`,
  turtle: `float ax = abs(transformed.x);
    float fm = smoothstep(0.27, 0.38, ax) * smoothstep(-0.25, -0.05, transformed.z) * (1.0 - smoothstep(0.3, 0.42, transformed.z));
    float r = ax - 0.27;
    transformed.y += fm * r * uA * sin(uT); transformed.z += fm * r * uA * 0.55 * cos(uT);
    float rm = smoothstep(0.12, 0.2, ax) * (1.0 - smoothstep(-0.5, -0.38, transformed.z));
    transformed.y += rm * (ax - 0.12) * uC * sin(uT + 1.2);
    float hm = smoothstep(0.33, 0.45, transformed.z) * (1.0 - smoothstep(0.12, 0.17, ax));
    transformed.y += hm * (transformed.z - 0.33) * (uB - 0.5);`,
  jelly: `float bm = smoothstep(0.2, 0.3, transformed.y);
    float p = uA * (0.5 + 0.5 * sin(uT));
    transformed.xz *= 1.0 - p * 0.13 * bm;
    transformed.y += bm * (transformed.y - 0.3) * p * 0.3;
    float d = clamp(0.28 - transformed.y, 0.0, 0.3);
    transformed.x += sin(uT * 0.5 - d * 9.0 + transformed.z * 18.0) * d * 0.14;
    transformed.z += cos(uT * 0.43 - d * 8.0 + transformed.x * 18.0) * d * 0.14;`,
};
const FILES = { dolphin: "dolphin", turtle: "turtle", jelly: "jellyfish" };

export function createCreatures({ THREE, scene, track, wave, reduceMotion, isMobile }) {
  const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), sm = (e) => e * e * (3 - 2 * e), cl = (v) => Math.min(1, Math.max(0, v));
  const dbgSec = /[?&]debug=1/.test(window.location.search) ? Number(new URLSearchParams(window.location.search).get("creaturesec")) || 0 : 0;

  // ---------- lazy model loading (Draco + WebP, hi/lo detail) ----------
  let loaderP = null;
  const loader = () => (loaderP ||= (async () => {
    if (!THREE.GLTFLoader) await addScript(CDN + "loaders/GLTFLoader.js");
    if (!THREE.DRACOLoader) await addScript(CDN + "loaders/DRACOLoader.js");
    const dl = new THREE.DRACOLoader(); dl.setDecoderPath(CDN + "libs/draco/gltf/");
    const l = new THREE.GLTFLoader(); l.setDRACOLoader(dl); return l;
  })());
  const cache = {};
  const load = (kind, lod) => { const k = `${FILES[kind]}-${lod}`; return (cache[k] ||= loader().then((l) => new Promise((res) => l.load(`/models/${k}.glb`, (g) => res(g.scene), undefined, () => res(null))))); };
  const ready = {};
  const prefetch = (kind, lod) => load(kind, lod).then((m) => { ready[`${kind}-${lod}`] = m; });

  function instance(kind, lod, scale) {
    const src = ready[`${kind}-${lod}`]; if (!src) return null;
    const U = { uT: { value: 0 }, uA: { value: 0 }, uB: { value: 0 }, uC: { value: 0 } }, mats = [];
    const m = src.clone(true);
    m.traverse((o) => {
      if (!o.isMesh) return;
      const mt = track(o.material.clone());
      mt.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = "uniform float uT, uA, uB, uC;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + DEFORM[kind]); };
      mt.customProgramCacheKey = () => `creature-${kind}`;
      if (kind === "jelly") Object.assign(mt, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, emissive: new THREE.Color(0xffd2c8), emissiveMap: mt.map, emissiveIntensity: 0.18, roughness: 0.2 }); if (kind === "jelly") mt.color.setRGB(0.85, 0.8, 0.82);
      mt.userData.rough = mt.roughness; mt.userData.env = mt.envMapIntensity ?? 1;
      o.material = mt; o.frustumCulled = false; mats.push(mt);
    });
    const root = new THREE.Group(); root.add(m); m.scale.setScalar(scale); root.rotation.order = "YXZ";
    m.position.copy(new THREE.Box3().setFromObject(src).getCenter(new V())).multiplyScalar(-scale);
    root.userData = { U, mats, wet: 0 };
    return root;
  }
  const setWet = (r, w) => { r.userData.wet = w; r.userData.mats.forEach((mt) => { mt.roughness = mt.userData.rough * (1 - 0.65 * w); mt.envMapIntensity = mt.userData.env * (1 + 0.8 * w); }); };

  // ---------- water contact: spray, ripples, contact shadow ----------
  const dotCv = document.createElement("canvas"); dotCv.width = dotCv.height = 32;
  { const g = dotCv.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }
  const ringCv = document.createElement("canvas"); ringCv.width = ringCv.height = 128;
  { const g = ringCv.getContext("2d"), gr = g.createRadialGradient(64, 64, 40, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.55, "rgba(255,255,255,0.55)"); gr.addColorStop(0.7, "rgba(255,255,255,0.15)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const shCv = document.createElement("canvas"); shCv.width = shCv.height = 64;
  { const g = shCv.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(0,10,20,0.6)"); gr.addColorStop(1, "rgba(0,10,20,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const tex = (cv) => track(new THREE.CanvasTexture(cv));

  const NP = isMobile ? 160 : 360;
  const pPos = new Float32Array(NP * 3).fill(-999), pCol = new Float32Array(NP * 3), pv = Array.from({ length: NP }, () => ({ v: new V(), life: 0, max: 1 }));
  const pGeo = track(new THREE.BufferGeometry());
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
  const spray = new THREE.Points(pGeo, track(new THREE.PointsMaterial({ map: tex(dotCv), size: 0.16, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  spray.frustumCulled = false; scene.add(spray);
  let pNext = 0;
  function splash(p, n, up, spread) {
    for (let i = 0; i < n; i++) {
      const k = pNext = (pNext + 1) % NP, a = rnd(0, 6.283), r = rnd(0.1, 1) * spread;
      pPos[k * 3] = p.x + Math.cos(a) * r * 0.3; pPos[k * 3 + 1] = p.y; pPos[k * 3 + 2] = p.z + Math.sin(a) * r * 0.3;
      pv[k].v.set(Math.cos(a) * r, rnd(0.4, 1) * up, Math.sin(a) * r); pv[k].life = pv[k].max = rnd(0.5, 1.2);
    }
  }
  function stepSpray(dt) {
    for (let k = 0; k < NP; k++) {
      const s = pv[k]; if (s.life <= 0) continue;
      s.life -= dt; s.v.y -= 9.8 * dt; s.v.multiplyScalar(1 - 0.6 * dt);
      pPos[k * 3] += s.v.x * dt; pPos[k * 3 + 1] += s.v.y * dt; pPos[k * 3 + 2] += s.v.z * dt;
      const c = s.life > 0 ? Math.min(1, s.life / s.max * 1.6) : 0; pCol[k * 3] = pCol[k * 3 + 1] = pCol[k * 3 + 2] = c;
      if (s.life <= 0) pPos[k * 3 + 1] = -999;
    }
    pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
  }
  const ringTex = tex(ringCv), ringGeo = track(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const rings = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(ringGeo, track(new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, opacity: 0 }))); m.visible = false; m.renderOrder = 1; m.userData = { life: 0 }; scene.add(m); return m; });
  let rNext = 0;
  function ripple(x, z, size, dur = 2.4, strength = 0.5) { const r = rings[rNext = (rNext + 1) % rings.length]; Object.assign(r.userData, { x, z, size, life: dur, dur, strength }); r.visible = true; }
  function stepRipples(t) {
    rings.forEach((r) => {
      const u = r.userData; if (!r.visible) return;
      u.life -= u.dt; const k = 1 - u.life / u.dur;
      if (u.life <= 0) { r.visible = false; return; }
      r.position.set(u.x, wave(u.x, u.z, t).h + 0.012, u.z); r.scale.setScalar(u.size * (0.3 + 1.7 * Math.sqrt(k)));
      r.material.opacity = u.strength * (1 - k) * Math.min(1, k * 8);
    });
  }
  const shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), track(new THREE.MeshBasicMaterial({ map: tex(shCv), transparent: true, depthWrite: false, opacity: 0 })));
  shadow.visible = false; shadow.renderOrder = 1; scene.add(shadow);

  // ---------- moments ----------
  let act = null, nextAt = 6, clock = 0, sceneT = 0, pending = null, frozen = false;
  const surf = (x, z) => wave(x, z, sceneT).h;
  const end = () => { if (act) { act.roots.forEach((r) => scene.remove(r)); act = null; shadow.visible = false; } };
  const lodFor = (kind) => (isMobile ? "lo" : "hi");

  function start(kind) {
    end();
    const lod = lodFor(kind), scale = { dolphin: 0.85, turtle: 0.85, glide: 0.85, jelly: 0.85 }[kind];
    const m = instance(kind === "glide" ? "turtle" : kind, lod, scale); if (!m) return;
    const a = { kind, t0: clock, roots: [m], m, state: "in", ph: rnd(0, 6), seed: Math.random() };
    if (kind === "dolphin") {
      a.dir = Math.random() < 0.5 ? -1 : 1; a.z = -rnd(12, 19);
      const far = cl((-a.z - 12) / 7); a.H = rnd(2.2, 2.8) * (1 - 0.4 * far); a.vx = rnd(5, 6.5);
      a.vy = Math.sqrt(2 * 9.8 * (a.H + 0.35)); a.T = 2 * a.vy / 9.8; a.gapT = rnd(1.1, 1.6); a.leaps = 2;
      a.x0 = -a.dir * (a.vx * a.T * 0.9 + 1.5) + rnd(-2, 2); a.out = [0, 0]; a.in = [0, 0];
      m.rotation.y = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else if (kind === "turtle") {
      a.x = rnd(-1.5, 1.5); a.z = -rnd(3.2, 4.6); a.yaw = (Math.random() < 0.5 ? 1 : -1) * rnd(1.1, 2.0); a.dur = rnd(11, 13); a.breath = 0;
    } else if (kind === "glide") {
      a.dir = Math.random() < 0.5 ? -1 : 1; a.y = -rnd(1.15, 1.4); a.z = -rnd(2.8, 3.6); a.dur = 12;
    } else if (kind === "jelly") {
      a.x = (Math.random() < 0.5 ? -1 : 1) * rnd(0.5, 1.6); a.y = -rnd(0.85, 1.35); a.z = -rnd(2.8, 3.8); a.dur = 15; a.per = rnd(2.3, 3.0);
    }
    scene.add(m); act = a;
  }
  const pickKind = (ctx) => {
    if (reduceMotion) return "jelly";
    const w = { turtle: 14, dolphin: 14, jelly: 13, glide: 7 };
    if (ctx.dusk) w.dolphin *= 0.6;
    if (isMobile && ctx.light) { w.jelly = 0; w.glide = 0; }
    const tot = Object.values(w).reduce((s, v) => s + v, 0); let r = Math.random() * tot;
    for (const [k, v] of Object.entries(w)) if ((r -= v) <= 0) return k;
    return "turtle";
  };
  const gap = (ctx) => (dbgSec || rnd(30, 60)) * (dbgSec ? 1 : (ctx.dusk ? 1.5 : 1) * (1 + ctx.storm * 1.5) * (isMobile ? 1.4 : 1));
  const tmp = new V();

  function stepDolphin(a, x, dt) {
    const m = a.m, U = m.userData.U, cyc = a.T + a.gapT;
    const i = Math.floor(x / cyc), tau = x - i * cyc;
    const xs = a.x0 + a.dir * a.vx * x;
    if (i >= a.leaps || a.state === "leave") { m.visible = false; shadow.visible = false; if (tau > 0.8 || i >= a.leaps) end(); return; }
    m.rotation.y = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const inAir = tau < a.T, s = surf(xs, a.z);
    m.visible = inAir;
    if (!inAir) { shadow.visible = false; return; }
    const vy = a.vy - 9.8 * tau, y = -0.35 + a.vy * tau - 4.9 * tau * tau;
    m.position.set(xs, s + y, a.z);
    m.rotation.x = -Math.atan2(vy, a.vx) * 0.92; m.rotation.z = Math.sin(x * 0.7 + a.ph) * 0.06;
    U.uT.value += dt * 7; U.uA.value = 0.04; U.uB.value = 0.25 * Math.sin(Math.PI * tau / a.T);
    setWet(m, Math.max(0.4, 1 - tau / 3));
    if (!a.out[i] && y > -0.1) { a.out[i] = 1; tmp.set(xs, s, a.z); splash(tmp, isMobile ? 22 : 45, 3.2, 1.2); ripple(xs, a.z, 3.2, 3); }
    if (!a.in[i] && vy < 0 && y < 0.1) { a.in[i] = 1; tmp.set(xs, s, a.z); splash(tmp, isMobile ? 30 : 60, 3.8, 1.5); ripple(xs, a.z, 4, 3.2, 0.6); ripple(xs + a.dir * 0.6, a.z, 2.5, 2.6, 0.4); }
    shadow.visible = y > 0; shadow.position.set(xs, s + 0.01, a.z); shadow.scale.set(2.2, 1, 0.8); shadow.rotation.y = 0;
    shadow.material.opacity = 0.35 * cl(1 - y / (a.H + 0.5));
  }
  function stepTurtle(a, x, dt) {
    const m = a.m, U = m.userData.U;
    const leaving = a.state === "leave", lx = leaving ? x - a.tl : 0;
    const rise = sm(cl(x / 4.5)), sink = leaving ? sm(cl(lx / 4)) : sm(cl((x - (a.dur - 4)) / 4));
    const depth = -1.3 + 1.12 * rise - 1.2 * sink;
    const head = cl((x - 3.6) / 1.2) * (1 - cl(sink * 3));
    const s = surf(a.x, a.z);
    m.position.set(a.x + Math.sin(x * 0.2 + a.ph) * 0.1, s + depth, a.z);
    m.rotation.set(-0.28 * (1 - rise) + 0.22 * sink - 0.15 * head, a.yaw + Math.sin(x * 0.15) * 0.08, Math.sin(x * 0.6 + a.ph) * 0.04);
    const stroke = (head > 0.5 && sink < 0.05) ? 0.12 : (sink > 0 ? 0.65 : 0.45);
    U.uT.value += dt * (sink > 0 ? 1.15 : 1.5) * (0.9 + 0.2 * a.seed); U.uA.value += (stroke - U.uA.value) * Math.min(1, dt * 1.5); U.uC.value = U.uA.value * 0.5;
    U.uB.value = head * (0.32 + 0.06 * Math.sin(x * 0.8));
    setWet(m, head > 0.3 ? Math.min(1, m.userData.wet + dt * 2) : Math.max(0, m.userData.wet - dt * 0.4));
    if (head > 0.6 && x - a.breath > rnd(1.1, 1.6)) {
      a.breath = x; tmp.set(0, 0, 0.45 * 0.85).applyEuler(m.rotation).add(m.position);
      ripple(tmp.x, tmp.z, rnd(0.7, 1.0), 2.4, 0.45);
      if (Math.random() < 0.35) splash(tmp.setY(s), 4, 0.6, 0.15);
    }
    if ((leaving && lx > 4) || x > a.dur + 0.2) end();
  }
  function stepGlide(a, x, dt) {
    const m = a.m, U = m.userData.U, k = x / a.dur, out = a.state === "leave" ? cl((x - a.tl) / 2) : 0;
    m.position.set(a.dir * (-3.4 + k * 6.8), a.y + Math.sin(x * 0.5) * 0.06 - out * 1.2, a.z);
    m.rotation.set(0.05 + out * 0.3, a.dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.sin(x * 0.5) * 0.05);
    U.uT.value += dt * 1.3; U.uA.value = 0.55; U.uC.value = 0.3;
    if (k > 1.02 || out >= 1) end();
  }
  function stepJelly(a, x, dt) {
    const m = a.m, U = m.userData.U, leaving = a.state === "leave";
    const fade = cl(x / 2.5) * (leaving ? 1 - cl((x - a.tl) / 2.5) : 1 - cl((x - a.dur + 2.5) / 2.5));
    m.userData.mats.forEach((mt) => { mt.opacity = 0.42 * fade; });
    const ph = (x / a.per) * Math.PI * 2 + a.ph; U.uT.value = ph; U.uA.value = 0.9 + 0.2 * Math.sin(x * 0.3);
    const push = Math.max(0, Math.sin(ph)) * 0.035;
    a.y += push * dt * 2 - dt * 0.012;
    m.position.set(a.x + Math.sin(x * 0.17 + a.ph) * 0.18, a.y, a.z + Math.cos(x * 0.13) * 0.1);
    m.rotation.set(Math.sin(x * 0.21) * 0.12, x * 0.05, Math.cos(x * 0.19) * 0.12);
    if (fade <= 0 && x > 1) end();
  }

  function step(dt, ctx) {
    clock += dt; stepSpray(dt); rings.forEach((r) => { r.userData.dt = dt; }); stepRipples(sceneT);
    if (!act && !pending && clock > nextAt - 5) { pending = pickKind(ctx); prefetch(pending === "glide" ? "turtle" : pending, lodFor(pending)); }
    if (!act && pending && clock > nextAt && !ctx.busy && ready[`${pending === "glide" ? "turtle" : pending}-${lodFor(pending)}`]) { start(pending); pending = null; nextAt = clock + gap(ctx); }
    if (!act) return;
    const a = act, x = clock - a.t0;
    if (a.kind === "dolphin") stepDolphin(a, x, dt);
    else if (a.kind === "turtle") stepTurtle(a, x, dt);
    else if (a.kind === "glide") stepGlide(a, x, dt);
    else stepJelly(a, x, dt);
  }

  // Tap: true if a creature was hit (it gently leaves), null if missed.
  function tap(raycaster) {
    if (!act || act.state === "leave") return null;
    if (!raycaster.intersectObjects(act.roots, true).length) return null;
    act.state = "leave"; act.tl = clock - act.t0;
    if (act.kind === "dolphin" && act.m.visible) splash(act.m.position, 20, 2.5, 1);
    return true;
  }

  return {
    update(dt, t, ctx) { sceneT = t; step(frozen ? 0 : dt, ctx); },
    freeze(v) { frozen = !!v; },
    tap,
    async force(kind, opts = {}) { const k = kind === "dolphins" ? "dolphin" : kind; if (!FILES[k] && k !== "glide") return; await prefetch(k === "glide" ? "turtle" : k, lodFor(k)); start(k); if (act) { const { at = 0, ...o } = opts; Object.assign(act, o); act.t0 -= Math.max(0, at - 1); for (let i = 0; i < 20 && act; i++) step(Math.min(0.05, at / 20), {}); } },
    info: () => (act ? { kind: act.kind, state: act.state, pos: act.m.position.toArray(), visible: act.m.visible } : dbgSec ? { none: true, pending, nextAt, clock } : null),
    clear: end,
  };
}
