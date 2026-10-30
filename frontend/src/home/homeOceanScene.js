// Faithful port of letters-ocean.html (three r147 globals). Only day & dusk presets are used.
export function createHomeOcean({ THREE, canvas, fadeEl, tipEl, reduceMotion, onPick, onClose }) {
  const isMobile = Math.min(window.innerWidth, window.innerHeight) < 700;
  const SPEED = reduceMotion ? 0.35 : 1.0;
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.42;
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc9b8a6, 0.00045);
  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 20000);
  camera.position.set(0, 2.4, 0);

  const WAVES = [
    [0.28, -0.96, 64, 0.34, 0.0], [-0.70, -0.71, 37, 0.17, 1.7], [0.97, -0.24, 23, 0.08, 4.1], [0.18, 0.98, 96, 0.22, 2.6],
    [-0.45, 0.89, 14, 0.035, 0.9], [0.62, -0.78, 9, 0.018, 3.3], [-0.20, -0.98, 6, 0.010, 5.2],
  ].map(([x, z, L, A, ph]) => { const n = Math.hypot(x, z), k = 2 * Math.PI / L; return { x: x / n, z: z / n, k, A, w: Math.sqrt(9.81 * k), ph }; });

  const sea = { scale: 1, chop: 1, foam: 0, ripple: 0.7 };
  function swell(x, z, t) {
    let h = 0, gx = 0, gz = 0;
    for (const v of WAVES) {
      const a = v.k * (v.x * x + v.z * z) - v.w * t + v.ph;
      h += v.A * Math.sin(a);
      const c = v.A * v.k * Math.cos(a);
      gx += c * v.x; gz += c * v.z;
    }
    return { h: h * sea.scale, gx: gx * sea.scale, gz: gz * sea.scale };
  }
  const glslWaves = WAVES.map((v) =>
    `{ float a = ${v.k.toFixed(6)} * dot(vec2(${v.x.toFixed(6)}, ${v.z.toFixed(6)}), p) - ${v.w.toFixed(6)} * t + ${v.ph.toFixed(4)};
       h += ${v.A.toFixed(5)} * sin(a);
       float c = ${(v.A * v.k).toFixed(6)} * cos(a);
       g += c * vec2(${v.x.toFixed(6)}, ${v.z.toFixed(6)});
       d += ${v.A.toFixed(5)} * cos(a) * vec2(${v.x.toFixed(6)}, ${v.z.toFixed(6)}); }`).join("\n");
  const SWELL_GLSL = `
    uniform float waveScale; uniform float chop; uniform float foamAmt; uniform float rippleTime; uniform float rf0u; uniform float sssAmt; uniform float nearAlpha; uniform vec3 reflTint; uniform float greyAmt; uniform float sparkleAmt;
    float swellH(vec2 p, float t, out vec2 g, out vec2 d) {
      float h = 0.0; g = vec2(0.0); d = vec2(0.0);
      ${glslWaves}
      g *= waveScale; d *= waveScale * chop;
      return h * waveScale;
    }`;

  function makeNormalMap(size) {
    const N = size, H = new Float32Array(N * N), comps = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) {
      let fx = 0, fy = 0;
      while (fx === 0 && fy === 0) {
        const r = 2 + Math.floor(Math.pow(rnd(), 1.4) * 44);
        const ang = (rnd() < 0.7 ? -1.2 + (rnd() - 0.5) * 1.6 : rnd() * Math.PI * 2);
        fx = Math.round(Math.cos(ang) * r); fy = Math.round(Math.sin(ang) * r);
      }
      const f = Math.hypot(fx, fy);
      comps.push({ fx, fy, amp: (0.4 + rnd()) / Math.pow(f, 1.3), ph: rnd() * Math.PI * 2 });
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = 0;
      for (const c of comps) h += c.amp * Math.sin(2 * Math.PI * (c.fx * x + c.fy * y) / N + c.ph);
      H[y * N + x] = h;
    }
    const cv = document.createElement("canvas"); cv.width = cv.height = N;
    const ctx = cv.getContext("2d"), img = ctx.createImageData(N, N);
    const strength = 13.0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const l = H[y * N + ((x - 1 + N) % N)], r = H[y * N + ((x + 1) % N)];
      const d = H[((y - 1 + N) % N) * N + x], u = H[((y + 1) % N) * N + x];
      let nx = (l - r) * strength, ny = (d - u) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * N + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = track(new THREE.CanvasTexture(cv));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  const sun = new THREE.Vector3();
  const sky = new THREE.Sky();
  sky.scale.setScalar(10000);
  scene.add(sky);
  const su = sky.material.uniforms;

  const daySkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(0, 0.45, -0.9).normalize() } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `
      uniform vec3 sunDir; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 top = vec3(0.09, 0.44, 0.67);
        vec3 mid = vec3(0.27, 0.62, 0.79);
        vec3 hor = vec3(0.80, 0.91, 0.92);
        vec3 col = mix(hor, mid, smoothstep(0.0, 0.16, h));
        col = mix(col, top, smoothstep(0.12, 0.75, h));
        float toward = max(dot(normalize(d.xz + 1e-5), normalize(sunDir.xz + 1e-5)), 0.0);
        col += vec3(0.10, 0.08, 0.05) * pow(toward, 6.0) * (1.0 - smoothstep(0.0, 0.28, h));
        float sd = max(dot(d, sunDir), 0.0);
        col += vec3(1.0, 0.98, 0.94) * (pow(sd, 12.0) * 0.22 + pow(sd, 600.0) * 2.0);
        if (h < 0.0) col = mix(hor, vec3(0.35, 0.55, 0.68), smoothstep(0.0, 0.2, -h));
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const daySky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), daySkyMat);
  daySky.visible = false;
  scene.add(daySky);

  const PRESETS = {
    day: { label: "Day", dome: true, elev: 27, az: 180,
      exposure: 0.5, fog: 0xcde6ec, fogDensity: 0.00005, water: 0x0b3d6e, waterGain: 2.05, sunColor: 0xffffff,
      distortion: 2.2, rf0: 0.04, sss: 0.45, clouds: false, rawWater: true, sparkle: 1.0, grey: 0.0,
      reflTint: [0.4, 0.66, 0.92], clarity: 0.86, deep: 0x0a3d62, deepGlow: 0x1d6688,
      light: [0xfffbf2, 3.6], hemi: [0xcfe2f5, 0x1d4a66, 1.7] },
    dusk: { clarity: 0.82, deep: 0x07131d, deepGlow: 0x3a2a36, label: "Dusk", elev: 0.4, az: 190, turbidity: 2.2, rayleigh: 3.2, mie: 0.004, g: 0.9,
      exposure: 0.62, fog: 0x5e4f5e, fogDensity: 0.0005, water: 0x0a1a26, sunColor: 0xffb7a0, distortion: 2.2,
      light: [0xffb8a0, 1.6], hemi: [0xb9a4c2, 0x1c2a36, 1.0] },
  };
  const SEA = {
    day: { scale: 0.8, chop: 2.3, foam: 0.03, ripple: 0.9 },
    dusk: { scale: 0.65, chop: 1.3, foam: 0.0, ripple: 0.6 },
  };

  const segs = isMobile ? 256 : 420;
  const waterGeo = new THREE.PlaneGeometry(2, 2, segs, segs);
  {
    const pa = waterGeo.attributes.position, R = 2600;
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2.3) * R;
    for (let i = 0; i < pa.count; i++) { pa.setX(i, f(pa.getX(i))); pa.setY(i, f(pa.getY(i))); }
    pa.needsUpdate = true; waterGeo.computeBoundingSphere(); waterGeo.computeBoundingBox();
  }
  const water = new THREE.Water(waterGeo, {
    textureWidth: isMobile ? 512 : 1024, textureHeight: isMobile ? 512 : 1024,
    waterNormals: makeNormalMap(256), sunDirection: new THREE.Vector3(0, 0.05, -1).normalize(),
    sunColor: 0xffe2b8, waterColor: 0x0b2733, distortionScale: 2.4, fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 4.6;
  Object.assign(water.material.uniforms, {
    waveScale: { value: 1 }, chop: { value: 1 }, foamAmt: { value: 0 }, rippleTime: { value: 0 },
    rf0u: { value: 0.3 }, sssAmt: { value: 0 }, nearAlpha: { value: 0.85 },
    reflTint: { value: new THREE.Vector3(1, 1, 1) }, greyAmt: { value: 1 }, sparkleAmt: { value: 0 },
  });
  const m = water.material;
  m.vertexShader = m.vertexShader
    .replace("void main() {", SWELL_GLSL + "\nvoid main() {\n  vec2 sg, sd; vec4 wp0 = modelMatrix * vec4(position, 1.0);\n  vec3 pos = position; pos.z += swellH(wp0.xz, time, sg, sd);\n  pos.x += sd.x; pos.y -= sd.y;")
    .replace("mirrorCoord = modelMatrix * vec4( position, 1.0 );", "mirrorCoord = modelMatrix * vec4( pos, 1.0 );")
    .replace("vec4 mvPosition =  modelViewMatrix * vec4( position, 1.0 );", "vec4 mvPosition = modelViewMatrix * vec4( pos, 1.0 );");
  m.fragmentShader = m.fragmentShader
    .replace(/time \//g, "rippleTime /")
    .replace("float rf0 = 0.3;", "float rf0 = rf0u;")
    .replace("vec3( 0.1 ) + reflectionSample * 0.9 + reflectionSample * specularLight", "vec3( 0.1 ) * greyAmt + reflectionSample * 0.9 * reflTint + reflectionSample * specularLight")
    .replace("vec4 getNoise(", SWELL_GLSL + "\nvec4 getNoise(")
    .replace("vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );",
      `vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );
       vec2 sg, sd; float sh = swellH(worldPosition.xz, time, sg, sd);
       float fade = clamp(1.0 - length(eye - worldPosition.xyz) / 1400.0, 0.0, 1.0);
       surfaceNormal = normalize(surfaceNormal + vec3(-sg.x, 0.0, -sg.y) * 1.1 * fade);`)
    .replace("vec3 outgoingLight = albedo;", `
       float crest = smoothstep(0.42, 0.95, sh / (0.86 * waveScale + 0.001));
       float fn = texture2D(normalSampler, worldPosition.xz * 0.09 + vec2(rippleTime * 0.013, -rippleTime * 0.009)).r;
       float fn2 = texture2D(normalSampler, worldPosition.xz * 0.031 - vec2(rippleTime * 0.007, rippleTime * 0.004)).g;
       float foam = crest * smoothstep(0.52, 0.72, fn * 0.6 + fn2 * 0.5) * foamAmt * fade;
       float sssCrest = smoothstep(0.1, 0.9, sh / (0.86 * waveScale + 0.001));
       albedo += vec3(0.02, 0.17, 0.16) * sssCrest * (1.0 - reflectance) * sssAmt * (0.5 + 0.5 * max(0.0, dot(-eyeDirection, sunDirection) + 0.6));
       if (sparkleAmt > 0.0) {
         vec3 gn = normalize(getNoise(worldPosition.xz * size * 3.1).xzy * vec3(4.0, 1.0, 4.0));
         vec3 gn2 = normalize(getNoise(worldPosition.xz * size * 7.3 + 31.0).xzy * vec3(4.5, 1.0, 4.5));
         float gl = pow(max(dot(eyeDirection, reflect(-sunDirection, gn)), 0.0), 240.0)
                  + pow(max(dot(eyeDirection, reflect(-sunDirection, gn2)), 0.0), 420.0);
         vec2 toSun = normalize(sunDirection.xz + 1e-5), look = normalize(-eyeDirection.xz + 1e-5);
         float band = pow(max(dot(look, toSun), 0.0), 40.0);
         albedo += sunColor * gl * sparkleAmt * 3.0 * band * (0.35 + 0.65 * fade);
       }
       albedo = mix(albedo, vec3(0.92, 0.95, 0.97) * (0.55 + 0.45 * sunColor), clamp(foam, 0.0, 0.85));
       vec3 outgoingLight = albedo;`)
    .replace("gl_FragColor = vec4( outgoingLight, alpha );", `
       float clarity = (1.0 - reflectance) * (1.0 - smoothstep(10.0, 70.0, distance));
       float aOut = 1.0 - clarity * (1.0 - nearAlpha);
       gl_FragColor = vec4( outgoingLight, max(aOut, clamp(foam, 0.0, 1.0)) );`);
  m.needsUpdate = true;
  water.material.transparent = true;
  water.material.side = THREE.DoubleSide;
  water.renderOrder = 1;
  scene.add(water);

  const deepMat = new THREE.MeshBasicMaterial({ color: 0x062a44, fog: false, toneMapped: false });
  const deep = new THREE.Mesh(new THREE.CircleGeometry(160, 48), deepMat);
  deep.rotation.x = -Math.PI / 2; deep.position.y = -9;
  scene.add(deep);
  const shaftCv = document.createElement("canvas"); shaftCv.width = 256; shaftCv.height = 256;
  { const g = shaftCv.getContext("2d"), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,255,255,0.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
  const deepGlow = new THREE.Mesh(new THREE.PlaneGeometry(120, 120),
    new THREE.MeshBasicMaterial({ map: track(new THREE.CanvasTexture(shaftCv)), color: 0x2f8fb0, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  deepGlow.rotation.x = -Math.PI / 2; deepGlow.position.set(0, -8.9, -25);
  scene.add(deepGlow);

  const under = createUnder({ THREE, scene, water, SWELL_GLSL, isMobile, track });

  const dirLight = new THREE.DirectionalLight(0xffffff, 2); scene.add(dirLight);
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x333333, 1); scene.add(hemiLight);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = sky.clone(); envScene.add(envSky);
  const envDay = daySky.clone(); envScene.add(envDay);
  let envRT = null, current = null;

  const bottles = createBottles({ THREE, scene, renderer, isMobile, track });

  function applyPreset(key) {
    const p = PRESETS[key]; current = key;
    sky.visible = envSky.visible = !p.dome;
    daySky.visible = envDay.visible = !!p.dome;
    sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - p.elev), THREE.MathUtils.degToRad(p.az));
    if (p.dome) daySkyMat.uniforms.sunDir.value.copy(sun);
    else {
      su.turbidity.value = p.turbidity; su.rayleigh.value = p.rayleigh;
      su.mieCoefficient.value = p.mie; su.mieDirectionalG.value = p.g;
      su.sunPosition.value.copy(sun);
    }
    const lightDir = sun, wu = water.material.uniforms;
    Object.assign(sea, SEA[key]);
    wu.waveScale.value = sea.scale; wu.chop.value = sea.chop; wu.foamAmt.value = sea.foam;
    wu.sunDirection.value.copy(lightDir).normalize();
    wu.sunColor.value.set(p.sunColor);
    wu.waterColor.value.set(p.water).multiplyScalar(p.waterGain || 1);
    wu.rf0u.value = p.rf0 !== undefined ? p.rf0 : 0.3;
    wu.sssAmt.value = p.sss || 0;
    wu.sparkleAmt.value = p.sparkle || 0;
    wu.greyAmt.value = p.grey !== undefined ? p.grey : 1;
    if (p.reflTint) wu.reflTint.value.set(...p.reflTint); else wu.reflTint.value.set(1, 1, 1);
    const wantTone = !p.rawWater;
    if (water.material.toneMapped !== wantTone) { water.material.toneMapped = wantTone; water.material.needsUpdate = true; }
    wu.nearAlpha.value = p.clarity !== undefined ? p.clarity : 0.85;
    deepMat.color.set(p.deep || 0x04121c);
    deepGlow.material.color.set(p.deepGlow || 0x000000);
    under.apply(key);
    wu.distortionScale.value = p.distortion;
    renderer.toneMappingExposure = p.exposure;
    scene.fog.color.set(p.fog); scene.fog.density = p.fogDensity;
    dirLight.color.set(p.light[0]); dirLight.intensity = p.light[1];
    dirLight.position.copy(lightDir).multiplyScalar(100);
    hemiLight.color.set(p.hemi[0]); hemiLight.groundColor.set(p.hemi[1]); hemiLight.intensity = p.hemi[2];
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene);
    scene.environment = envRT.texture;
  }

  let switching = false, switchTimer = 0;
  function switchTo(k) {
    if (!PRESETS[k] || k === current || switching) return;
    if (reduceMotion || current === null) { applyPreset(k); return; }
    switching = true; fadeEl.classList.add("on");
    switchTimer = setTimeout(() => { applyPreset(k); fadeEl.classList.remove("on"); switchTimer = setTimeout(() => (switching = false), 560); }, 560);
  }

  let underOn = false;
  const aboveOnly = [sky, daySky, water, deep, deepGlow];
  const vis = [];
  let aboveFog = null;
  function setUnder(on) {
    if (on) {
      vis.length = 0;
      for (const o of aboveOnly) { vis.push(o.visible); o.visible = false; }
      under.show(true);
      for (const b of bottles.list) b.userData.clip.constant = b.userData.surf;
      aboveFog = scene.fog; scene.fog = under.fog;
    } else {
      aboveOnly.forEach((o, i) => (o.visible = vis[i]));
      under.show(false);
      for (const b of bottles.list) b.userData.clip.constant = 1e6;
      scene.fog = aboveFog;
    }
  }
  const UNDER_FRAC = 0.25, EYE = 0.9;
  const PITCH = -Math.atan(0.1 * Math.tan(THREE.MathUtils.degToRad(52 / 2)));
  const camUnder = new THREE.PerspectiveCamera(20, 1, 0.1, 400);
  function sizeUnder() {
    const W = window.innerWidth, H = window.innerHeight;
    camUnder.fov = camera.fov; camUnder.aspect = camera.aspect; camUnder.near = 0.05; camUnder.far = 400;
    camUnder.setViewOffset(W, H, 0, H * (1 - UNDER_FRAC), W, H * UNDER_FRAC);
    camUnder.updateProjectionMatrix();
  }
  sizeUnder();

  // ---------- Interaction ----------
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const look = { x: 0, y: 0 }, lookTarget = { x: 0, y: 0 };
  let active = null, hovered = null;
  const pick = (b) => {
    if (active || !b) return;
    active = b; hovered = null; tipEl.classList.remove("on"); canvas.style.cursor = "default";
    if (!reduceMotion) b.userData.pickTo = 1;
    onPick(bottles.list.indexOf(b), reduceMotion ? 0 : 1150);
  };
  const release = () => {
    if (active) { active.userData.pickTo = 0; active.userData.read = true; active = null; }
  };
  function hit(e) {
    const W = window.innerWidth, H = window.innerHeight, split = H * (1 - UNDER_FRAC);
    pointer.x = (e.clientX / W) * 2 - 1;
    if (underOn && e.clientY > split) {
      pointer.y = -((e.clientY - split) / (H * UNDER_FRAC)) * 2 + 1;
      raycaster.setFromCamera(pointer, camUnder);
    } else {
      pointer.y = -(e.clientY / H) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    }
    const hits = raycaster.intersectObjects(bottles.list, true);
    if (!hits.length) return null;
    let o = hits[0].object; while (o && !bottles.list.includes(o)) o = o.parent;
    return o;
  }
  const onMove = (e) => {
    lookTarget.x = (e.clientX / window.innerWidth - 0.5);
    lookTarget.y = (e.clientY / window.innerHeight - 0.5);
    hovered = active ? null : hit(e);
    canvas.style.cursor = hovered ? "pointer" : "default";
    tipEl.classList.toggle("on", !!hovered);
    if (hovered) tipEl.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
  };
  const onClick = (e) => { if (active) { onClose(); return; } const b = hit(e); if (b) pick(b); };
  const onLeave = () => { hovered = null; tipEl.classList.remove("on"); };
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight); sizeUnder();
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("pointerleave", onLeave);
  window.addEventListener("resize", onResize);

  // ---------- Loop ----------
  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3(), upV = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();
  const qFace = new THREE.Quaternion(), qTwist = new THREE.Quaternion(), qRoll = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0), tn = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  let t = 0, rippleT = 0, raf = 0;
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    t += dt * SPEED;
    water.material.uniforms.time.value = t;
    rippleT += dt * SPEED * sea.ripple;
    water.material.uniforms.rippleTime.value = rippleT;

    for (const b of bottles.list) {
      const u = b.userData;
      const wander = Math.sin(t * 0.045 * (0.6 + u.drift * 2) + u.phase) * u.range;
      const x = u.x + Math.cos(u.driftDir) * wander;
      const z = u.z + Math.sin(u.driftDir) * wander;
      const s = swell(x, z, t);
      const tgt = s.h - u.sink;
      if (u.y === null) u.y = tgt;
      const k = 14, c = 3.2, st = Math.min(dt * SPEED, 0.04);
      u.vy += ((tgt - u.y) * k - u.vy * c) * st;
      u.y += u.vy * st;
      b.position.set(x, u.y, z);
      u.surf = s.h;
      tn.set(-s.gx, 1, -s.gz).normalize();
      u.nrm.lerp(tn, 1 - Math.exp(-st * 2.2)).normalize();
      q.setFromUnitVectors(up, u.nrm);
      const yaw = u.yaw + 0.12 * Math.sin(t * 0.13 + u.phase) + t * 0.01 * (u.phase > 5 ? 1 : -1);
      qYaw.setFromAxisAngle(up, yaw);
      qRoll.setFromAxisAngle(xAxis, 0.06 * Math.sin(t * 0.8 + u.phase) + 0.02 * Math.sin(t * 1.9 + u.phase * 3));
      b.quaternion.copy(q).multiply(qYaw).multiply(qRoll);
      u.g.rotation.z = u.tilt0 + 0.035 * Math.sin(t * 0.6 + u.phase * 2);

      u.hov += ((hovered === b ? 1 : 0) - u.hov) * Math.min(1, dt * 8);
      if (u.hov > 0.001) {
        b.position.y += 0.06 * u.hov;
        u.body.material.envMapIntensity = u.baseEnv * (1 + 0.9 * u.hov);
      }
      u.pick += Math.sign(u.pickTo - u.pick) * Math.min(Math.abs(u.pickTo - u.pick), dt * (u.pickTo ? 0.95 : 0.7));
      if (u.pick > 0.0005) {
        const e = u.pick < 0.5 ? 4 * u.pick ** 3 : 1 - Math.pow(-2 * u.pick + 2, 3) / 2;
        camera.getWorldDirection(fwd);
        upV.set(0, 1, 0).applyQuaternion(camera.quaternion);
        target.copy(camera.position).addScaledVector(fwd, 1.55).addScaledVector(upV, 0.16);
        from.copy(b.position);
        b.position.lerpVectors(from, target, e);
        b.position.y += Math.sin(Math.PI * e) * 0.35;
        qFace.copy(camera.quaternion).multiply(qTwist.setFromAxisAngle(xAxis, Math.sin(t * 0.8) * 0.08 + 0.15));
        b.quaternion.slerp(qFace, e);
        u.g.rotation.z = THREE.MathUtils.lerp(u.g.rotation.z, Math.PI / 2, e);
        const cc = THREE.MathUtils.clamp((u.pick - 0.7) / 0.3, 0, 1);
        u.cork.position.y = u.corkY + 0.09 * cc;
        u.cork.rotation.y = cc * 2.4;
      } else if (u.cork.position.y !== u.corkY) { u.cork.position.y = u.corkY; u.cork.rotation.y = 0; }
    }

    look.x += (lookTarget.x - look.x) * 0.03;
    look.y += (lookTarget.y - look.y) * 0.03;
    const cs = swell(0, 0, t);
    camera.position.set(0, cs.h * 0.7 + (underOn ? EYE : 1.0), 0);
    camera.rotation.order = "YXZ";
    camera.rotation.y = -look.x * 0.2;
    camera.rotation.x = (underOn ? PITCH : -0.04) - look.y * 0.03 + cs.gz * 0.3;
    camera.rotation.z = cs.gx * 0.22;

    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    renderer.render(scene, camera);

    if (underOn) {
      camUnder.position.copy(camera.position);
      camUnder.rotation.order = "YXZ";
      camUnder.rotation.copy(camera.rotation);
      under.update(t, Math.min(dt * SPEED, 0.05), camUnder, swell);
      setUnder(true);
      const H = window.innerHeight, sh = Math.ceil(H * UNDER_FRAC);
      renderer.setViewport(0, 0, window.innerWidth, sh);
      renderer.setScissor(0, 0, window.innerWidth, sh);
      renderer.setScissorTest(true);
      renderer.render(scene, camUnder);
      setUnder(false);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return {
    count: bottles.list.length,
    switchTo,
    setUnderwater(on) { underOn = on; },
    pickIndex(i) { pick(bottles.list[i]); },
    pickNearest() { pick(bottles.list.slice().sort((a, b) => a.position.length() - b.position.length())[0]); },
    release,
    dispose() {
      cancelAnimationFrame(raf); clearTimeout(switchTimer);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      const seen = new Set();
      const drop = (o) => { if (o && !seen.has(o)) { seen.add(o); o.dispose?.(); } };
      [scene, envScene].forEach((s) => s.traverse((o) => {
        drop(o.geometry);
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => {
          if (!mt) return;
          Object.values(mt).forEach((v) => v?.isTexture && drop(v));
          Object.values(mt.uniforms || {}).forEach((u) => (u?.value?.isTexture || u?.value?.isWebGLRenderTarget) && drop(u.value));
          drop(mt);
        });
      }));
      disposables.forEach(drop);
      water.material.uniforms.mirrorSampler?.value?.dispose?.();
      envRT?.dispose(); pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}

function createUnder({ THREE, scene, water, SWELL_GLSL, isMobile, track }) {
  const underFog = new THREE.FogExp2(0x0b5480, 0.045);
  const wuS = water.material.uniforms;
  const underGeo = new THREE.PlaneGeometry(2, 2, isMobile ? 160 : 240, isMobile ? 160 : 240);
  {
    const pa = underGeo.attributes.position, R = 420;
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 2.0) * R;
    for (let i = 0; i < pa.count; i++) { pa.setX(i, f(pa.getX(i))); pa.setY(i, f(pa.getY(i))); }
    pa.needsUpdate = true; underGeo.computeBoundingSphere();
  }
  const underSurfMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, fog: false,
    uniforms: {
      time: wuS.time, waveScale: wuS.waveScale, chop: wuS.chop, rippleTime: wuS.rippleTime,
      normalSampler: wuS.normalSampler, size: wuS.size,
      shallow: { value: new THREE.Color(0x2a9cc4) }, deepC: { value: new THREE.Color(0x04304f) },
      windowC: { value: new THREE.Color(0xbfe8f2) }, fogC: { value: new THREE.Color(0x0b5480) }, fogD: { value: 0.045 },
    },
    vertexShader: SWELL_GLSL + `
      uniform float time; varying vec3 vWorld;
      void main(){
        vec4 w0 = modelMatrix * vec4(position, 1.0);
        vec2 sg, sd; vec3 p = position;
        p.z += swellH(w0.xz, time, sg, sd); p.x += sd.x; p.y -= sd.y;
        vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: SWELL_GLSL + `
      uniform float time; uniform sampler2D normalSampler; uniform float size;
      uniform vec3 shallow; uniform vec3 deepC; uniform vec3 windowC; uniform vec3 fogC; uniform float fogD;
      varying vec3 vWorld;
      void main(){
        vec2 uv = vWorld.xz * size;
        vec3 nn = (texture2D(normalSampler, uv / 103.0 + vec2(rippleTime / 17.0, rippleTime / 29.0)).xzy
                 + texture2D(normalSampler, uv / 107.0 - vec2(rippleTime / -19.0, rippleTime / 31.0)).xzy) - 1.0;
        vec2 sg, sd; swellH(vWorld.xz, time, sg, sd);
        vec3 n = normalize(vec3(nn.x * 1.4 - sg.x * 2.0, 1.0, nn.z * 1.4 - sg.y * 2.0));
        vec3 v = normalize(vWorld - cameraPosition);
        float c = dot(v, n);
        float win = smoothstep(0.6, 0.74, c);
        vec3 tir = mix(deepC, shallow, 0.55) * (0.85 + 0.5 * clamp(nn.y, 0.0, 1.0));
        vec3 col = mix(tir, windowC, win);
        float rip = pow(clamp(1.0 - abs(nn.x + nn.z) * 1.3, 0.0, 1.0), 7.0);
        col += shallow * rip * 0.45;
        float dist = length(vWorld - cameraPosition);
        float f = 1.0 - exp(-pow(fogD * dist, 2.0));
        gl_FragColor = vec4(mix(col, fogC, f), 1.0);
      }`,
  });
  const underSurf = new THREE.Mesh(underGeo, underSurfMat);
  underSurf.rotation.x = -Math.PI / 2; underSurf.visible = false;
  scene.add(underSurf);

  const underDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { shallow: underSurfMat.uniforms.shallow, deepC: underSurfMat.uniforms.deepC, fogC: underSurfMat.uniforms.fogC,
      time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 0.5, -1) }, rayC: { value: new THREE.Color(0x9fe6f5) }, rayA: { value: 0.6 },
      topY: { value: -0.27 }, botY: { value: -0.49 } },
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform vec3 shallow; uniform vec3 deepC; uniform vec3 fogC; uniform float time; uniform vec3 sunDir;
      uniform vec3 rayC; uniform float rayA; uniform float topY; uniform float botY; varying vec3 vDir;
      float caust(vec2 p, float t){
        float v = abs(sin(p.x * 1.7 + t * 0.9 + sin(p.y * 1.3 + t)));
        v += abs(sin(p.y * 1.9 - t * 0.7 + sin(p.x * 1.1 - t * 0.8)));
        v += abs(sin((p.x + p.y) * 1.2 + t * 0.5));
        return pow(clamp(1.0 - v / 3.0, 0.0, 1.0), 5.0);
      }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        float k = clamp((h - botY) / (topY - botY), 0.0, 1.0);
        vec3 col = mix(deepC, fogC, smoothstep(0.0, 0.6, k));
        col = mix(col, shallow, smoothstep(0.55, 1.0, k));
        col += shallow * 0.5 * smoothstep(0.86, 1.0, k);
        float a = atan(d.x, -d.z);
        float toward = max(dot(normalize(d.xz + 1e-5), normalize(sunDir.xz + 1e-5)), 0.0);
        float b1 = pow(0.5 + 0.5 * sin(a * 21.0 + time * 0.22 + sin(a * 7.0 + time * 0.13) * 1.7), 4.0);
        float b2 = pow(0.5 + 0.5 * sin(a * 47.0 - time * 0.31 + sin(a * 13.0 - time * 0.2)), 6.0);
        float beams = (b1 * 0.65 + b2 * 0.35) * (0.45 + 0.55 * toward) * smoothstep(0.05, 0.9, k);
        col += rayC * beams * rayA * 0.55;
        col += shallow * caust(vec2(a * 9.0, h * 55.0), time * 0.8) * 0.35 * smoothstep(0.7, 1.0, k);
        gl_FragColor = vec4(col, 1.0); }`,
  });
  const underDome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), underDomeMat);
  underDome.visible = false; scene.add(underDome);

  let sr = 11; const rr = () => (sr = (sr * 16807) % 2147483647) / 2147483647;
  const snowN = isMobile ? 260 : 520, snowPos = new Float32Array(snowN * 3);
  for (let i = 0; i < snowN; i++) { snowPos[i * 3] = -22 + rr() * 50; snowPos[i * 3 + 1] = -9 + rr() * 8.5; snowPos[i * 3 + 2] = -(1 + rr() * 42); }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xbcd6de, size: 0.022, transparent: true, opacity: 0.3, depthWrite: false }));
  snow.visible = false; scene.add(snow);

  const bubCv = document.createElement("canvas"); bubCv.width = bubCv.height = 64;
  { const g = bubCv.getContext("2d");
    const gr = g.createRadialGradient(26, 24, 2, 32, 32, 30);
    gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.35, "rgba(255,255,255,0.12)");
    gr.addColorStop(0.8, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); }
  const bubN = isMobile ? 90 : 180, bubPos = new Float32Array(bubN * 3), bubV = new Float32Array(bubN);
  for (let i = 0; i < bubN; i++) {
    bubPos[i * 3] = -6 + rr() * 16; bubPos[i * 3 + 1] = -0.3 - rr() * 4; bubPos[i * 3 + 2] = -(2 + rr() * 10);
    bubV[i] = 0.15 + rr() * 0.35;
  }
  const bubGeo = new THREE.BufferGeometry(); bubGeo.setAttribute("position", new THREE.BufferAttribute(bubPos, 3));
  const bubbleMat = new THREE.PointsMaterial({ map: track(new THREE.CanvasTexture(bubCv)), size: 0.035, transparent: true, opacity: 0.55, depthWrite: false });
  const bubbles = new THREE.Points(bubGeo, bubbleMat); bubbles.visible = false; scene.add(bubbles);

  const fishN = isMobile ? 18 : 32;
  const fishGeo = new THREE.SphereGeometry(0.5, 10, 6); fishGeo.scale(0.06, 0.07, 0.24);
  const fishMat = new THREE.MeshStandardMaterial({ color: 0x2f5566, roughness: 0.5, metalness: 0.35 });
  const fish = new THREE.InstancedMesh(fishGeo, fishMat, fishN); fish.visible = false; scene.add(fish);
  const fishOff = []; for (let i = 0; i < fishN; i++) fishOff.push([(rr() - 0.5) * 2.2, (rr() - 0.5) * 0.9, (rr() - 0.5) * 2.2, rr() * 6]);
  const fm = new THREE.Object3D();

  const UNDER = {
    day: { shallow: 0x2a8fb6, deep: 0x03253f, win: 0xbfe8f2, fog: 0x0a4a70, d: 0.085, ray: 0x7fd8f0, rayA: 0.07 },
    dusk: { shallow: 0x3a3a52, deep: 0x050c14, win: 0xc89aa0, fog: 0x151e2c, d: 0.095, ray: 0x8a6a80, rayA: 0.03 },
  };
  return {
    fog: underFog,
    apply(key) {
      const u = UNDER[key] || UNDER.day, U = underSurfMat.uniforms;
      U.shallow.value.set(u.shallow); U.deepC.value.set(u.deep); U.windowC.value.set(u.win);
      U.fogC.value.set(u.fog); U.fogD.value = u.d;
      underFog.color.set(u.fog); underFog.density = u.d;
      underDomeMat.uniforms.rayC.value.set(u.ray); underDomeMat.uniforms.rayA.value = u.rayA * 6.0;
      bubbleMat.opacity = 0.55;
      fishMat.color.set(key === "day" ? 0x2f5566 : 0x0f1c26);
    },
    show(on) {
      underDome.visible = snow.visible = bubbles.visible = fish.visible = on;
      if (!on) underSurf.visible = false;
    },
    update(t, dt, camUnder) {
      underDome.position.copy(camUnder.position);
      snow.position.y = Math.sin(t * 0.1) * 0.3; snow.position.x = (t * 0.05) % 2;
      underDomeMat.uniforms.time.value = t;
      underDomeMat.uniforms.sunDir.value.copy(water.material.uniforms.sunDirection.value);
      for (let i = 0; i < bubN; i++) {
        bubPos[i * 3 + 1] += bubV[i] * dt; bubPos[i * 3] += Math.sin(t * 2 + i) * 0.002;
        if (bubPos[i * 3 + 1] > -0.05) bubPos[i * 3 + 1] = -3 - rr() * 2;
      }
      bubGeo.attributes.position.needsUpdate = true;
      const cx = Math.sin(t * 0.05) * 9 + 4, cz = -15 + Math.cos(t * 0.05) * 5, cy = -3.2 + Math.sin(t * 0.13) * 0.5;
      const heading = Math.atan2(Math.cos(t * 0.05) * 0.45, -Math.sin(t * 0.05) * 0.25);
      for (let i = 0; i < fishN; i++) {
        const o = fishOff[i];
        fm.position.set(cx + o[0] + Math.sin(t * 0.6 + o[3]) * 0.25, cy + o[1] + Math.sin(t * 0.9 + o[3]) * 0.1, cz + o[2]);
        fm.rotation.set(0, heading + Math.sin(t * 5 + o[3]) * 0.12, 0);
        fm.updateMatrix(); fish.setMatrixAt(i, fm.matrix);
      }
      fish.instanceMatrix.needsUpdate = true;
    },
  };
}

function createBottles({ THREE, scene, renderer, isMobile, track }) {
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = track(new THREE.CanvasTexture(c));
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  let sn = 3; const rn = () => (sn = (sn * 16807) % 2147483647) / 2147483647;
  const paperTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#e9dcbf"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(120,90,50,${rn() * 0.06})`; g.fillRect(rn() * w, rn() * h, 2 + rn() * 6, 1 + rn() * 3); }
    g.strokeStyle = "rgba(40,35,60,0.45)"; g.lineWidth = 1.4;
    for (let y = 30; y < h - 20; y += 18) {
      g.beginPath(); let x = 20 + rn() * 10; g.moveTo(x, y);
      while (x < w - 30) { x += 3 + rn() * 5; g.lineTo(x, y + Math.sin(x * 0.7) * 2 + (rn() - 0.5) * 2); if (rn() < 0.06) { x += 8; g.moveTo(x, y); } }
      g.stroke();
    }
    const eg = g.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, "rgba(110,75,35,0.35)"); eg.addColorStop(0.12, "rgba(110,75,35,0)");
    eg.addColorStop(0.88, "rgba(110,75,35,0)"); eg.addColorStop(1, "rgba(110,75,35,0.35)");
    g.fillStyle = eg; g.fillRect(0, 0, w, h);
  });
  const corkTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#a5784a"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = rn(); g.fillStyle = v < 0.5 ? `rgba(70,42,20,${0.25 + rn() * 0.4})` : `rgba(210,170,120,${0.15 + rn() * 0.25})`;
      g.beginPath(); g.ellipse(rn() * w, rn() * h, 0.6 + rn() * 2.2, 0.4 + rn() * 1.4, rn() * 3, 0, 7); g.fill();
    }
  }, true);
  const twineTex = canvasTex(64, 16, (g, w, h) => {
    g.fillStyle = "#8f7149"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(60,44,24,0.7)"; g.lineWidth = 2;
    for (let x = -h; x < w; x += 6) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  }, true);

  const prof = [];
  const P = (r, y) => prof.push(new THREE.Vector2(r, y));
  P(0.0, 0.016); P(0.03, 0.012); P(0.055, 0.005); P(0.072, 0.0); P(0.083, 0.004); P(0.0875, 0.014);
  P(0.088, 0.03); P(0.088, 0.19);
  for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; P(0.028 + 0.06 * Math.cos(a), 0.19 + 0.085 * Math.sin(a)); }
  P(0.027, 0.30); P(0.026, 0.385); P(0.031, 0.389); P(0.032, 0.396); P(0.031, 0.404); P(0.026, 0.407);
  const bottleGeo = track(new THREE.LatheGeometry(prof, 64));
  bottleGeo.translate(0, -0.2, 0);

  const glassBase = {
    color: 0xffffff, metalness: 0, roughness: 0.035, transmission: 1, thickness: 0.012, ior: 1.52,
    specularIntensity: 1, clearcoat: 0.4, clearcoatRoughness: 0.08, envMapIntensity: 1.25, side: THREE.FrontSide,
  };
  const glassClear = new THREE.MeshPhysicalMaterial({ ...glassBase, attenuationColor: new THREE.Color(0xd8efe6), attenuationDistance: 0.35 });
  const glassGreen = new THREE.MeshPhysicalMaterial({ ...glassBase, attenuationColor: new THREE.Color(0x4f8a5c), attenuationDistance: 0.06, thickness: 0.02 });
  const glassAmber = new THREE.MeshPhysicalMaterial({ ...glassBase, attenuationColor: new THREE.Color(0x9a5a22), attenuationDistance: 0.06, thickness: 0.02 });

  const corkGeo = track(new THREE.CylinderGeometry(0.0255, 0.0225, 0.046, 28)); corkGeo.translate(0, 0.207, 0);
  const corkMat = new THREE.MeshStandardMaterial({ map: corkTex, bumpMap: corkTex, bumpScale: 0.002, roughness: 0.95 });
  const paperGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.165, 40, 1, true)); paperGeo.translate(0, -0.075, 0);
  const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, color: 0xc9bb98, roughness: 0.95, side: THREE.DoubleSide });
  const paperEndGeo = track(new THREE.RingGeometry(0.004, 0.034, 40, 3));
  const paperEndMat = new THREE.MeshStandardMaterial({ color: 0xa99a78, roughness: 0.98, side: THREE.DoubleSide });
  const twineGeo = track(new THREE.TorusGeometry(0.0346, 0.0011, 6, 40)); twineGeo.rotateX(Math.PI / 2); twineGeo.translate(0, -0.07, 0);
  const twineMat = new THREE.MeshStandardMaterial({ map: twineTex, roughness: 1 });
  [glassClear, glassGreen, glassAmber, corkMat, paperMat, paperEndMat, twineMat].forEach(track);

  const list = [];
  let s2 = 42;
  const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647;
  const GRID = [];
  {
    const S = 1.35, half = THREE.MathUtils.degToRad(isMobile ? 17 : 46), dMin = 1.3, dMax = 12;
    for (let gz = -dMin; gz > -dMax; gz -= S) for (let gx = -dMax; gx < dMax; gx += S) {
      const x = gx + (Math.random() - 0.5) * S * 0.8, z = gz - (Math.random() - 0.5) * S * 0.8;
      const d = Math.hypot(x, z), a = Math.atan2(x, -z);
      if (d >= dMin && d <= dMax && Math.abs(a) <= half) GRID.push([d, THREE.MathUtils.radToDeg(a)]);
    }
    GRID.sort((p, q) => p[0] - q[0]);
  }
  const liteBase = { color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false,
    specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.6, side: THREE.FrontSide };
  const liteClear = track(new THREE.MeshPhysicalMaterial(liteBase));
  const liteGreen = track(new THREE.MeshPhysicalMaterial({ ...liteBase, color: 0xb4d8bc, opacity: 0.34 }));
  const liteAmber = track(new THREE.MeshPhysicalMaterial({ ...liteBase, color: 0xd0a26c, opacity: 0.4 }));
  const hitGeo = track(new THREE.BoxGeometry(0.26, 0.5, 0.26));
  const hitMat = track(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  for (let i = 0; i < GRID.length; i++) {
    const [dist, angDeg] = GRID[i];
    const lite = dist > 4;
    const g = new THREE.Group();
    const roll = r2();
    const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
    const withClip = (mtl) => { const c = mtl.clone(); c.clippingPlanes = [clip]; return c; };
    const glassM = lite ? (roll < 0.6 ? liteClear : roll < 0.85 ? liteGreen : liteAmber) : (roll < 0.6 ? glassClear : roll < 0.85 ? glassGreen : glassAmber);
    const body = new THREE.Mesh(bottleGeo, withClip(glassM));
    if (lite) body.renderOrder = 2;
    const cork = new THREE.Mesh(corkGeo, withClip(corkMat));
    const paper = new THREE.Mesh(paperGeo, withClip(paperMat));
    paper.rotation.y = r2() * 6.28;
    if (lite) g.add(paper, cork, body);
    else {
      const endA = new THREE.Mesh(paperEndGeo, withClip(paperEndMat)); endA.rotation.x = Math.PI / 2; endA.position.y = 0.0075;
      const endB = endA.clone(); endB.position.y = -0.1575;
      const twine = new THREE.Mesh(twineGeo, withClip(twineMat));
      g.add(paper, endA, endB, twine, cork, body);
    }
    const inner = new THREE.Group(); inner.add(g);
    g.add(new THREE.Mesh(hitGeo, hitMat));
    g.rotation.z = Math.PI / 2 - (0.06 + r2() * 0.16);
    const scale = 1.5 + r2() * 0.35;
    inner.scale.setScalar(scale);
    const ang = THREE.MathUtils.degToRad(angDeg);
    inner.userData = {
      clip, surf: 0, tilt0: g.rotation.z, body, cork, corkY: cork.position.y,
      hov: 0, pick: 0, pickTo: 0, read: false, baseEnv: body.material.envMapIntensity,
      g, y: null, vy: 0, nrm: new THREE.Vector3(0, 1, 0),
      x: Math.sin(ang) * dist, z: -Math.cos(ang) * dist,
      yaw: r2() * Math.PI * 2, drift: 0.12 + r2() * 0.2, driftDir: r2() * Math.PI * 2,
      range: 0.5, sink: 0.012 * scale, phase: r2() * 10,
    };
    scene.add(inner);
    list.push(inner);
  }
  return { list };
}
