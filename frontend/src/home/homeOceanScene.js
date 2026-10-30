// Over-under ocean (three r147 globals): sky above, underwater below; day, dusk & night via a clickable sun/moon.
export function createHomeOcean({ THREE, canvas, tipEl, reduceMotion, mode: mode0 = "home", canPick, onPick, onSound, onProgress, onClosed, onScene }) {
  const isMobile = Math.min(window.innerWidth, window.innerHeight) < 700;
  let light = window.innerWidth < 768 || (navigator.hardwareConcurrency || 8) <= 4;
  const SPEED = reduceMotion ? 0.35 : 1.0;
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, light ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.42;
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xc9b8a6, 0.00045);
  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.05, 20000);
  camera.position.set(0, 0.35, 0);
  const SPLIT = 0.28;
  const clipU = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);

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

  const CU = () => ({ value: new THREE.Color() });
  const DIR_VS = "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }";
  const daySkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
    uniforms: { sunDir: { value: new THREE.Vector3(0, 0.45, -0.9).normalize() }, opacity: { value: 1 }, glow: { value: 1 },
      cTop: CU(), cMid: CU(), cHor: CU(), discR: { value: 0.03 }, discI: { value: 2 }, glowI: { value: 0.22 } },
    vertexShader: DIR_VS,
    fragmentShader: `
      uniform vec3 sunDir, cTop, cMid, cHor; uniform float opacity, glow, discR, discI, glowI; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(cHor, cMid, smoothstep(0.0, 0.16, h));
        col = mix(col, cTop, smoothstep(0.12, 0.75, h));
        float toward = max(dot(normalize(d.xz + 1e-5), normalize(sunDir.xz + 1e-5)), 0.0);
        col += cHor * 0.12 * pow(toward, 6.0) * (1.0 - smoothstep(0.0, 0.28, h));
        float sd = clamp(dot(d, sunDir), 0.0, 1.0);
        float disc = 1.0 - smoothstep(discR * 0.55, discR, acos(sd));
        col += vec3(1.0, 0.98, 0.94) * ((pow(sd, 12.0) + pow(sd, 90.0) * 0.6) * glowI * glow + disc * discI);
        if (h < 0.0) col = mix(cHor, cMid * 0.7, smoothstep(0.0, 0.2, -h));
        gl_FragColor = vec4(col, opacity);
      }`,
  });
  const daySky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), daySkyMat);
  daySky.visible = false; daySky.renderOrder = -1; sky.renderOrder = -2;
  scene.add(daySky);

  // clouds, far islands and stars layered over both skies
  const overlayMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
    uniforms: { time: { value: 0 }, cloudAmt: { value: 0 }, starAmt: { value: 0 }, islandAmt: { value: 0 }, cloudCol: CU(), cloudShade: CU(), islandCol: CU(), drift: { value: reduceMotion ? 0.3 : 1 } },
    vertexShader: DIR_VS,
    fragmentShader: `
      uniform float time, cloudAmt, starAmt, islandAmt, drift; uniform vec3 cloudCol, cloudShade, islandCol; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 rgb = vec3(0.0); float a = 0.0;
        if (starAmt > 0.0 && d.y > 0.0) {
          vec2 sp = vec2(atan(d.x, d.z), asin(d.y)) * 260.0, cell = floor(sp);
          float h = hash(cell), r = length(fract(sp) - 0.5);
          float st = step(0.993, h) * smoothstep(0.32, 0.0, r) * (0.65 + 0.35 * sin(time * 1.7 + h * 60.0)) * smoothstep(0.03, 0.3, d.y) * starAmt;
          rgb = vec3(0.86, 0.9, 1.0); a = st;
        }
        if (cloudAmt > 0.0 && d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.1) * 1.1 + vec2(time * 0.006, time * 0.002) * drift;
          float n = mix(fbm(p * 1.4), fbm(p * 1.4 + vec2(3.1, 1.7)), 0.5 + 0.5 * sin(time * 0.012 * drift));
          float c = smoothstep(0.52, 0.8, n) * smoothstep(0.0, 0.14, d.y) * cloudAmt;
          if (c > a) rgb = mix(cloudShade, cloudCol, smoothstep(0.55, 0.9, n));
          a = max(a, c);
        }
        float az = atan(d.x, -d.z);
        float hA = 0.012 * pow(max(0.0, 1.0 - abs(az + 0.62) / 0.3), 1.4) * (0.75 + 0.25 * noise(vec2(az * 38.0, 1.0)));
        float hB = 0.008 * pow(max(0.0, 1.0 - abs(az - 0.78) / 0.22), 1.2) * (0.7 + 0.3 * noise(vec2(az * 52.0, 4.0)));
        float isl = step(-0.003, d.y) * step(d.y, max(hA, hB)) * islandAmt;
        if (isl > 0.0) { rgb = mix(rgb, islandCol, isl / max(isl, a)); a = max(a, isl); }
        gl_FragColor = vec4(rgb, a);
      }`,
  });
  const overlay = new THREE.Mesh(new THREE.SphereGeometry(8500, 48, 24), overlayMat);
  overlay.renderOrder = -0.5;
  scene.add(overlay);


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
    .replace("void main() {", SWELL_GLSL + "\nvoid main() {\n  vec2 sg, sd; vec4 wp0 = modelMatrix * vec4(position, 1.0);\n  vec3 pos = position; pos.z += swellH(wp0.xz, time, sg, sd);")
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
  const mirrorRender = water.onBeforeRender;
  water.onBeforeRender = (...args) => {
    const b = seq && !reduceMotion ? seq.b : null, sc = b?.userData.scroll;
    const vb = b?.visible, vs = sc?.visible;
    if (b) { b.visible = false; sc.visible = false; }
    mirrorRender.apply(water, args);
    if (b) { b.visible = vb; sc.visible = vs; }
  };

  // ---------- Underwater (same camera, clipped below the surface, rendered into underRT) ----------
  const fogA = scene.fog, fogU = new THREE.FogExp2(0x1f8fa0, 0.06);
  const underBgMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { cTop: CU(), cDeep: CU() },
    vertexShader: DIR_VS,
    fragmentShader: "uniform vec3 cTop, cDeep; varying vec3 vDir; void main(){ float h = normalize(vDir).y; gl_FragColor = vec4(mix(cDeep, cTop, smoothstep(-0.5, -0.18, h)), 1.0); }" });
  const underBg = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), underBgMat);
  const deepPlane = new THREE.Mesh(new THREE.CircleGeometry(200, 48), new THREE.MeshBasicMaterial({ color: 0x0f6a8a, fog: false }));
  deepPlane.rotation.x = -Math.PI / 2; deepPlane.position.y = -4;
  scene.add(deepPlane);
  underBg.renderOrder = -3;

  const softTex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return track(new THREE.CanvasTexture(c)); };
  const shaftTex = softTex(64, 256, (g, w, h) => {
    for (let x = 0; x < w; x++) {
      const k = Math.exp(-Math.pow((x - w / 2) / (w * 0.2), 2));
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, `rgba(255,255,255,${0.6 * k})`); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(x, 0, 1, h);
    }
  });
  const dotTex = softTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
  const shafts = new THREE.Group();
  let sr = 11; const srn = () => (sr = (sr * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.9 + srn() * 1.4, 16);
    geo.translate(0, -8, 0);
    const m = new THREE.Mesh(geo, shaftMat);
    g.position.set((srn() - 0.5) * 8, 0, -1.5 - srn() * 7);
    g.userData = { tilt: 0.12 + srn() * 0.14, ph: srn() * 6 };
    g.add(m); shafts.add(g);
  }
  const makePoints = (n, size, color, additive) => {
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (srn() - 0.5) * 6; pos[i * 3 + 1] = -0.08 - srn() * 1.1; pos[i * 3 + 2] = -0.6 - srn() * 5; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, size, color, transparent: true, depthWrite: false, opacity: 0.5,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
  };
  const motes = makePoints(260, 0.03, 0xdcefff, false), bio = makePoints(150, 0.05, 0x5fb8ff, true), bubbles = makePoints(40, 0.018, 0xffffff, false);
  bubbles.material.opacity = 0.6;
  const underOnly = [underBg, shafts, motes, bio, bubbles];
  let wash = null, nextWash = 6;
  underOnly.forEach((o) => { o.visible = false; scene.add(o); });
  let shaftAmt = 0, bioAmt = 0;

  const rtOpts = { type: THREE.HalfFloatType };
  const underRT = new THREE.WebGLRenderTarget(1, 1, rtOpts);
  let fbTex = null; const fbOrigin = new THREE.Vector2(), dbSize = new THREE.Vector2();
  const drops = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)), dropV = new Array(6).fill(0);
  const compMat = new THREE.ShaderMaterial({
    uniforms: { exposure: { value: 0.5 }, tAbove: { value: null }, tUnder: { value: underRT.texture }, lineH: { value: new Array(10).fill(0) }, drops: { value: drops },
      split: { value: SPLIT }, px: { value: 1 / window.innerHeight }, aspect: { value: camera.aspect }, time: { value: 0 }, wash: { value: 0 },
      cWin: CU(), caus: { value: 1 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tAbove, tUnder; uniform float lineH[10]; uniform vec4 drops[6];
      uniform float split, px, aspect, time, caus, wash, exposure; uniform vec3 cWin; varying vec2 vUv;
      vec3 rrt(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
      vec3 aces(vec3 c){
        const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        return clamp(O * rrt(I * (c * exposure / 0.6)), 0.0, 1.0);
      }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c)); }
      float lineAt(float x){
        float f = clamp(x, 0.0, 1.0) * 9.0, fi = floor(f), h0 = 0.0, h1 = 0.0;
        for (int i = 0; i < 10; i++) { if (float(i) == fi) h0 = lineH[i]; if (float(i) == min(fi + 1.0, 9.0)) h1 = lineH[i]; }
        return mix(h0, h1, smoothstep(0.0, 1.0, f - fi));
      }
      void main(){
        vec2 uv = vUv;
        float b = split + lineAt(uv.x) + wash + px * (2.5 * sin(uv.x * 31.0 - time * 2.3) + 1.5 * sin(uv.x * 57.0 + time * 3.1) + sin(uv.x * 13.0 + time * 1.4));
        float dy = (uv.y - b) / px;
        float near = 1.0 - smoothstep(0.0, 15.0, abs(dy));
        vec2 wob = vec2(sin(uv.y * 140.0 + time * 3.0) + sin(uv.x * 90.0 - time * 2.2), cos(uv.x * 120.0 + time * 2.6)) * px * 2.0 * near;
        vec2 dOff = vec2(0.0); float rim = 0.0;
        for (int i = 0; i < 6; i++) {
          vec4 d = drops[i];
          if (d.w <= 0.0) continue;
          vec2 q = (uv - d.xy) * vec2(aspect, 1.0); float l = length(q);
          if (l < d.z) { vec2 n = q / d.z; float k = sqrt(max(0.0, 1.0 - dot(n, n)));
            dOff -= n * (1.0 - k) * d.z * 0.7 * d.w / vec2(aspect, 1.0); rim += smoothstep(0.65, 1.0, l / d.z) * 0.18 * d.w; }
        }
        vec3 above = texture2D(tAbove, uv + wob + dOff).rgb * (1.0 + rim);
        vec2 uw = uv + wob + vec2(sin(uv.y * 9.0 + time * 0.6), cos(uv.x * 7.0 - time * 0.5)) * px * 1.5;
        vec3 under = texture2D(tUnder, uw).rgb;
        float below = max(-dy, 0.0);
        vec2 cp = vec2(uv.x * aspect, uv.y) * 16.0;
        float ca = pow(abs(sin(cp.x + sin(cp.y * 1.3 + time * 0.9) * 1.6 + time * 0.6) * sin(cp.y * 1.1 + sin(cp.x * 0.9 - time * 0.7) * 1.6 - time * 0.5)), 6.0);
        under += cWin * (ca * caus * 0.07 * (1.0 - smoothstep(0.0, 140.0, below)) + (1.0 - smoothstep(0.0, 3.5, below)) * 0.18);
        under *= 1.0 - 0.18 * smoothstep(3.0, 5.0, below) * (1.0 - smoothstep(6.0, 12.0, below));
        gl_FragColor = vec4(mix(srgb(aces(under)), above, smoothstep(-1.5, 1.5, dy)), 1.0);
        gl_FragColor.rgb += vec3(0.973, 0.961, 0.937) * exp(-pow(dy / 1.3, 2.0)) * 0.35;
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const compScene = new THREE.Scene(), compCam = new THREE.Camera();
  const compQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compMat);
  compQuad.frustumCulled = false; compScene.add(compQuad);
  const sizeRT = () => {
    const pr = renderer.getPixelRatio(), W = window.innerWidth, H = window.innerHeight, s = light ? 0.35 : 0.5;
    renderer.getDrawingBufferSize(dbSize);
    fbTex?.dispose(); fbTex = new THREE.FramebufferTexture(dbSize.x, dbSize.y, THREE.RGBAFormat);
    compMat.uniforms.tAbove.value = fbTex;
    underRT.setSize(Math.max(1, Math.floor(W * pr * s)), Math.max(1, Math.floor(H * pr * s)));
    compMat.uniforms.px.value = 1 / H; compMat.uniforms.aspect.value = W / H;
  };
  sizeRT();

  const dirLight = new THREE.DirectionalLight(0xffffff, 2); scene.add(dirLight);
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x333333, 1); scene.add(hemiLight);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = sky.clone(); envScene.add(envSky);
  const envDay = daySky.clone(); envScene.add(envDay);
  let envRT = null;

  const bottles = createBottles({ THREE, scene, renderer, track, isLight: () => light });

  let mode = mode0, placed = false;
  const halfView = () => Math.min(THREE.MathUtils.degToRad(58), Math.atan(Math.tan(THREE.MathUtils.degToRad(26)) * camera.aspect) + THREE.MathUtils.degToRad(9));
  let half = halfView();

  // ---------- Time of day: interpolated states ----------
  const C = (h) => new THREE.Color(h), D = (h) => new THREE.Color(h).convertSRGBToLinear().multiplyScalar(1.5);
  const STATES = {
    day: { elev: 14, az: window.innerWidth / window.innerHeight > 1.2 ? 166 : 172, dome: 1, exposure: 0.5, fog: C(0xcde6ec), fogDensity: 0.00005, water: C(0x0b3d6e).multiplyScalar(2.05),
      sunColor: C(0xffffff), distortion: 2.2, rf0: 0.04, sss: 0.45, raw: true, sparkle: 1.4, grey: 0.0,
      reflTint: new THREE.Vector3(0.4, 0.66, 0.92), clarity: 0.94,
      lightC: C(0xfffbf2), lightI: 3.6, hemiC: C(0xcfe2f5), hemiG: C(0x1d4a66), hemiI: 1.7,
      scale: 0.8, chop: 2.3, foam: 0.03, ripple: 0.9,
      skyTop: C(0x1770ab), skyMid: C(0x459ec9), skyHor: C(0xcce8eb), discR: 0.03, discI: 2.0, glowI: 0.22,
      cloudAmt: 0.85, cloudCol: C(0xffffff), cloudShade: C(0xc4d4e3), starAmt: 0, islandAmt: 0.5, islandCol: C(0x8fb2bf),
      uTop: D(0x19b3c7), uDeep: D(0x0a3a6e), uFogC: D(0x0f6a8a), uFogD: 0.12, uSurf: C(0xe6f6f7), uWin: C(0xc2f3f5), uShaft: 0.5, uBio: 0, uPart: 0.45, caus: 1 },
    dusk: { elev: 0.4, az: 188, dome: 0, exposure: 0.62, fog: C(0x5e4f5e), fogDensity: 0.0005, water: C(0x0a1a26),
      sunColor: C(0xffb7a0), distortion: 2.2, rf0: 0.3, sss: 0, raw: false, sparkle: 0, grey: 1,
      reflTint: new THREE.Vector3(1, 1, 1), clarity: 0.95,
      lightC: C(0xffb8a0), lightI: 1.6, hemiC: C(0xb9a4c2), hemiG: C(0x1c2a36), hemiI: 1.0,
      scale: 0.65, chop: 1.3, foam: 0.0, ripple: 0.6,
      skyTop: C(0x2a2350), skyMid: C(0x6a4a7a), skyHor: C(0xe7a08a), discR: 0.03, discI: 1.5, glowI: 0.3,
      cloudAmt: 0.7, cloudCol: C(0xf3b2a6), cloudShade: C(0x6d4f78), starAmt: 0, islandAmt: 0.65, islandCol: C(0x4a3c55),
      uTop: D(0x3a5a86), uDeep: D(0x0b1030), uFogC: D(0x2a3550), uFogD: 0.12, uSurf: C(0x8a7ca0), uWin: C(0x8a6070), uShaft: 0.25, uBio: 0, uPart: 0.3, caus: 0.5 },
    night: { elev: 6, az: 172, dome: 1, exposure: 0.48, fog: C(0x0c1626), fogDensity: 0.0003, water: C(0x030a14),
      sunColor: C(0xc8d6ff), distortion: 2.2, rf0: 0.3, sss: 0, raw: false, sparkle: 0.6, grey: 0.5,
      reflTint: new THREE.Vector3(0.72, 0.8, 0.96), clarity: 0.96,
      lightC: C(0xbfd0ff), lightI: 0.9, hemiC: C(0x34466a), hemiG: C(0x05080f), hemiI: 0.5,
      scale: 0.6, chop: 1.2, foam: 0.0, ripple: 0.55,
      skyTop: C(0x040a18), skyMid: C(0x0a1730), skyHor: C(0x1c2b48), discR: 0.045, discI: 1.1, glowI: 0.18,
      cloudAmt: 0.35, cloudCol: C(0x5a6888), cloudShade: C(0x1a2338), starAmt: 1, islandAmt: 0.7, islandCol: C(0x0d1524),
      uTop: D(0x0a2236), uDeep: D(0x01040a), uFogC: D(0x050d18), uFogD: 0.13, uSurf: C(0x2a3a56), uWin: C(0x0f1d31), uShaft: 0.1, uBio: 1, uPart: 0.12, caus: 0.25 },
  };
  const NEXT = { day: "dusk", dusk: "night", night: "day" };
  su.turbidity.value = 2.2; su.rayleigh.value = 3.2; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.9;
  const live = Object.fromEntries(Object.entries(STATES.day).map(([k, v]) => [k, v?.clone ? v.clone() : v]));
  const L = THREE.MathUtils.lerp;
  function mixStates(a, b, k) {
    for (const key of Object.keys(a)) {
      const va = a[key], vb = b[key];
      if (va.isColor) live[key].lerpColors(va, vb, k);
      else if (va.isVector3) live[key].lerpVectors(va, vb, k);
      else if (typeof va === "boolean") live[key] = k < 0.5 ? va : vb;
      else live[key] = key === "fogDensity" ? va * Math.pow(vb / va, k) : L(va, vb, k);
    }
    return live;
  }
  function applyState(s) {
    sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - s.elev), THREE.MathUtils.degToRad(s.az));
    daySkyMat.uniforms.sunDir.value.copy(sun);
    daySkyMat.uniforms.opacity.value = s.dome;
    su.sunPosition.value.copy(sun);
    sky.visible = envSky.visible = s.dome < 0.999;
    daySky.visible = envDay.visible = s.dome > 0.001;
    const wu = water.material.uniforms;
    sea.scale = s.scale; sea.chop = s.chop; sea.foam = s.foam; sea.ripple = s.ripple;
    wu.waveScale.value = s.scale; wu.chop.value = s.chop; wu.foamAmt.value = s.foam;
    wu.sunDirection.value.copy(sun).normalize();
    wu.sunColor.value.copy(s.sunColor);
    wu.waterColor.value.copy(s.water);
    wu.rf0u.value = s.rf0; wu.sssAmt.value = s.sss; wu.sparkleAmt.value = s.sparkle; wu.greyAmt.value = s.grey;
    wu.reflTint.value.copy(s.reflTint);
    const wantTone = !s.raw;
    if (water.material.toneMapped !== wantTone) { water.material.toneMapped = wantTone; water.material.needsUpdate = true; }
    wu.nearAlpha.value = s.clarity;
    const du = daySkyMat.uniforms;
    du.cTop.value.copy(s.skyTop); du.cMid.value.copy(s.skyMid); du.cHor.value.copy(s.skyHor);
    du.discR.value = s.discR; du.discI.value = s.discI; du.glowI.value = s.glowI;
    const ou = overlayMat.uniforms;
    ou.cloudAmt.value = s.cloudAmt; ou.starAmt.value = s.starAmt; ou.islandAmt.value = s.islandAmt;
    ou.cloudCol.value.copy(s.cloudCol); ou.cloudShade.value.copy(s.cloudShade); ou.islandCol.value.copy(s.islandCol);
    underBgMat.uniforms.cTop.value.copy(s.uTop); underBgMat.uniforms.cDeep.value.copy(s.uDeep);
    fogU.color.copy(s.uFogC); fogU.density = s.uFogD; deepPlane.material.color.copy(s.uTop);
    compMat.uniforms.cWin.value.copy(s.uWin); compMat.uniforms.caus.value = s.caus;
    shaftMat.color.copy(s.uWin); shaftAmt = s.uShaft;
    motes.material.opacity = s.uPart; bioAmt = reduceMotion ? 0 : s.uBio;
    wu.distortionScale.value = s.distortion;
    renderer.toneMappingExposure = s.exposure; compMat.uniforms.exposure.value = s.exposure;
    renderer.setClearColor(s.skyHor);
    scene.fog.color.copy(s.fog); scene.fog.density = s.fogDensity;
    dirLight.color.copy(s.lightC); dirLight.intensity = s.lightI;
    dirLight.position.copy(sun).multiplyScalar(100);
    hemiLight.color.copy(s.hemiC); hemiLight.groundColor.copy(s.hemiG); hemiLight.intensity = s.hemiI;
  }
  function refreshEnv() {
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene);
    scene.environment = envRT.texture;
  }

  const SWITCH_DUR = 2.5;
  let current = null, trans = null;
  function switchTo(k) {
    if (!STATES[k] || k === current || trans) return false;
    const from = current; current = k; onScene?.(k);
    if (from !== null) onSound?.("sun-shimmer");
    if (reduceMotion || from === null) { applyState(mixStates(STATES[k], STATES[k], 1)); refreshEnv(); return true; }
    trans = { from, to: k, p: 0, env: 0 };
    return true;
  }
  function stepTransition(dt) {
    if (!trans) return;
    trans.p = Math.min(1, trans.p + dt / SWITCH_DUR);
    const k = trans.p * trans.p * (3 - 2 * trans.p);
    applyState(mixStates(STATES[trans.from], STATES[trans.to], k));
    trans.env += dt;
    if (trans.env > 0.3 || trans.p >= 1) { trans.env = 0; refreshEnv(); }
    if (trans.p >= 1) trans = null;
  }

  // ---------- Clickable sun ----------
  const glowCv = document.createElement("canvas"); glowCv.width = glowCv.height = 128;
  { const g = glowCv.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,244,225,1)"); gr.addColorStop(0.25, "rgba(255,226,190,0.45)"); gr.addColorStop(1, "rgba(255,220,180,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const SUN_D = 1000;
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: track(new THREE.CanvasTexture(glowCv)), color: 0xfff1dc, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  sunGlow.scale.setScalar(SUN_D * 0.2); sunGlow.renderOrder = 0;
  const sunHit = new THREE.Mesh(new THREE.SphereGeometry(SUN_D * Math.tan(THREE.MathUtils.degToRad(isMobile ? 5 : 3.6)), 12, 8),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false }));
  scene.add(sunGlow, sunHit);
  let sunHov = 0;

  // ---------- Letter sequence (single timeline, reversible) ----------
  const T = { flyEnd: 1.05, u0: 0.75, u1: 1.1, ti0: 1.05, ti1: 1.3, s0: 1.3, s1: 1.95, h0: 1.95, h1: 2.45, back1: 3.0, c0: 2.35, c1: 2.9, end: 3.0 };
  const seg = (x, a, b) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  const sm = (x) => x * x * (3 - 2 * x);
  const ease3 = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const pickE = (x) => (x <= T.flyEnd ? ease3(x / T.flyEnd) : x <= T.h0 ? 1 : ease3(1 - seg(x, T.h0, T.back1)));
  const SCROLL_H = 0.165, SCROLL_R = 0.034, CARD_D = 0.65;
  let seq = null, cardFrac = 0.62, lastU = -1;

  // ---------- Interaction ----------
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const look = { x: 0, y: 0 }, lookTarget = { x: 0, y: 0 };
  let hovered = null, sunHover = false;
  const busy = () => !!seq;
  const pick = (b) => {
    if (seq || !b || (canPick && !canPick())) return;
    hovered = null; sunHover = false; tipEl.classList.remove("on"); canvas.style.cursor = "default";
    const u = b.userData;
    seq = { b, t: 0, dir: 1 };
    onPick(u.id);
    onSound?.("bottle-lift");
    if (reduceMotion) { seq.t = T.end; lastU = 1; onProgress(1); return; }
    scene.add(u.scroll);
    u.scrollMats.forEach((mt) => { mt.transparent = true; mt.opacity = 1; mt.needsUpdate = true; });
  };
  function finishSeq() {
    const u = seq.b.userData;
    if (!reduceMotion) {
      u.g.add(u.scroll);
      u.scroll.position.set(0, 0, 0); u.scroll.quaternion.identity(); u.scroll.scale.set(1, 1, 1); u.scroll.visible = true;
      u.scrollMats.forEach((mt) => { mt.transparent = false; mt.opacity = 1; mt.needsUpdate = true; });
      u.cork.position.set(0, u.corkY, 0); u.cork.rotation.y = 0;
    }
    u.read = true; seq = null; lastU = -1;
    onSound?.("bottle-splash");
    onProgress(0); onClosed();
  }
  const release = () => {
    if (!seq || seq.t < T.c1) return;
    if (reduceMotion) { finishSeq(); return; }
    seq.dir = -1;
  };
  function setRay(e) {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  }
  function hitBottle() {
    const hits = raycaster.intersectObjects(bottles.list, true);
    if (!hits.length) return null;
    let o = hits[0].object; while (o && !bottles.list.includes(o)) o = o.parent;
    return o;
  }
  const updateHover = (e) => {
    if (seq || mode === "ambient") {
      hovered = null; sunHover = false; tipEl.classList.remove("on"); canvas.style.cursor = "default"; return;
    }
    setRay(e);
    const prevHover = hovered;
    hovered = hitBottle();
    if (hovered && hovered !== prevHover) onSound?.("glass-tink");
    sunHover = !hovered && !trans && raycaster.intersectObject(sunHit).length > 0;
    canvas.style.cursor = hovered || sunHover ? "pointer" : "default";
    tipEl.textContent = sunHover ? (current === "night" ? "Tap the moon" : "Tap the sun") : "Read this letter";
    tipEl.classList.toggle("on", !!hovered || sunHover);
    if (hovered || sunHover) tipEl.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
  };
  const onMove = (e) => {
    lookTarget.x = (e.clientX / window.innerWidth - 0.5);
    lookTarget.y = (e.clientY / window.innerHeight - 0.5);
    updateHover(e);
  };
  const onClick = (e) => {
    if (seq || mode === "ambient") return;
    setRay(e);
    const b = hitBottle();
    if (b) { pick(b); return; }
    if (!trans && raycaster.intersectObject(sunHit).length) {
      switchTo(NEXT[current] || "day");
      sunHover = false; tipEl.classList.remove("on"); canvas.style.cursor = "default";
    }
  };
  const onLeave = () => { hovered = null; sunHover = false; tipEl.classList.remove("on"); };
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    half = halfView(); placed = false;
    renderer.setSize(window.innerWidth, window.innerHeight);
    sizeRT();
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("click", onClick);
  canvas.addEventListener("pointerleave", onLeave);
  window.addEventListener("resize", onResize);

  // ---------- Loop ----------
  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3(), upV = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();
  const qFace = new THREE.Quaternion(), qTwist = new THREE.Quaternion(), qRoll = new THREE.Quaternion(), qTilt = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0), tn = new THREE.Vector3(), eul = new THREE.Euler();
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const mLocal = new THREE.Matrix4(), mWorld = new THREE.Matrix4();
  const pA = new THREE.Vector3(), qA = new THREE.Quaternion(), sA = new THREE.Vector3();
  const pC = new THREE.Vector3(), sC = new THREE.Vector3(), lp = new THREE.Vector3(), lq = new THREE.Quaternion(), ls = new THREE.Vector3(1, 1, 1);
  let t = 0, rippleT = 0, raf = 0;

  function poseBottle(b) {
    const u = b.userData, x = seq.t, e = pickE(x);
    target.copy(camera.position).addScaledVector(fwd, 1.55).addScaledVector(upV, 0.16);
    from.copy(b.position);
    b.position.lerpVectors(from, target, e);
    b.position.y += Math.sin(Math.PI * e) * (x <= T.flyEnd ? 0.35 : 0.2);
    const tl = sm(seg(x, T.ti0, T.ti1)) * e;
    qTilt.setFromEuler(eul.set(0, 0.5 * tl, 0.35 * tl));
    qFace.copy(camera.quaternion).multiply(qTilt).multiply(qTwist.setFromAxisAngle(xAxis, Math.sin(t * 0.8) * 0.08 * (1 - tl) + 0.15));
    b.quaternion.slerp(qFace, e);
    u.g.rotation.z = L(u.g.rotation.z, Math.PI / 2, e);
    const c = x < T.h0 ? sm(seg(x, T.u0, T.u1)) : 1 - sm(seg(x, T.h0, T.h0 + 0.45));
    u.cork.position.set(0.075 * c * c, u.corkY + 0.08 * c, 0);
    u.cork.rotation.y = c * 2.4;
  }
  function poseScroll() {
    const u = seq.b.userData, x = seq.t, s = u.scroll;
    const travel = 0.4 * ease3(seg(x, T.s0, T.s1));
    const amt = Math.min(sm(seg(travel, 0, 0.05)), 1 - sm(seg(travel, 0.36, 0.4)));
    const sq = 1 - 0.3 * amt;
    const w = travel > 0.33 ? Math.sin(((travel - 0.33) / 0.07) * Math.PI * 2) * 0.09 * (1 - (travel - 0.33) / 0.07) : 0;
    const h = ease3(seg(x, T.h0, T.h1));
    const hw = Math.sin(h * Math.PI * 3) * 0.05 * (1 - h);
    seq.b.updateMatrixWorld(true);
    mLocal.compose(lp.set(0, travel, 0), lq.setFromEuler(eul.set(w + hw, 0, (w + hw) * 0.6)), ls.set(sq, 1, sq));
    mWorld.multiplyMatrices(u.g.matrixWorld, mLocal).decompose(pA, qA, sA);
    const S = THREE.MathUtils.clamp(cardFrac * 2 * CARD_D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / SCROLL_H, 1.2, 3.4);
    pC.copy(camera.position).addScaledVector(fwd, CARD_D).addScaledVector(upV, (SCROLL_H / 2 - 0.0075) * S);
    s.position.lerpVectors(pA, pC, h);
    s.quaternion.copy(qA).slerp(camera.quaternion, h);
    s.scale.lerpVectors(sA, sC.setScalar(S), h);
    const fade = 1 - seg(x, T.c0, T.c0 + 0.15);
    s.visible = fade > 0.001;
    u.scrollMats.forEach((mt) => (mt.opacity = fade));
    const cu = sm(seg(x, T.c0, T.c1));
    if (cu !== lastU) { lastU = cu; onProgress(cu); }
  }

  function frame() {
    const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05);
    t += dt * SPEED;
    water.material.uniforms.time.value = t;
    rippleT += dt * SPEED * sea.ripple;
    water.material.uniforms.rippleTime.value = rippleT;
    stepTransition(dt);

    look.x += (lookTarget.x - look.x) * 0.03;
    look.y += (lookTarget.y - look.y) * 0.03;
    const cs = swell(0, 0, t);
    camera.position.set(0, cs.h + 0.35, 0);
    camera.rotation.order = "YXZ";
    camera.rotation.y = -look.x * 0.2;
    camera.rotation.x = -0.045 - look.y * 0.015 + cs.gz * 0.12;
    camera.rotation.z = cs.gx * 0.1;
    camera.updateMatrixWorld();
    if (!placed) { placed = true; bottles.update(half, seq?.b); }
    camera.getWorldDirection(fwd);
    upV.set(0, 1, 0).applyQuaternion(camera.quaternion);

    if (seq && !reduceMotion) {
      const pt = seq.t;
      seq.t = THREE.MathUtils.clamp(seq.t + dt * seq.dir * (seq.dir > 0 ? 1 : 1.15), 0, T.end);
      if (seq.dir > 0) {
        if (pt < T.u0 && seq.t >= T.u0) onSound?.("cork-pop");
        if (pt < T.s0 && seq.t >= T.s0) onSound?.("paper-slide");
      } else if (pt > T.u0 && seq.t <= T.u0) onSound?.("cork-close");
    }

    for (const b of bottles.list) {
      const u = b.userData;
      const wander = Math.sin(t * 0.045 * (0.6 + u.drift * 2) + u.phase) * u.range;
      const x = u.x + Math.cos(u.driftDir) * wander;
      const z = u.z + Math.sin(u.driftDir) * wander;
      u.fade = Math.min(1, u.fade + dt * 1.4);
      u.mat.opacity = u.baseO * u.fade;
      if (u.deep) {
        b.position.set(x, -u.depth + 0.06 * Math.sin(t * 0.5 + u.phase), z);
        qYaw.setFromAxisAngle(up, u.yaw + t * 0.04 * (u.phase > 5 ? 1 : -1));
        qRoll.setFromAxisAngle(xAxis, 0.18 * Math.sin(t * 0.3 + u.phase));
        b.quaternion.copy(qYaw).multiply(qRoll);
        u.g.rotation.z = u.tilt0 + 0.12 * Math.sin(t * 0.25 + u.phase * 2);
      } else {
        const s = swell(x, z, t);
        u.y = s.h - u.sink;
        const st = Math.min(dt * SPEED, 0.04);
        b.position.set(x, u.y, z);
        tn.set(-s.gx, 1, -s.gz).normalize();
        u.nrm.lerp(tn, 1 - Math.exp(-st * 2.2)).normalize();
        q.setFromUnitVectors(up, u.nrm);
        const yaw = u.yaw + 0.12 * Math.sin(t * 0.13 + u.phase) + t * 0.01 * (u.phase > 5 ? 1 : -1);
        qYaw.setFromAxisAngle(up, yaw);
        qRoll.setFromAxisAngle(xAxis, 0.06 * Math.sin(t * 0.8 + u.phase) + 0.02 * Math.sin(t * 1.9 + u.phase * 3));
        b.quaternion.copy(q).multiply(qYaw).multiply(qRoll);
        u.g.rotation.z = u.tilt0 + 0.035 * Math.sin(t * 0.6 + u.phase * 2);
      }

      u.hov += ((hovered === b ? 1 : 0) - u.hov) * Math.min(1, dt * 8);
      if (u.hov > 0.001) {
        b.position.y += 0.06 * u.hov;
        u.mat.envMapIntensity = bottles.ENV * (1 + 0.9 * u.hov);
      }
      if (seq && seq.b === b && !reduceMotion) poseBottle(b);
    }
    if (seq && !reduceMotion) {
      poseScroll();
      if (seq.dir < 0 && seq.t <= 0) finishSeq();
    }

    sunGlow.position.copy(camera.position).addScaledVector(sun, SUN_D * 0.98);
    sunHit.position.copy(camera.position).addScaledVector(sun, SUN_D);
    sunHov += ((sunHover ? 1 : 0) - sunHov) * Math.min(1, dt * 6);
    sunGlow.material.opacity = 0.32 * sunHov;
    sunGlow.visible = sunHov > 0.002;
    daySkyMat.uniforms.glow.value = 1 + 0.35 * sunHov;
    overlayMat.uniforms.time.value = t;
    compMat.uniforms.time.value = t;

    clipU.constant = cs.h;
    const lh = compMat.uniforms.lineH.value;
    for (let i = 0; i < 10; i++) lh[i] = (swell((i / 9 - 0.5) * 1.4, -0.4, t).h - cs.h) * 0.45;
    if (!reduceMotion) {
      if (!wash && t > nextWash) wash = { p: 0, amp: 0.05 + Math.random() * 0.03 };
      if (wash) {
        wash.p += dt / 1.1;
        compMat.uniforms.wash.value = wash.amp * Math.sin(Math.PI * Math.min(wash.p, 1));
        if (wash.p >= 1) {
          drops.forEach((d, i) => { d.set(0.08 + Math.random() * 0.84, SPLIT + 0.03 + Math.random() * 0.12, 0.006 + Math.random() * 0.01, 1); dropV[i] = 0.008 + Math.random() * 0.02; });
          wash = null; compMat.uniforms.wash.value = 0; nextWash = t + 9 + Math.random() * 9;
        }
      }
      drops.forEach((d, i) => { if (d.w > 0) { d.y -= dropV[i] * dt; d.w = Math.max(0, d.w - dt / 2.6); } });
    }
    bubbles.visible = false;
    const bp = bubbles.geometry.attributes.position;
    for (let i = 0; i < bp.count; i++) { let y = bp.getY(i) + dt * (0.12 + (i % 5) * 0.03); if (y > cs.h - 0.03) y = -1.1; bp.setY(i, y); }
    bp.needsUpdate = true;

    const full = !light;
    shafts.children.forEach((g, i) => {
      g.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z);
      g.children[0].rotation.z = g.userData.tilt + (reduceMotion ? 0 : 0.06 * Math.sin(t * 0.25 + g.userData.ph + i));
    });
    shaftMat.opacity = shaftAmt * (0.85 + 0.15 * Math.sin(t * 0.7));
    motes.position.set(Math.sin(t * 0.05) * 0.4, Math.sin(t * 0.07) * 0.15, 0);
    bio.position.set(Math.cos(t * 0.04) * 0.5, Math.sin(t * 0.09) * 0.2, 0);
    bio.material.opacity = bioAmt * (0.55 + 0.45 * Math.sin(t * 1.3));

    // pass 1: above water (deep bottles hidden)
    const hidden = [];
    for (const b of bottles.list) if (b.userData.deep && !(seq && seq.b === b)) { b.visible = false; hidden.push(b); }
    scene.fog = fogA;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    renderer.copyFramebufferToTexture(fbOrigin, fbTex);
    hidden.forEach((b) => (b.visible = true));
    // pass 2: underwater into underRT
    const vis = aboveOnly.map((o) => o.visible);
    aboveOnly.forEach((o) => (o.visible = false));
    underBg.visible = true;
    shafts.visible = full && shaftAmt > 0.01; motes.visible = full; bio.visible = full && bioAmt > 0.01; bubbles.visible = full;
    scene.fog = fogU;
    renderer.setRenderTarget(underRT);
    renderer.clippingPlanes = [clipU];
    renderer.render(scene, camera);
    renderer.clippingPlanes = [];
    underOnly.forEach((o) => (o.visible = false));
    aboveOnly.forEach((o, i) => (o.visible = vis[i]));
    scene.fog = fogA;
    // pass 3: composite under half + waterline glow
    renderer.setRenderTarget(null);
    renderer.autoClear = false;
    renderer.render(compScene, compCam);
    renderer.autoClear = true;

    if (!fpsDone) {
      fpsT += rawDt;
      if (fpsT > 1) { fpsN++; fpsW += rawDt; }
      if (fpsT > 3) { fpsDone = true; if (fpsN / fpsW < 45) setLight(); }
    }
    raf = requestAnimationFrame(frame);
  }
  const aboveOnly = [sky, daySky, overlay, water, sunGlow, deepPlane];
  let fpsT = 0, fpsN = 0, fpsW = 0, fpsDone = light;
  function setLight() {
    if (light) return;
    light = true;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    sizeRT(); placed = false;
  }
  raf = requestAnimationFrame(frame);

  return {
    switchTo,
    setMode(m) { mode = m; },
    pickNear() {
      const c = bottles.list.filter((b) => b.userData.z < -2.2 && b.userData.z > -6.5 && Math.abs(b.userData.x) < 2.2);
      const pool = c.length ? c : bottles.list;
      pick(pool[Math.floor(Math.random() * pool.length)]);
    },
    toggleScene() { return switchTo(NEXT[current] || "day"); },
    busy,
    setCardHeight(px) { cardFrac = THREE.MathUtils.clamp(px / window.innerHeight, 0.3, 0.95); },
    release,
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("click", onClick);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", onResize);
      if (seq && !reduceMotion) seq.b.userData.g.add(seq.b.userData.scroll);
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
      envRT?.dispose(); pmrem.dispose(); underRT.dispose(); fbTex?.dispose();
      [compScene].forEach((s) => s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }));
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}

