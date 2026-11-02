// Occasional sea creatures, all built here from simple shapes (own work, CC0). One moment at a time.
export function createCreatures({ THREE, scene, track, wave, bottles, busyBottle, reduceMotion, isMobile }) {
  const V = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a);
  const dbgSec = /[?&]debug=1/.test(window.location.search) ? Number(new URLSearchParams(window.location.search).get("creaturesec")) || 0 : 0;
  const M = (color, o = {}) => track(new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, flatShading: true, ...o }));
  const G = (g) => track(g);
  const sph = (r, w = 10, h = 8) => G(new THREE.SphereGeometry(r, w, h));
  const mesh = (g, m, s, p) => { const o = new THREE.Mesh(g, m); if (s) o.scale.set(...s); if (p) o.position.set(...p); return o; };

  // ---------- models ----------
  const white = M(0xf2f1ec), grey = M(0x9aa3a8), dark = M(0x3b3f44), beakM = M(0xd9a441);
  function gull() {
    const g = new THREE.Group();
    g.add(mesh(sph(0.05), white, [1.9, 0.9, 0.9]), mesh(sph(0.032), white, null, [0.085, 0.035, 0]), mesh(G(new THREE.ConeGeometry(0.009, 0.04, 5)), beakM, null, [0.125, 0.03, 0]));
    g.children[2].rotation.z = -Math.PI / 2;
    g.add(mesh(G(new THREE.ConeGeometry(0.03, 0.07, 4)), grey, [1, 1, 0.4], [-0.11, 0.01, 0])); g.children[3].rotation.z = Math.PI / 2;
    const wing = (side) => { const p = new THREE.Group(); const w = mesh(G(new THREE.BoxGeometry(0.07, 0.006, 0.17)), grey, null, [0, 0, side * 0.085]); const tip = mesh(G(new THREE.BoxGeometry(0.05, 0.005, 0.06)), dark, null, [-0.01, 0, side * 0.19]); p.add(w, tip); p.position.set(0, 0.02, side * 0.03); return p; };
    const wl = wing(1), wr = wing(-1); g.add(wl, wr);
    g.userData.flap = (a) => { wl.rotation.x = -a; wr.rotation.x = a; };
    g.scale.setScalar(1.15);
    return g;
  }
  const shellM = M(0x5d6b4a), skinM = M(0x8a8f6a);
  function turtle() {
    const g = new THREE.Group();
    g.add(mesh(sph(0.16, 12, 8), shellM, [1.25, 0.42, 1]), mesh(sph(0.15, 10, 6), skinM, [1.2, 0.2, 0.95], [0, -0.03, 0]), mesh(sph(0.05), skinM, [1.4, 0.9, 1], [0.24, 0.0, 0]));
    const fl = [];
    [[0.09, 1], [0.09, -1], [-0.12, 1], [-0.12, -1]].forEach(([x, s], i) => { const f = mesh(G(new THREE.BoxGeometry(i < 2 ? 0.16 : 0.08, 0.012, 0.06)), skinM, null, [x, -0.02, s * 0.16]); f.rotation.y = s * (i < 2 ? 0.5 : -0.4); g.add(f); fl.push(f); });
    g.userData.paddle = (a) => fl.forEach((f, i) => { f.rotation.x = (i % 2 ? -1 : 1) * a * (i < 2 ? 1 : 0.5); });
    return g;
  }
  const dolM = M(0x56677a, { roughness: 0.45 }), bellyM = M(0xb9c2c8, { roughness: 0.5 });
  function dolphin() {
    const g = new THREE.Group();
    g.add(mesh(sph(0.3, 12, 8), dolM, [3.4, 0.9, 0.9]), mesh(sph(0.26, 10, 6), bellyM, [3, 0.6, 0.8], [0.05, -0.08, 0]), mesh(G(new THREE.ConeGeometry(0.12, 0.3, 4)), dolM, [1, 1, 0.25], [0, 0.32, 0]));
    g.children[2].rotation.z = -0.5;
    g.add(mesh(G(new THREE.BoxGeometry(0.12, 0.02, 0.5)), dolM, null, [-1.05, 0, 0]), mesh(G(new THREE.ConeGeometry(0.06, 0.35, 5)), dolM, null, [1.15, -0.05, 0]));
    g.children[4].rotation.z = -Math.PI / 2;
    return g;
  }
  const whaleM = M(0x2f3a44, { roughness: 0.6 });
  function whale() { const g = new THREE.Group(); g.add(mesh(sph(3, 14, 8), whaleM, [4, 1, 1.3])); return g; }
  const jellyM = track(new THREE.MeshBasicMaterial({ color: 0xd9a9e6, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const tentM = track(new THREE.LineBasicMaterial({ color: 0xe6c6f0, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  function jelly() {
    const g = new THREE.Group();
    g.add(mesh(G(new THREE.SphereGeometry(0.09, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), jellyM), mesh(sph(0.05, 10, 6), jellyM, [1, 0.6, 1], [0, 0.02, 0]));
    g.scale.setScalar(1.7);
    const pts = []; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; for (let k = 0; k < 6; k++) pts.push(new V(Math.cos(a) * 0.06, -k * 0.045, Math.sin(a) * 0.06), new V(Math.cos(a) * 0.06, -(k + 1) * 0.045, Math.sin(a) * 0.06)); }
    const tg = G(new THREE.BufferGeometry().setFromPoints(pts)); const tl = new THREE.LineSegments(tg, tentM); g.add(tl);
    g.userData.tent = { tg, base: Float32Array.from(tg.attributes.position.array) };
    return g;
  }
  const fishM = M(0xc9d3d8, { metalness: 0.85, roughness: 0.3, flatShading: false });
  const fishGeo = G(new THREE.ConeGeometry(0.025, 0.12, 6)); fishGeo.rotateZ(-Math.PI / 2); fishGeo.scale(1, 1, 0.45);
  const dropM = track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, fog: false })), dropG = sph(0.03, 6, 4);

  // ---------- splash / spout particles ----------
  const parts = [];
  function burst(p, n, up, spread, size = 1) {
    for (let i = 0; i < n; i++) { const d = mesh(dropG, dropM); d.scale.setScalar(size * rnd(0.5, 1.2)); d.position.copy(p); d.userData.v = new V(rnd(-spread, spread), rnd(up * 0.6, up), rnd(-spread, spread)); d.userData.life = rnd(0.6, 1.1); scene.add(d); parts.push(d); }
  }
  function stepParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) { const d = parts[i], u = d.userData; u.life -= dt; u.v.y -= 9.8 * dt * 0.6; d.position.addScaledVector(u.v, dt); if (u.life <= 0) { scene.remove(d); parts.splice(i, 1); } }
  }

  // ---------- moments ----------
  let act = null, nextAt = 6, clock = 0;
  let sceneT = 0;
  const surf = (x, z) => wave(x, z, sceneT).h;
  const end = () => { if (act) { act.roots.forEach((r) => scene.remove(r)); act = null; } };
  const start = (kind, t) => {
    end();
    const a = { kind, t0: t, roots: [], state: "in" };
    if (kind === "gull") {
      const cand = bottles.list.filter((b) => !b.userData.leaving && b !== busyBottle() && b.userData.z < -1.6 && b.userData.z > -4.2 && Math.abs(b.userData.x) < 2.4);
      if (!cand.length) return;
      a.bottle = cand[Math.floor(Math.random() * cand.length)];
      a.m = gull(); a.side = Math.random() < 0.5 ? -1 : 1; a.dur = rnd(7, 10);
      a.from = new V(a.side * 4, 0.95, a.bottle.userData.z - 2.5);
    } else if (kind === "turtle") { a.m = turtle(); a.x = rnd(-1.6, 1.6); a.z = rnd(-3.2, -4.6); a.dur = 7; a.m.rotation.y = rnd(0, 6.28); }
    else if (kind === "dolphins") {
      a.dir = Math.random() < 0.5 ? -1 : 1; a.z = rnd(-11, -15); a.dur = 5.5;
      a.pods = [...Array(isMobile ? 2 : 3)].map((_, i) => ({ m: dolphin(), off: i * 0.45, dz: (i - 1) * 1.6, splashed: [0, 0] }));
      a.pods.forEach((p) => a.roots.push(p.m));
    } else if (kind === "whale") { a.m = whale(); a.x = rnd(-30, 30); a.z = rnd(-50, -65); a.dur = 8; a.spouted = false; }
    else if (kind === "jelly") { a.dur = 14; a.pods = [...Array(isMobile ? 2 : 3)].map(() => ({ m: jelly(), x: rnd(-1.4, 1.4), y: rnd(-1.4, -0.7), z: rnd(-2.2, -3.6), ph: rnd(0, 6) })); a.pods.forEach((p) => a.roots.push(p.m)); }
    else if (kind === "fish") {
      const n = isMobile ? 10 : 18; a.dur = 9; a.n = n; a.dir = Math.random() < 0.5 ? -1 : 1;
      a.m = new THREE.InstancedMesh(fishGeo, fishM, n); a.m.frustumCulled = false; a.off = [...Array(n)].map(() => new V(rnd(-0.35, 0.35), rnd(-0.15, 0.15), rnd(-0.3, 0.3))); a.sc = null;
    } else if (kind === "glide") { a.m = turtle(); a.dur = 11; a.dir = Math.random() < 0.5 ? -1 : 1; a.y = -1.25; a.z = rnd(-2.6, -3.6); }
    if (a.m) a.roots.push(a.m);
    a.roots.forEach((r) => scene.add(r));
    act = a;
  };
  const pickKind = (ctx) => {
    if (reduceMotion) return "gull";
    const w = { gull: 34, turtle: 14, dolphins: 14, whale: isMobile ? 0 : 5, jelly: 13, fish: 13, glide: 7 };
    if (ctx.dusk) { w.dolphins *= 0.6; w.fish *= 0.6; }
    const tot = Object.values(w).reduce((s, v) => s + v, 0); let r = Math.random() * tot;
    for (const [k, v] of Object.entries(w)) if ((r -= v) <= 0) return k;
    return "gull";
  };
  const gap = (ctx) => (dbgSec || rnd(30, 60)) * (dbgSec ? 1 : (ctx.dusk ? 1.5 : 1) * (1 + ctx.storm * 1.5) * (isMobile ? 1.4 : 1));

  const tmp = new V(), q = new THREE.Quaternion(), mtx = new THREE.Matrix4(), sc1 = new V(1, 1, 1), eul = new THREE.Euler();
  function step(dt, t, ctx) {
    clock += dt; stepParts(dt);
    if (!act && clock > nextAt && !ctx.busy) { start(pickKind(ctx), t); nextAt = clock + gap(ctx); }
    if (!act) return;
    const a = act, x = t - a.t0, k = x / a.dur;
    if (k >= 1 && a.state !== "leave") { a.state = "leave"; a.tl = x; }
    if (a.kind === "gull") {
      const b = a.bottle, perch = tmp.copy(b.position); perch.y += 0.09;
      if (reduceMotion) { a.m.position.copy(perch); a.m.userData.flap(0.1); if (a.state === "leave") end(); return; }
      if (a.state === "in") {
        const e = Math.min(1, x / 2.6), ee = 1 - (1 - e) * (1 - e);
        a.m.position.lerpVectors(a.from, perch, ee); a.m.position.y += Math.sin(Math.PI * e) * 0.4;
        a.m.rotation.y = a.side > 0 ? Math.PI : 0; a.m.userData.flap(e < 0.85 ? Math.sin(x * 16) * 0.7 : 0.15);
        if (e >= 1) a.state = "sit";
      } else if (a.state === "sit") {
        a.m.position.copy(perch); a.m.position.y += Math.abs(Math.sin(x * 1.3)) * 0.004; a.m.rotation.y += Math.sin(x * 0.7) * 0.004; a.m.userData.flap(0.12 + (Math.sin(x * 0.9) > 0.97 ? 0.5 : 0));
        if (busyBottle() === b) { a.state = "leave"; a.tl = x; }
      } else {
        const y = x - a.tl; a.m.position.x += a.side * dt * 2.2; a.m.position.y += dt * (1.2 + y); a.m.rotation.y = a.side > 0 ? 0 : Math.PI; a.m.userData.flap(Math.sin(x * 18) * 0.8);
        if (y > 3) end();
      }
    } else if (a.kind === "turtle" || a.kind === "glide") {
      a.m.userData.paddle(Math.sin(x * 2.2) * 0.5);
      if (a.kind === "turtle") {
        const lv = a.state === "leave" ? Math.max(0, 1 - (x - a.tl) / 1.6) : Math.min(1, x / 1.2);
        a.m.position.set(a.x, surf(a.x, a.z) - 0.55 + lv * 0.6, a.z); a.m.rotation.z = (1 - lv) * -0.5;
        if (a.state === "leave" && lv <= 0) end();
      } else {
        a.m.position.set(a.dir * (-3 + k * 6), a.y + Math.sin(x * 0.6) * 0.08, a.z); a.m.rotation.y = a.dir > 0 ? 0 : Math.PI;
        if (a.state === "leave") a.m.position.y -= (x - a.tl) * 0.8;
        if (a.state === "leave" && x - a.tl > 1.5) end();
      }
    } else if (a.kind === "dolphins") {
      a.pods.forEach((p, i) => {
        const u = (x - p.off) / 1.6, jump = Math.floor(u), f = u - jump, xs = a.dir * (-8 + (x - p.off) * 3.2);
        const air = jump >= 0 && jump < 2 && a.state !== "leave";
        p.m.visible = air;
        if (!air) return;
        const y = Math.sin(Math.PI * f) * 1.2 - 0.25;
        p.m.position.set(xs, surf(xs, a.z + p.dz) + y, a.z + p.dz);
        p.m.rotation.set(0, a.dir > 0 ? 0 : Math.PI, Math.cos(Math.PI * f) * 0.9 * (a.dir > 0 ? 1 : 1));
        if (f > 0.85 && p.splashed[jump] !== 1) { p.splashed[jump] = 1; burst(p.m.position, 8, 2.2, 0.8, 4); }
      });
      if (a.state === "leave" && x - a.tl > 0.6) end();
    } else if (a.kind === "whale") {
      const lv = Math.sin(Math.PI * Math.min(1, k)), y = surf(a.x, a.z) - 3.1 + lv * 1.9;
      a.m.position.set(a.x, y, a.z);
      if (!a.spouted && k > 0.3) { a.spouted = true; burst(new V(a.x + 4, y + 2.5, a.z), 26, 7, 1.2, 14); }
      if (k >= 1) end();
    } else if (a.kind === "jelly") {
      const fade = Math.min(1, x / 2) * (a.state === "leave" ? Math.max(0, 1 - (x - a.tl) / 2) : 1);
      jellyM.opacity = 0.7 * fade * (ctx.dusk ? 0.8 : 1); tentM.opacity = 0.45 * fade;
      a.pods.forEach((p) => {
        const pu = 0.5 + 0.5 * Math.sin(x * 2.4 + p.ph);
        p.m.position.set(p.x + Math.sin(x * 0.3 + p.ph) * 0.15, p.y + x * 0.03 + pu * 0.02, p.z); p.m.scale.set(1.7 + pu * 0.3, 1.7 - pu * 0.25, 1.7 + pu * 0.3);
        const { tg, base } = p.m.userData.tent, arr = tg.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) { const dep = -base[i + 1]; arr[i] = base[i] + Math.sin(x * 2 + dep * 14 + p.ph) * dep * 0.25; arr[i + 2] = base[i + 2] + Math.cos(x * 1.7 + dep * 12) * dep * 0.2; }
        tg.attributes.position.needsUpdate = true;
      });
      if (a.state === "leave" && x - a.tl > 2) end();
    } else if (a.kind === "fish") {
      const cx = a.dir * (-3 + k * 6), cy = -1.0 + Math.sin(x * 0.9) * 0.18, cz = -2.8 + Math.sin(x * 0.5) * 0.6;
      const yaw = (a.dir > 0 ? 0 : Math.PI) + Math.sin(x * 0.9) * 0.5;
      for (let i = 0; i < a.n; i++) {
        const o = a.off[i];
        if (a.sc) { o.addScaledVector(a.sc[i], dt); }
        tmp.set(cx, cy, cz).add(o); tmp.y += Math.sin(x * 3 + i) * 0.02;
        eul.set(0, a.sc ? Math.atan2(-a.sc[i].z, a.sc[i].x) : yaw + Math.sin(x * 4 + i) * 0.15, 0); q.setFromEuler(eul);
        a.m.setMatrixAt(i, mtx.compose(tmp, q, sc1));
      }
      a.m.instanceMatrix.needsUpdate = true;
      if (a.state === "leave" && x - a.tl > 1.5) end();
    }
  }

  // Tap: returns the bottle a perched gull sits on (so the bottle still opens), true for other creatures, null if missed.
  function tap(raycaster) {
    if (!act || act.state === "leave") return null;
    if (!raycaster.intersectObjects(act.roots, true).length) return null;
    const a = act;
    a.state = "leave"; a.tl = a.lastX ?? 0;
    if (a.kind === "dolphins") a.pods.forEach((p) => p.m.visible && burst(p.m.position, 12, 2.6, 1, 4));
    if (a.kind === "fish") a.sc = a.off.map((o) => o.clone().normalize().multiplyScalar(rnd(1.5, 3)));
    return a.kind === "gull" ? a.bottle : true;
  }

  return {
    update(dt, t, ctx) { sceneT = t; if (act) act.lastX = clock - act.t0; step(dt, clock + dt, ctx); },
    tap,
    force(kind) { start(kind, clock); },
    info: () => (act ? { kind: act.kind, state: act.state } : null),
    clear: end,
  };
}