function createBottles({ THREE, scene, renderer, track, isLight }) {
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

  const ENV = 2.4;
  const glassBase = { color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.22, depthWrite: false,
    specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: ENV, side: THREE.FrontSide };
  const glassClear = new THREE.MeshPhysicalMaterial(glassBase);
  const corkGeo = track(new THREE.CylinderGeometry(0.0255, 0.0225, 0.046, 28)); corkGeo.translate(0, 0.207, 0);
  const corkMat = new THREE.MeshStandardMaterial({ map: corkTex, bumpMap: corkTex, bumpScale: 0.002, roughness: 0.95 });
  const paperGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.165, 40, 1, true)); paperGeo.translate(0, -0.075, 0);
  const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, color: 0xc9bb98, roughness: 0.95, side: THREE.DoubleSide });
  const paperEndGeo = track(new THREE.RingGeometry(0.004, 0.034, 40, 3));
  const paperEndMat = new THREE.MeshStandardMaterial({ color: 0xa99a78, roughness: 0.98, side: THREE.DoubleSide });
  const twineGeo = track(new THREE.TorusGeometry(0.0346, 0.0011, 6, 40)); twineGeo.rotateX(Math.PI / 2); twineGeo.translate(0, -0.07, 0);
  const twineMat = new THREE.MeshStandardMaterial({ map: twineTex, roughness: 1 });
  [glassClear, corkMat, paperMat, paperEndMat, twineMat].forEach(track);

  const GLASS_V = [[0xffffff, 0.22], [0xb4d8bc, 0.34], [0xd0a26c, 0.4]];
  const hitGeo = track(new THREE.BoxGeometry(0.26, 0.5, 0.26));
  const hitMat = track(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));

  const CELL = 1.35, XMAX = 15, RANGE = 15, IX0 = -Math.ceil(XMAX / CELL), IX1 = Math.ceil(XMAX / CELL) - 1;
  const hash = (a, b, k) => {
    let h = Math.imul(a + 7919, 374761393) ^ Math.imul(b + 104729, 668265263) ^ Math.imul(k + 1, -2048144777);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const cellAt = (ix, iz) => {
    const x = (ix + 0.5) * CELL + (hash(ix, iz, 1) - 0.5) * CELL * 0.8;
    const z = -iz * CELL + 0.05 - (hash(ix, iz, 2) - 0.5) * CELL * 0.8;
    if (Math.abs(x) > XMAX || Math.hypot(x, z) < 1.2) return null;
    return { ix, iz, x, z };
  };

  const pool = [], free = [], active = new Map(), list = [];
  function makeObj() {
    const g = new THREE.Group();
    const mat = track(glassClear.clone());
    const body = new THREE.Mesh(bottleGeo, mat); body.renderOrder = 2;
    const cork = new THREE.Mesh(corkGeo, corkMat.clone());
    const paper = new THREE.Mesh(paperGeo, paperMat.clone());
    const endA = new THREE.Mesh(paperEndGeo, paperEndMat.clone()); endA.rotation.x = Math.PI / 2; endA.position.y = 0.0075;
    const endB = new THREE.Mesh(paperEndGeo, endA.material); endB.rotation.x = Math.PI / 2; endB.position.y = -0.1575;
    const twine = new THREE.Mesh(twineGeo, twineMat.clone());
    const scroll = new THREE.Group(); scroll.add(paper, endA, endB, twine);
    g.add(scroll, cork, body, new THREE.Mesh(hitGeo, hitMat));
    const inner = new THREE.Group(); inner.add(g); inner.visible = false;
    inner.userData = {
      g, body, mat, cork, corkY: cork.position.y, scroll, paper, extras: [endA, endB, twine], baseO: 0.22,
      scrollMats: [...new Set(scroll.children.map((c) => c.material))], nrm: new THREE.Vector3(0, 1, 0),
    };
    scene.add(inner); pool.push(inner);
    return inner;
  }
  function assign(obj, c, instant) {
    const u = obj.userData, r = (k) => hash(c.ix, c.iz, k);
    const roll = r(3), v = roll < 0.6 ? 0 : roll < 0.85 ? 1 : 2;
    u.mat.color.setHex(GLASS_V[v][0]); u.baseO = GLASS_V[v][1]; u.mat.envMapIntensity = ENV;
    u.extras.forEach((m) => (m.visible = Math.hypot(c.x, c.z) < 4));
    u.paper.rotation.y = r(4) * 6.28;
    u.tilt0 = Math.PI / 2 - (0.06 + r(5) * 0.16); u.g.rotation.z = u.tilt0;
    const scale = 1.5 + r(6) * 0.35;
    obj.scale.setScalar(scale);
    Object.assign(u, {
      id: Math.floor(r(9) * 1e6), x: c.x, z: c.z, yaw: r(7) * Math.PI * 2, drift: 0.12 + r(8) * 0.2, driftDir: r(10) * Math.PI * 2,
      range: 0.5, sink: 0.01 * scale, phase: r(11) * 10, y: null, vy: 0, hov: 0, fade: instant ? 1 : 0,
      deep: r(12) < 0.3 && Math.hypot(c.x, c.z) < 4.5, depth: 0.12 + r(13) * 0.8,
    });
    u.nrm.set(0, 1, 0);
    obj.visible = true;
  }
  let first = true;
  function update(half, keep) {
    const want = new Set(), camZ = 0;
    const izA = 1, izB = Math.ceil(RANGE / CELL) + 1;
    for (let iz = izA; iz <= izB; iz++) for (let ix = IX0; ix <= IX1; ix++) {
      const c = cellAt(ix, iz); if (!c || (isLight() && hash(ix, iz, 14) < 0.5)) continue;
      const dz = c.z - camZ; if (dz > -0.2) continue;
      if (Math.hypot(c.x, dz) > RANGE || Math.abs(Math.atan2(c.x, -dz)) > half) continue;
      const key = iz * 1000 + ix;
      want.add(key);
      if (!active.has(key)) { const o = free.pop() || makeObj(); assign(o, c, first); active.set(key, o); }
    }
    for (const [key, o] of active) if (!want.has(key) && o !== keep) { o.visible = false; active.delete(key); free.push(o); }
    list.length = 0; active.forEach((o) => list.push(o));
    if (keep && !list.includes(keep)) list.push(keep);
    first = false;
  }
  return { list, update, ENV };
}
