import { createCreatures } from "./creatures";
// Half-submerged lens (three r147 global): one camera, above pass + underwater pass, joined by a living waterline.
// All scene shaders output linear radiance; ACES, exposure and sRGB happen once, in the composite.
export function createHomeOcean({ THREE, canvas, tipEl, reduceMotion, startLight = false, quality = "auto", sparkle = "subtle", mode: mode0 = "home", canPick, onPick, onSound, onProgress, onClosed, onScene, onSwell, onStage, instant }) {
  const isMobile = Math.min(window.innerWidth, window.innerHeight) < 700;
  const SPEED = reduceMotion ? 0.35 : 1.0;
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputEncoding = THREE.LinearEncoding;
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const fogA = new THREE.FogExp2(0xcfe6ee, 0.0035), fogU = new THREE.FogExp2(0x1a7aa3, 0.3);
  scene.fog = fogA;
  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.05, 20000);
  camera.position.set(0, 0.35, 0);
  const EYE = 0.35, HORIZON = 0.45, SPLIT = 1 - 0.72;
  const pitchFor = () => -Math.atan((1 - 2 * HORIZON) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

  // ---------- Display colour -> scene radiance (exact inverse of the composite's ACES + sRGB) ----------
  const EXPOSURE = 1;
  const A_I = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777);
  const A_O = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
  const A_Ii = A_I.clone().invert(), A_Oi = A_O.clone().invert();
  const rrtInv = (x) => { x = Math.min(Math.max(x, 0), 0.99); const a = 1 - 0.983729 * x, b = 0.0245786 - 0.432951 * x, c = -0.000090537 - 0.238081 * x; return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a); };
  const T = (hex) => {
    const c = new THREE.Color(hex).convertSRGBToLinear(), v = new THREE.Vector3(c.r, c.g, c.b).applyMatrix3(A_Oi);
    v.set(rrtInv(v.x), rrtInv(v.y), rrtInv(v.z)).applyMatrix3(A_Ii).multiplyScalar(0.6 / EXPOSURE);
    return new THREE.Color(Math.max(v.x, 0), Math.max(v.y, 0), Math.max(v.z, 0));
  };
  const C = (h) => new THREE.Color(h);
  const CU = () => ({ value: new THREE.Color() });

  // ---------- Waves: one function, CPU + GPU ----------
  // Gerstner waves, all travelling toward the viewer (+z): two rolling swells, crossing medium waves, a fine chop.
  const WAVES = [
    [0.04, 1, 16, 0.30, 6.0, 0.6, 0.0, 0], [-0.18, 0.98, 12.5, 0.10, 5.2, 0.6, 1.7, 0],
    [0.72, 0.69, 5.5, 0.06, 3.4, 0.9, 4.1, 1], [-0.66, 0.75, 4.2, 0.045, 2.9, 0.9, 2.6, 1],
    [0.96, 0.28, 2.6, 0.02, 2.2, 0.8, 0.9, 1], [-0.3, 0.95, 1.5, 0.008, 1.5, 0.6, 3.3, 1],
  ].map(([x, z, L, A, P, Q, ph, near]) => { const n = Math.hypot(x, z); return { x: x / n, z: z / n, k: 2 * Math.PI / L, A, w: 2 * Math.PI / P, Q, ph, near }; });
  const sea = { scale: 1, ripple: 0.7, q: 1 };
  const wv = { x: 0, z: 0, h: 0, nx: 0, ny: 1, nz: 0 };
  function wave(px, pz, t, out = wv) {
    let dx = 0, dz = 0, h = 0, nx = 0, ny = 1, nz = 0;
    for (const v of WAVES) {
      const th = v.k * (v.x * px + v.z * pz) - v.w * t + v.ph, A = v.A * sea.scale, C = Math.cos(th), S = Math.sin(th), wa = v.k * A, Q = v.Q * sea.q;
      dx += Q * A * v.x * C; dz += Q * A * v.z * C; h += A * S;
      nx -= v.x * wa * C; nz -= v.z * wa * C; ny -= Q * wa * S;
    }
    const l = Math.hypot(nx, ny, nz);
    out.x = dx; out.z = dz; out.h = h; out.nx = nx / l; out.ny = ny / l; out.nz = nz / l;
    return out;
  }
  const SWELL_GLSL = `
    uniform float waveScale, waveQ, farCap;
    vec3 gerstner(vec2 p, float t, float farF, float nearF, out vec3 n) {
      vec3 o = vec3(0.0); n = vec3(0.0, 1.0, 0.0);
      float ws = mix(min(waveScale, farCap), waveScale, nearF);
      ${WAVES.map((v) => `{ float th = ${v.k.toFixed(6)} * dot(vec2(${v.x.toFixed(6)}, ${v.z.toFixed(6)}), p) - ${v.w.toFixed(6)} * t + ${v.ph.toFixed(4)};
        float A = ${v.A.toFixed(5)} * ws * ${v.near ? "nearF" : "farF"}, C = cos(th), S = sin(th), wa = ${v.k.toFixed(6)} * A;
        o += vec3(${(v.Q * v.x).toFixed(6)} * waveQ * A * C, A * S, ${(v.Q * v.z).toFixed(6)} * waveQ * A * C);
        n -= vec3(${v.x.toFixed(6)} * wa * C, ${v.Q.toFixed(3)} * waveQ * wa * S, ${v.z.toFixed(6)} * wa * C); }`).join("\n")}
      return o;
    }`;

  function makeNormalMap(N) {
    const H = new Float32Array(N * N), comps = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 140; i++) {
      let fx = 0, fy = 0;
      while (fx === 0 && fy === 0) {
        const r = 2 + Math.floor(Math.pow(rnd(), 1.4) * 44);
        const ang = (rnd() < 0.7 ? -1.2 + (rnd() - 0.5) * 1.6 : rnd() * Math.PI * 2);
        fx = Math.round(Math.cos(ang) * r); fy = Math.round(Math.sin(ang) * r);
      }
      comps.push({ fx, fy, amp: (0.4 + rnd()) / Math.pow(Math.hypot(fx, fy), 1.3), ph: rnd() * Math.PI * 2 });
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let h = 0;
      for (const c of comps) h += c.amp * Math.sin(2 * Math.PI * (c.fx * x + c.fy * y) / N + c.ph);
      H[y * N + x] = h;
    }
    const cv = document.createElement("canvas"); cv.width = cv.height = N;
    const ctx = cv.getContext("2d"), img = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const l = H[y * N + ((x - 1 + N) % N)], r = H[y * N + ((x + 1) % N)];
      const d = H[((y - 1 + N) % N) * N + x], u = H[((y + 1) % N) * N + x];
      let nx = (l - r) * 13, ny = (d - u) * 13, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * N + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255; img.data[i + 1] = (ny * 0.5 + 0.5) * 255; img.data[i + 2] = (nz * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = track(new THREE.CanvasTexture(cv));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  // ---------- Sky dome (4-stop gradient + sun) ----------
  const sun = new THREE.Vector3();
  const DIR_VS = "varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }";
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: new THREE.Vector3(0, 0.2, -1).normalize() }, glow: { value: 1 }, gH: { value: 0.05 },
      cTop: CU(), cMid: CU(), cGlow: CU(), cHor: CU(), cSun: CU(), discR: { value: 0.028 }, glowI: { value: 0.2 } },
    vertexShader: DIR_VS,
    fragmentShader: `
      uniform vec3 sunDir, cTop, cMid, cGlow, cHor, cSun; uniform float glow, discR, glowI, gH; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = max(d.y, 0.0);
        vec3 col = mix(cHor, cGlow, smoothstep(0.0, gH, h));
        col = mix(col, cMid, smoothstep(gH, 0.12, h));
        col = mix(col, cTop, smoothstep(0.12, 0.27, h));
        float sd = clamp(dot(d, sunDir), 0.0, 1.0), ang = acos(sd);
        col += cSun * glowI * glow * (pow(sd, 2400.0) * 2.0 + pow(sd, 300.0) * 0.55 + pow(sd, 45.0) * 0.08 + pow(sd, 7.0) * 0.015);
        float disc = 1.0 - smoothstep(discR * 0.72, discR, ang), limb = 0.7 + 0.3 * sqrt(max(0.0, 1.0 - pow(ang / discR, 2.0)));
        col = mix(col, cSun * 10.0 * limb, disc);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), skyMat);
  skyDome.renderOrder = -2;
  scene.add(skyDome);

  const overlayMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
    uniforms: { time: { value: 0 }, cloudT: { value: 0 }, cloudAmt: { value: 0 }, islandAmt: { value: 0 }, cloudCol: CU(), cloudShade: CU(), islandCol: CU() },
    vertexShader: DIR_VS,
    fragmentShader: `
      uniform float time, cloudT, cloudAmt, islandAmt; uniform vec3 cloudCol, cloudShade, islandCol; varying vec3 vDir;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir), rgb = vec3(0.0); float a = 0.0;
        if (cloudAmt > 0.0 && d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.1) * 1.1 + vec2(cloudT * 0.006, cloudT * 0.002);
          float n = mix(fbm(p * 1.4), fbm(p * 1.4 + vec2(3.1, 1.7)), 0.5 + 0.5 * sin(cloudT * 0.012));
          a = smoothstep(0.56, 0.84, n) * smoothstep(0.0, 0.14, d.y) * cloudAmt;
          rgb = mix(cloudShade, cloudCol, smoothstep(0.58, 0.9, n));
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
  overlay.renderOrder = -1;
  scene.add(overlay);

  // ---------- Sea surface (opaque, colour driven by the plan's horizon / middle / near targets) ----------
  const segs = isMobile ? 256 : 400;
  const waterGeo = new THREE.PlaneGeometry(2, 2, segs, segs);
  {
    const pa = waterGeo.attributes.position, R = 2600;
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 3.0) * R;
    for (let i = 0; i < pa.count; i++) { pa.setX(i, f(pa.getX(i))); pa.setY(i, f(pa.getY(i))); }
    waterGeo.rotateX(-Math.PI / 2);
  }
  const waterMat = new THREE.ShaderMaterial({
    fog: true, extensions: { derivatives: true },
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
      time: { value: 0 }, rippleTime: { value: 0 }, waveScale: { value: 1 }, waveQ: { value: 1 }, farCap: { value: 1.15 }, foamAmt: { value: 0 }, nStr: { value: 1 }, cFoam: { value: T(0xe9f0f2) }, normalSampler: { value: makeNormalMap(256) },
      sunDir: { value: new THREE.Vector3() }, cHor: CU(), cPath: CU(), pathAmt: { value: 0 }, glitter: { value: 1 },
      uGA: { value: 0.1 }, detail: { value: isMobile ? 0 : 1 }, twk: { value: reduceMotion ? 0.35 : 1 }, sunI: { value: 0.012 },
      skyTop: skyMat.uniforms.cTop, skyMid: skyMat.uniforms.cMid, cloudCol: overlayMat.uniforms.cloudCol, cloudAmt: overlayMat.uniforms.cloudAmt, cloudT: overlayMat.uniforms.cloudT, cTrough: CU(), cFace: CU(), cDeep: CU(), cTeal: CU(), cGreen: CU(), cRefl: CU(), cGlint: CU(), cSheen: CU(), sheenAmt: { value: 0.5 },
    }),
    vertexShader: `
      uniform float time; ${SWELL_GLSL}
      varying vec3 vWorld; varying vec3 vN; varying float vH;
      #include <fog_pars_vertex>
      void main(){
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float dc = length(wp.xz - cameraPosition.xz);
        vec3 n; wp.xyz += gerstner(wp.xz, time, 1.0 - smoothstep(60.0, 260.0, dc), 1.0 - smoothstep(25.0, 90.0, dc), n);
        vWorld = wp.xyz; vN = n; vH = wp.y;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D normalSampler; uniform float rippleTime, pathAmt, glitter, time, uGA, foamAmt, nStr, waveScale, sheenAmt, detail, twk, sunI, cloudAmt, cloudT;
      uniform vec3 skyTop, skyMid, cloudCol, sunDir, cHor, cPath, cTrough, cFace, cDeep, cTeal, cGreen, cRefl, cGlint, cFoam, cSheen;
      varying vec3 vWorld; varying vec3 vN; varying float vH;
      #include <fog_pars_fragment>
      vec2 nm(vec2 uv){ return texture2D(normalSampler, uv).xy * 2.0 - 1.0; }
      float hash2(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y); }
      // stochastic glints: each small cell holds one facet whose tilt is drawn from the lost slope spread and slowly rotates (twinkle)
      float glintCell(vec2 xz, float cs, vec3 nb, vec3 Hh, float sig, float rt){
        vec2 id = floor(xz / cs);
        float h1 = hash2(id), h2 = hash2(id + 17.31), h3 = hash2(id + 41.77), h4 = hash2(id + 7.13);
        if (h1 > 0.28) return 0.0;
        float ang = h2 * 6.2832 + rt * (0.5 + h3 * 1.5), tt = h3 * 2.0 - 1.0;
        vec3 ng = normalize(nb + vec3(cos(ang), 0.0, sin(ang)) * sig * (0.3 + 2.4 * tt * tt));
        float NdH = max(dot(ng, Hh), 0.0), a2 = 0.0009, dd = NdH * NdH * (a2 - 1.0) + 1.0;
        return a2 / (3.14159 * dd * dd) * (0.25 + 1.5 * h4 * h4);
      }
      void main(){
        vec3 V = vWorld - cameraPosition; float dist = length(V); V /= dist;
        float fade = 1.0 - smoothstep(25.0, 500.0, dist);
        vec2 p = vWorld.xz * 0.22;
        vec2 dn = nm(p + vec2(rippleTime * 0.021, rippleTime * 0.013)) * 0.42 + nm(p * 2.3 - vec2(rippleTime * 0.017, -rippleTime * 0.026)) * 0.16
                + nm(p * 0.31 + vec2(-rippleTime * 0.006, rippleTime * 0.009)) * 0.8;
        vec3 wn = normalize(vN);
        vec3 n = normalize(vec3(wn.x / wn.y - dn.x * 0.27 * nStr * fade, 1.0, wn.z / wn.y - dn.y * 0.27 * nStr * fade));
        vec3 R = reflect(V, n);
        float g0 = -V.y, gr = clamp(R.y, 0.0, 1.0), g = mix(g0, gr, 0.5 * smoothstep(0.0, 0.1, g0));
        vec2 sxz = normalize(sunDir.xz + vec2(1e-4));
        float toSun = dot(vec2(-n.x, -n.z), -sxz);
        float crest = smoothstep(-0.12, 0.28, vH) * fade;
        float lit = clamp(0.45 + 2.6 * dot(vec2(n.x, n.z), -sxz) * -1.0 + 1.1 * vH, 0.0, 1.0);
        float big = vnoise(vWorld.xz * 0.035 + vec2(time * 0.01, -time * 0.007)), big2 = vnoise(vWorld.xz * 0.08 - vec2(time * 0.013, 0.0));
        vec3 col = mix(cTrough, cFace, lit);
        col = mix(cDeep, col, smoothstep(0.03, 0.16, g) * (0.75 + 0.25 * big));
        float sss = crest * smoothstep(-0.1, 0.35, toSun) * smoothstep(0.02, 0.12, g);
        col = mix(col, mix(cTeal, cGreen, big2), clamp(sss * 0.55, 0.0, 0.6));
        col = mix(col, cHor, (1.0 - smoothstep(0.0, 0.02, g0)) * 0.85);
        // micro-facets: three fine normal layers moving in different directions, faded by pixel footprint (lost slope -> roughness)
        float fw = max(length(fwidth(vWorld.xz)), 1e-4), rt = rippleTime * twk;
        vec2 q1 = vWorld.xz * 0.93, q2 = mat2(0.8, -0.6, 0.6, 0.8) * vWorld.xz * 2.37, q3 = mat2(0.28, 0.96, -0.96, 0.28) * vWorld.xz * 5.71;
        float f1 = 1.0 - smoothstep(0.015, 0.1, fw * 0.93), f2 = 1.0 - smoothstep(0.015, 0.1, fw * 2.37), f3 = (1.0 - smoothstep(0.015, 0.1, fw * 5.71)) * detail;
        vec2 dF = nm(q1 + vec2(rt * 0.11, rt * 0.047)) * 0.5 * f1 + nm(q2 + vec2(-rt * 0.093, rt * 0.131)) * 0.36 * f2;
        if (f3 > 0.001) dF += nm(q3 + vec2(rt * 0.21, -rt * 0.157)) * 0.26 * f3;
        float S = 0.36 * nStr;
        float sig2 = (0.25 * (1.0 - f1) + 0.13 * (1.0 - f2) + 0.068 * (1.0 - f3)) * S * S;
        vec3 nf = normalize(vec3(n.x / n.y - dF.x * S, 1.0, n.z / n.y - dF.y * S));
        // Fresnel sky + soft cloud reflection, deep see-through water near the viewer
        vec3 Rf = reflect(V, nf); float ry = abs(Rf.y);
        vec3 sky = mix(cHor, skyMid, smoothstep(0.0, 0.12, ry)); sky = mix(sky, skyTop, smoothstep(0.12, 0.4, ry));
        vec2 cp = Rf.xz / (ry + 0.1) * 1.1 + vec2(cloudT * 0.006, cloudT * 0.002);
        float cn = vnoise(cp * 1.4) * 0.62 + vnoise(cp * 2.9) * 0.38;
        sky = mix(sky, cloudCol, smoothstep(0.56, 0.84, cn) * smoothstep(0.0, 0.14, ry) * cloudAmt * 0.15);
        float NdV = max(dot(nf, -V), 0.0), Fv = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);
        col = mix(col, sky, clamp(Fv, 0.0, 0.35));
        // slow drifting patches: one area a little more teal, another a little more blue
        float pt = vnoise(vWorld.xz * 0.011 + vec2(time * 0.0023, -time * 0.0017)) * 2.0 - 1.0;
        col *= vec3(1.0 - 0.04 * pt, 1.0 + 0.1 * pt, 1.0 - 0.1 * pt);
        // crest height near the local maximum (0 trough .. 1 crest)
        float hN = clamp(vH / (0.42 * max(waveScale, 0.2)) * 0.5 + 0.5, 0.0, 1.0);
        // glossy silk sheen on the faces that look toward the sun
        float sheen = pow(max(dot(normalize(vec3(R.x, max(R.y, 0.0) * 0.6, R.z)), normalize(vec3(sunDir.x, sunDir.y * 0.6, sunDir.z))), 0.0), 22.0)
                    * smoothstep(-0.15, 0.35, toSun) * smoothstep(0.25, 0.8, hN) * (1.0 - smoothstep(40.0, 360.0, dist));
        col += cSheen * sheen * sheenAmt * 0.5;
        col *= mix(0.8, 1.0, smoothstep(0.1, 0.6, hN));
        // GGX sun specular per facet: sparkles near, a dense band toward the horizon (roughness grows with the filtered-away slopes)
        float spec = 0.0;
        if (glitter > 0.0) {
          vec3 Hh = normalize(sunDir - V);
          float a = 0.07 + 0.03 * vnoise(vWorld.xz * 0.37 + rt * 0.05), a2 = a * a + sig2 * 2.0;
          float NdH = max(dot(nf, Hh), 0.0), dd = NdH * NdH * (a2 - 1.0) + 1.0;
          float D = a2 / (3.14159 * dd * dd);
          float Fs = 0.02 + 0.98 * pow(1.0 - max(dot(-V, Hh), 0.0), 5.0);
          float sig = sqrt(sig2 + 0.01), lv = log2(fw * 3.0), L0 = floor(lv), cs = exp2(L0);
          float G = glintCell(vWorld.xz, cs, nf, Hh, sig, rt * 0.9);
          if (detail > 0.5) G = mix(G, glintCell(vWorld.xz + 0.37, cs * 2.0, nf, Hh, sig, rt * 0.7), lv - L0);
          spec = (D * 0.22 + G) * Fs / (4.0 * max(NdV, 0.12)) * step(0.0, dot(nf, sunDir));
          spec *= smoothstep(-0.03, 0.02, sunDir.y);
          spec = min(spec * sunI, 24.0) * glitter;
        }
        if (foamAmt > 0.001) {
          float hn = vH / (0.42 * max(waveScale, 0.2)) + (vnoise(vWorld.xz * 0.45 + vec2(time * 0.05, -time * 0.08)) - 0.5) * 0.9;
          float streak = vnoise(vec2(vWorld.x * 1.6, vWorld.z * 0.7) + vec2(0.0, -time * 0.35)) * vnoise(vWorld.xz * 3.1 - vec2(time * 0.1, 0.0));
          float foam = smoothstep(0.86, 0.97, hn) * smoothstep(0.3, 0.45, streak) * foamAmt * (1.0 - smoothstep(10.0, 60.0, dist));
          col = mix(col, cFoam, clamp(foam * 1.8, 0.0, 0.8));
        }
        #ifdef USE_FOG
          float fogF = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          col = mix(col, cHor * 1.08, fogF);
          spec *= 1.0 - 0.6 * fogF;
        #endif
        col += cGlint * spec;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.frustumCulled = false;
  scene.add(water);

  // ---------- Underwater (same camera, clipped below the surface, rendered into underRT) ----------
  const underBgMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { cTop: CU(), cMid: CU(), cBot: CU(), tanHalf: { value: 0.4877 } },
    vertexShader: "varying vec3 vView; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vView = mv.xyz; gl_Position = projectionMatrix * mv; }",
    fragmentShader: `uniform vec3 cTop, cMid, cBot; uniform float tanHalf; varying vec3 vView;
      void main(){ float h = vView.y / max(-vView.z, 1e-3) / tanHalf;
        vec3 c = mix(cTop, cMid, smoothstep(-0.46, -0.72, h)); c = mix(c, cBot, smoothstep(-0.72, -1.0, h));
        gl_FragColor = vec4(c, 1.0); }` });
  const underBg = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), underBgMat);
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
    g.position.set((srn() - 0.5) * 8, 0, -1.5 - srn() * 7);
    g.userData = { tilt: 0.12 + srn() * 0.14, ph: srn() * 6 };
    g.add(new THREE.Mesh(geo, shaftMat)); shafts.add(g);
  }
  const MOTES = 260;
  const motes = (() => {
    const pos = new Float32Array(MOTES * 3);
    for (let i = 0; i < MOTES; i++) { pos[i * 3] = (srn() - 0.5) * 6; pos[i * 3 + 1] = -0.1 - srn() * 1.1; pos[i * 3 + 2] = -0.6 - srn() * 5; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({ map: dotTex, size: 0.03, color: 0xdcefff, transparent: true, depthWrite: false, opacity: 0.4 }));
  })();
  const underOnly = [underBg, shafts, motes];
  underOnly.forEach((o) => { o.visible = false; scene.add(o); });
  let shaftAmt = 0;

  // ---------- Render targets + composite ----------
  const aboveRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const underRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const drops = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)), dropV = new Array(6).fill(0);
  const compMat = new THREE.ShaderMaterial({
    uniforms: { exposure: { value: EXPOSURE }, storm: { value: 0 }, starAmt: { value: 1 }, cHalo: { value: new THREE.Color(1, 1, 1) }, tAbove: { value: aboveRT.texture }, tUnder: { value: underRT.texture }, lineH: { value: new Array(10).fill(0) }, drops: { value: drops },
      split: { value: SPLIT }, px: { value: 1 / window.innerHeight }, aspect: { value: camera.aspect }, time: { value: 0 }, wash: { value: 0 }, washPh: { value: 0 },
      cCaus: CU(), cTopU: CU(), caus: { value: 1 }, cHL: CU(), hlA: { value: 0.3 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D tAbove, tUnder; uniform float lineH[10]; uniform vec4 drops[6]; uniform float starAmt; uniform vec3 cHalo;
      uniform float split, px, aspect, time, caus, wash, washPh, exposure, hlA, storm; uniform vec3 cCaus, cTopU, cHL; varying vec2 vUv;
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
        float w = wash * (0.75 + 0.25 * sin(uv.x * 5.0 + washPh)) * (0.85 + 0.15 * sin(uv.x * 17.0 - washPh * 2.0));
        float b = split + lineAt(uv.x) + w + px * (2.0 * sin(uv.x * 31.0 - time * 2.3) + 1.2 * sin(uv.x * 57.0 + time * 3.1) + sin(uv.x * 13.0 + time * 1.4));
        float dy = (uv.y - b) / px;
        float near = 1.0 - smoothstep(0.0, 18.0, abs(dy));
        vec2 wob = vec2(sin(uv.y * 140.0 + time * 3.0) + sin(uv.x * 90.0 - time * 2.2), cos(uv.x * 120.0 + time * 2.6)) * px * 1.6 * near;
        vec2 dOff = vec2(0.0); float rim = 0.0;
        for (int i = 0; i < 6; i++) {
          vec4 d = drops[i];
          if (d.w <= 0.0) continue;
          vec2 q = (uv - d.xy) * vec2(aspect, 1.0); float l = length(q);
          if (l < d.z) { vec2 n = q / d.z; float k = sqrt(max(0.0, 1.0 - dot(n, n)));
            dOff -= n * (1.0 - k) * d.z * 0.7 * d.w / vec2(aspect, 1.0); rim += smoothstep(0.7, 1.0, l / d.z) * 0.12 * d.w; }
        }
        vec3 above = texture2D(tAbove, uv + wob + dOff).rgb;
        vec3 bl = vec3(0.0);
        for (int i = 0; i < 12; i++) {
          float a = float(i) * 2.39996, r = 1.5 + float(i) * 0.42;
          bl += max(texture2D(tAbove, uv + vec2(cos(a) / aspect, sin(a)) * px * r).rgb - 7.0, 0.0) * (1.0 - float(i) / 13.0);
        }
        above += min(bl * 0.018, vec3(0.8)) * cHalo;
        if (starAmt > 0.0) {
          vec3 st = vec3(0.0);
          for (int i = 1; i <= 5; i++) {
            float r = float(i) * 1.8, w = 1.0 - float(i) / 6.0; vec2 ox = vec2(px * r / aspect, 0.0), oy = vec2(0.0, px * r);
            st += (max(texture2D(tAbove, uv + ox).rgb - 6.0, 0.0) + max(texture2D(tAbove, uv - ox).rgb - 6.0, 0.0)
                 + max(texture2D(tAbove, uv + oy).rgb - 6.0, 0.0) + max(texture2D(tAbove, uv - oy).rgb - 6.0, 0.0)) * w;
          }
          above += min(st * 0.05 * starAmt, vec3(0.9)) * cHalo;
        }
        vec2 uw = uv + wob + vec2(sin(uv.y * 9.0 + time * 0.6), cos(uv.x * 7.0 - time * 0.5)) * px * 1.5;
        vec3 under = texture2D(tUnder, uw).rgb;
        float below = max(b - uv.y, 0.0);
        vec2 cp = vec2(uv.x * aspect, uv.y) * 16.0;
        float ca = pow(abs(sin(cp.x + sin(cp.y * 1.3 + time * 0.9) * 1.6 + time * 0.6) * sin(cp.y * 1.1 + sin(cp.x * 0.9 - time * 0.7) * 1.6 - time * 0.5)), 6.0);
        under += cCaus * ca * caus * 0.05 * (1.0 - smoothstep(0.0, 0.12, below));
        under += cTopU * 0.18 * (1.0 - smoothstep(0.0, 0.035, below)) + vec3(-0.02, 0.03, 0.01) * (1.0 - smoothstep(0.0, 0.06, below));
        under *= 1.0 - 0.22 * exp(-pow((-dy - 4.0) / 2.2, 2.0));
        vec3 col = srgb(aces(mix(under, above, smoothstep(-1.2, 1.2, dy))));
        col = mix(col, cHL, hlA * exp(-pow(dy / 1.4, 2.0)));
        col = mix(col, vec3(dot(col, vec3(0.3, 0.59, 0.11))), storm * 0.3) * (1.0 - 0.15 * storm);
        gl_FragColor = vec4(col + rim, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const compScene = new THREE.Scene(), compCam = new THREE.Camera();
  const compQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compMat);
  compQuad.frustumCulled = false; compScene.add(compQuad);

  // ---------- Quality levels (Auto adapts to the real frame rate) ----------
  const LEVELS = [
    { pr: 2, under: 0.6, bottles: 1, parts: 1, shafts: 1, glitter: 1, msaa: 4 },
    { pr: 2, under: 0.6, bottles: 0.5, parts: 1, shafts: 1, glitter: 1, msaa: 4 },
    { pr: 2, under: 0.5, bottles: 0.5, parts: 1, shafts: 1, glitter: 1, msaa: 0 },
    { pr: 1.5, under: 0.5, bottles: 0.5, parts: 0.4, shafts: 0, glitter: 1, msaa: 0 },
    { pr: 1, under: 0.45, bottles: 0.5, parts: 0.4, shafts: 0, glitter: 1, msaa: 0 },
  ];
  const LIGHT = 3;
  let qMode = quality === "low" ? "light" : quality, level = -1, pendingLevel = -1, saver = startLight;
  const estimate = () => {
    let gpu = "";
    try { const gl = renderer.getContext(), ext = gl.getExtension("WEBGL_debug_renderer_info"); gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ""; } catch { /* no info */ }
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 4;
    const small = Math.min(window.screen.width, window.screen.height) < 900;
    const handheld = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && small) || (window.matchMedia("(pointer: coarse)").matches && small);
    if (saver || handheld) return LIGHT;
    if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) return 2;
    if (window.screen.width * window.devicePixelRatio > 3000) return 1;
    return 0;
  };
  const startLevel = () => (qMode === "high" ? 0 : qMode === "light" ? LIGHT : estimate());
  const mon = { acc: 0, n: 0, low: 0, high: 0, cool: 2.5, upAt: -1e9, noUp: 0 };
  navigator.getBattery?.().then((b) => {
    const check = () => { const on = !b.charging && b.level <= 0.2; if (on && !saver) { saver = true; if (qMode === "auto" && level < LIGHT) pendingLevel = LIGHT; } };
    check(); b.addEventListener?.("levelchange", check); b.addEventListener?.("chargingchange", check);
  }).catch(() => {});
  function sizeRT() {
    const pr = renderer.getPixelRatio(), W = window.innerWidth, H = window.innerHeight, s = LEVELS[Math.max(level, 0)].under;
    aboveRT.setSize(Math.floor(W * pr), Math.floor(H * pr));
    underRT.setSize(Math.max(1, Math.floor(W * pr * s)), Math.max(1, Math.floor(H * pr * s)));
    compMat.uniforms.px.value = 1 / H; compMat.uniforms.aspect.value = W / H;
  }
  function applyLevel(l) {
    const prev = level; level = l;
    const Lv = LEVELS[l];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, Lv.pr));
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (aboveRT.samples !== Lv.msaa && renderer.capabilities.isWebGL2) { aboveRT.dispose(); aboveRT.samples = Lv.msaa; }
    sizeRT();
    motes.geometry.setDrawRange(0, Math.floor(MOTES * Lv.parts));
    if (prev < 0 || LEVELS[prev].bottles !== Lv.bottles) placed = false;
    canvas.dataset.quality = String(l);
  }
  function monitor(rawDt) {
    if (qMode !== "auto" || document.hidden || rawDt > 0.5 || trans || seq) return;
    if (mon.cool > 0) { mon.cool -= rawDt; return; }
    mon.acc += rawDt; mon.n++;
    if (mon.acc < 0.5) return;
    const f = mon.n / mon.acc, w = mon.acc, now = performance.now() / 1000;
    mon.acc = 0; mon.n = 0;
    mon.low = f < 45 ? mon.low + w : 0;
    mon.high = f >= 58 ? mon.high + w : 0;
    const ceil = saver ? LIGHT : 0;
    if (mon.low >= 3 && level < LEVELS.length - 1) {
      if (now - mon.upAt < 15) mon.noUp = now + 90;
      pendingLevel = level + 1; mon.low = mon.high = 0; mon.cool = 2;
    } else if (mon.high >= 10 && level > ceil && now > mon.noUp) {
      pendingLevel = level - 1; mon.upAt = now; mon.low = mon.high = 0; mon.cool = 2;
    }
  }

  const dirLight = new THREE.DirectionalLight(0xffffff, 1); scene.add(dirLight);
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x333333, 0.5); scene.add(hemiLight);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(skyDome.geometry, skyMat));
  let envRT = null;

  let placed = false;
  const bottles = createBottles({ THREE, scene, renderer, track, count: () => (isMobile ? 18 : Math.max(18, Math.round(35 * LEVELS[Math.max(level, 0)].bottles))) });
  const creatures = createCreatures({ THREE, scene, track, wave: (x, z, tt) => wave(x, z, tt, cwv), bottles, busyBottle: () => seq?.b, reduceMotion, isMobile });
  const cwv = { x: 0, z: 0, h: 0, nx: 0, ny: 1, nz: 0 };

  let mode = mode0;
  const halfView = () => Math.min(THREE.MathUtils.degToRad(58), Math.atan(Math.tan(THREE.MathUtils.degToRad(26)) * camera.aspect) - THREE.MathUtils.degToRad(4));
  let half = halfView();

  // ---------- Time of day (colour plan; display targets mapped through T) ----------
  const STATES = {
    day: { elev: 14, az: window.innerWidth / window.innerHeight > 1.2 ? 166 : 172, gH: 0.06,
      skyTop: T(0x2f78b0), skyMid: T(0x62a9d3), skyGlow: T(0x98c7e0), skyHor: T(0xcfe6ee), sun: T(0xfff6e2), discR: 0.026, glowI: 0.25,
      seaHor: T(0x5d9cc0), seaMid: T(0x2e74a4), seaNear: T(0x124f7c),
      wTrough: T(0x0a2433), wFace: T(0x40637a), wDeep: T(0x1a5f9e), wTeal: T(0x1b8a8f), wGreen: T(0x2e9e8a), wRefl: T(0x7cc3e6), wGlint: T(0xfff6e2).multiplyScalar(10), wSheen: T(0xd8cba8).multiplyScalar(0.8), sheenAmt: 0.3, halo: new THREE.Color(1, 0.98, 0.94), duskK: 0, path: T(0xffffff), pathAmt: 0.03, glitter: 1,
      hl: C(0xe9f7fb), uTop: T(0x3aa6c6), uMid: T(0x1a7aa3), uBot: T(0x0a3a5c), uFogD: 0.3, shaft: T(0xa6e3f2), shaftAmt: 0.06, caus: 1,
      glass: C(0xd9eef0), cork: C(0xb07a4a), paper: C(0xe9dcbf),
      lightC: C(0xfff6e2), lightI: 1.0, hemiC: C(0xcfe6ee), hemiG: C(0x124f7c), hemiI: 1.1,
      cloudAmt: 0.5, cloudCol: T(0xf5f9fb), cloudShade: T(0xc6d9e6), islandAmt: 0.5, islandCol: T(0x8fb2bf),
      fogD: 0.0035, scale: 1, ripple: 0.9,
      bFill: 0, bRim: 0, bFres: 0, bFresA: 0, bSpec: 0, bEmis: 0, bUnder: 0, glassO: 0.27, glassEnv: 2.4 },
    dusk: { elev: 0.7, az: 174, gH: 0.035,
      skyTop: T(0x2b2f5c), skyMid: T(0x7b5e92), skyGlow: T(0xe7a59a), skyHor: T(0xf6c9a8), sun: T(0xffd7ad), discR: 0.026, glowI: 0.45,
      seaHor: T(0xb08a96), seaMid: T(0x5a5478), seaNear: T(0x20264a),
      wTrough: T(0x1d292d), wFace: T(0x4a4a6e), wDeep: T(0x3b3f6e), wTeal: T(0x4f5f8a), wGreen: T(0x6a5f8c), wRefl: T(0xd9a8a4), wGlint: T(0xfcedaf).multiplyScalar(8), wSheen: T(0xc79a68).multiplyScalar(1.2), sheenAmt: 0.5, halo: new THREE.Color(1, 0.82, 0.5), duskK: 1, path: T(0xffc79a), pathAmt: 0.9, glitter: 0.75,
      hl: C(0xf3d9d2), uTop: T(0x4b5f86), uMid: T(0x2c3a62), uBot: T(0x0f1730), uFogD: 0.3, shaft: T(0xd4adc3), shaftAmt: 0.07, caus: 0.5,
      glass: C(0xe3d6dc), cork: C(0x9c6a45), paper: C(0xe6d2bf),
      lightC: C(0xffd7ad), lightI: 0.75, hemiC: C(0xd2bcc0), hemiG: C(0x20264a), hemiI: 0.85,
      cloudAmt: 0.45, cloudCol: T(0xf3b2a6), cloudShade: T(0x6d4f78), islandAmt: 0.65, islandCol: T(0x4a3c55),
      fogD: 0.0035, scale: 0.9, ripple: 0.6,
      bFill: 0.8, bRim: 1.4, bFres: 0.5, bFresA: 0.5, bSpec: 2.0, bEmis: 0.25, bUnder: 0.4, glassO: 0.42, glassEnv: 3.2 },
  };
  const NEXT = { day: "dusk", dusk: "day" };
  const live = Object.fromEntries(Object.entries(STATES.day).map(([k, v]) => [k, v?.clone ? v.clone() : v]));
  const L = THREE.MathUtils.lerp;
  function mixStates(a, b, k) {
    for (const key of Object.keys(a)) {
      const va = a[key], vb = b[key];
      if (va.isColor) live[key].lerpColors(va, vb, k);
      else live[key] = L(va, vb, k);
    }
    return live;
  }
  const lin = new THREE.Color();
  function applyState(s) {
    sun.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - s.elev), THREE.MathUtils.degToRad(s.az));
    const ku = skyMat.uniforms;
    ku.sunDir.value.copy(sun); ku.gH.value = s.gH; ku.discR.value = s.discR; ku.glowI.value = s.glowI;
    ku.cTop.value.copy(s.skyTop); ku.cMid.value.copy(s.skyMid); ku.cGlow.value.copy(s.skyGlow); ku.cHor.value.copy(s.skyHor); ku.cSun.value.copy(s.sun);
    const ou = overlayMat.uniforms;
    ou.cloudAmt.value = s.cloudAmt; ou.islandAmt.value = s.islandAmt; baseCloud = s.cloudAmt;
    ou.cloudCol.value.copy(s.cloudCol); ou.cloudShade.value.copy(s.cloudShade); ou.islandCol.value.copy(s.islandCol);
    const wu = waterMat.uniforms;
    baseScale = s.scale; sea.ripple = s.ripple;
    wu.sunDir.value.copy(sun);
    wu.cHor.value.copy(s.seaHor); ['Trough', 'Teal', 'Green', 'Refl', 'Glint', 'Sheen'].forEach((k) => wu[`c${k}`].value.copy(s[`w${k}`])); baseDeep.copy(s.wDeep); baseFace.copy(s.wFace); wu.cPath.value.copy(s.path); wu.pathAmt.value = s.pathAmt; wu.sheenAmt.value = s.sheenAmt; compMat.uniforms.cHalo.value.copy(s.halo); duskK = s.duskK; baseUTop.copy(s.uTop); baseUMid.copy(s.uMid);
    glitterAmt = s.glitter;
    fogA.color.copy(s.skyHor); fogA.density = s.fogD;
    fogU.color.copy(s.uMid); fogU.density = s.uFogD;
    underBgMat.uniforms.cTop.value.copy(s.uTop); underBgMat.uniforms.cMid.value.copy(s.uMid); underBgMat.uniforms.cBot.value.copy(s.uBot);
    const cu = compMat.uniforms;
    cu.cCaus.value.copy(s.shaft); cu.cTopU.value.copy(s.uTop); cu.caus.value = s.caus; cu.cHL.value.copy(s.hl);
    shaftMat.color.copy(s.shaft); shaftAmt = s.shaftAmt;
    motes.material.color.copy(s.shaft);
    dirLight.color.copy(lin.copy(s.lightC).convertSRGBToLinear()); dirLight.intensity = s.lightI;
    dirLight.position.copy(sun).multiplyScalar(100);
    hemiLight.color.copy(lin.copy(s.hemiC).convertSRGBToLinear()); hemiLight.groundColor.copy(lin.copy(s.hemiG).convertSRGBToLinear()); hemiLight.intensity = s.hemiI;
    bottles.tint(s.glass, s.cork, s.paper);
    const B = bottles.BK;
    B.bkFill.value = s.bFill; B.bkRim.value = s.bRim; B.bkFres.value = s.bFres; B.bkFresA.value = s.bFresA;
    B.bkSpec.value = s.bSpec; B.bkEmis.value = s.bEmis;
    bottles.glass.o = s.glassO; bottles.glass.env = s.glassEnv;
  }
  let glitterAmt = 1, baseScale = 1, baseCloud = 0.5, cloudT = 0;
  // ---------- Sea moods (calm = the original look; values relative to it) ----------
  const MOOD_FX = {
    peaceful: { scale: 0.75, q: 0.8, foam: 0, dark: 0, drift: 0.8, cloud: 0, ripple: 0.7, nStr: 0.55, rock: 0.7, gust: 0, spray: 0 },
    calm: { scale: 1, q: 1, foam: 0.06, dark: 0, drift: 1, cloud: 0, ripple: 1, nStr: 1, rock: 1, gust: 0, spray: 0 },
    rough: { scale: 1.4, q: 1.3, foam: 0.45, dark: 0.25, drift: 1.6, cloud: 0.1, ripple: 1.3, nStr: 1.3, rock: 1.4, gust: 0, spray: 0.4 },
    stormy: { scale: 1.75, q: 1.45, foam: 0.85, dark: 1, drift: 3.2, cloud: 0.3, ripple: 1.8, nStr: 1.6, rock: 1.5, gust: 1, spray: 1 },
  };
  const wx = { ...MOOD_FX.calm }, wxFrom = { ...wx };
  // ---------- Sea colour looks: the water slowly drifts between them ----------
  const LOOKS = Object.fromEntries(Object.entries({ ocean: [0x1a5f9e, 0x2e74a4], teal: [0x135f63, 0x1b8a8f], green: [0x1c5e52, 0x2e9e8a], turquoise: [0x12708a, 0x3aa6c6], navy: [0x0f2a45, 0x1d4e72] })
    .map(([k, [d, f]]) => [k, { deep: T(d), face: T(f) }]));
  const colorSec = /[?&]debug=1/.test(window.location.search) ? Number(new URLSearchParams(window.location.search).get("colorsec")) || 0 : 0;
  const baseDeep = new THREE.Color(), baseFace = new THREE.Color(), baseUTop = new THREE.Color(), baseUMid = new THREE.Color();
  const lookDeep = new THREE.Color(), lookFace = new THREE.Color(), fromDeep = new THREE.Color(), fromFace = new THREE.Color(), tmpC = new THREE.Color(), WHITE = new THREE.Color(1, 1, 1);
  let duskK = 0, seaLook = Math.random() < 0.5 ? "ocean" : "teal", lookK = 1, lookT0 = 0, lookDur = 30, lookNext = performance.now() + 1000 * (colorSec || 120 + Math.random() * 120);
  lookDeep.copy(LOOKS[seaLook].deep); lookFace.copy(LOOKS[seaLook].face);
  function pickLook() {
    const w = { ocean: 1, teal: 1, green: 1, navy: 1, turquoise: duskK < 0.5 && moodName !== "rough" && moodName !== "stormy" ? 0.7 : 0 };
    if (moodName === "rough" || moodName === "stormy") { w.navy *= 3; w.teal *= 3; }
    if (moodName === "peaceful") { w.ocean *= 3; w.turquoise *= 3; }
    w[seaLook] = 0;
    let r = Math.random() * Object.values(w).reduce((s, v) => s + v, 0);
    for (const [k, v] of Object.entries(w)) if ((r -= v) <= 0) return k;
    return "ocean";
  }
  function setLook(k) { fromDeep.copy(lookDeep); fromFace.copy(lookFace); seaLook = k; lookK = 0; lookT0 = performance.now(); lookDur = colorSec ? Math.min(30, colorSec / 2) : 30; }
  function stepLook() {
    const now = performance.now();
    if (now > lookNext) { setLook(pickLook()); lookNext = now + 1000 * (colorSec || 120 + Math.random() * 120); }
    if (lookK < 1) {
      lookK = Math.min(1, (now - lookT0) / (lookDur * 1000));
      const e = lookK * lookK * (3 - 2 * lookK);
      lookDeep.lerpColors(fromDeep, LOOKS[seaLook].deep, e); lookFace.lerpColors(fromFace, LOOKS[seaLook].face, e);
    }
    const wu = waterMat.uniforms, dk = duskK * 0.6;
    wu.cDeep.value.lerpColors(lookDeep, baseDeep, dk); wu.cFace.value.lerpColors(lookFace, baseFace, dk);
    const ub = underBgMat.uniforms;
    ub.cTop.value.copy(baseUTop).lerp(tmpC.copy(lookFace).lerp(WHITE, 0.12), 0.55 * (1 - dk));
    ub.cMid.value.copy(baseUMid).lerp(tmpC.copy(lookDeep).lerp(WHITE, 0.08), 0.5 * (1 - dk));
    fogU.color.copy(ub.cMid.value);
  }
  // Gentle visual shifts while reading a letter (sad/grieving dim + rain rings, joyful/hopeful more glitter, anxious choppy then smooth).
  const lf = { dark: 0, glit: 0, chop: 0, rain: 0 }, lfT = { dark: 0, glit: 0, rain: 0 };
  let chopT0 = -1;
  function setLetterMood(e) {
    lfT.dark = e === "sad" || e === "grieving" ? 1 : 0; lfT.rain = lfT.dark;
    lfT.glit = e === "joyful" || e === "hopeful" ? 1 : 0;
    chopT0 = e === "anxious" ? performance.now() : -1;
  }
  const ringGeo = new THREE.RingGeometry(0.8, 1, 32), rings = [];
  ringGeo.rotateX(-Math.PI / 2); track(ringGeo);
  function stepLetterFx(dt) {
    const k = Math.min(1, dt * 0.8);
    for (const key in lfT) lf[key] += (lfT[key] - lf[key]) * k;
    const ct = chopT0 < 0 ? 1 : (performance.now() - chopT0) / 20000;
    lf.chop += ((chopT0 < 0 || ct >= 1 ? 0 : 1 - ct * ct * (3 - 2 * ct)) - lf.chop) * Math.min(1, dt * 2);
    if (lf.rain > 0.4 && rings.length < 14 && Math.random() < dt * 4 * lf.rain) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xdbe7ee, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      m.userData.x = (Math.random() - 0.5) * 3; m.userData.z = -0.9 - Math.random() * 3; m.userData.age = 0;
      scene.add(m); rings.push(m);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i], u = r.userData; u.age += dt;
      const s = 0.02 + u.age * 0.16; r.scale.set(s, 1, s);
      r.position.set(u.x, wave(u.x, u.z, t).h + 0.004, u.z);
      r.material.opacity = 0.45 * Math.max(0, 1 - u.age / 1.1) * Math.min(1, u.age * 10);
      if (u.age > 1.1) { scene.remove(r); r.material.dispose(); rings.splice(i, 1); }
    }
  }
  let wxTo = MOOD_FX.calm, wxK = 1, wxDur = 0, wxT0 = 0, moodName = "calm";
  function setMood(name, secs = 20) {
    if (!MOOD_FX[name]) return;
    moodName = name; Object.assign(wxFrom, wx); wxTo = MOOD_FX[name]; wxK = secs > 0 ? 0 : 1; wxDur = secs; wxT0 = performance.now();
    if (secs <= 0) Object.assign(wx, wxTo);
  }
  function stepMood() {
    if (wxK >= 1) return;
    wxK = Math.min(1, (performance.now() - wxT0) / (wxDur * 1000));
    const e = wxK * wxK * (3 - 2 * wxK);
    for (const k in wx) wx[k] = L(wxFrom[k], wxTo[k], e);
  }
  function refreshEnv() {
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene);
    scene.environment = envRT.texture;
  }

  const SWITCH_DUR = 2.5;
  let current = null, trans = null;
  function switchTo(k) {
    if (k === "night") k = "dusk";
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
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunGlow.scale.setScalar(SUN_D * 0.2);
  const sunHit = new THREE.Mesh(new THREE.SphereGeometry(SUN_D * Math.tan(THREE.MathUtils.degToRad(isMobile ? 5.2 : 4.5)), 12, 8),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, fog: false }));
  scene.add(sunGlow, sunHit);
  let sunHov = 0;

  // Ritual: arrive → twist cork → tip & slide → float to centre → untie twine → unroll. Each step plays itself; drags drive it.
  const T_ = { flyEnd: 1.0, u0: 1.0, u1: 2.0, ti0: 2.0, ti1: 2.3, s0: 2.3, s1: 3.0, h0: 3.0, h1: 3.5, tw0: 3.5, tw1: 4.4, back1: 4.05, c0: 4.4, c1: 5.4, end: 5.4 };
  const STAGES = [["arrive", 0, T_.flyEnd], ["cork", T_.u0, T_.u1], ["tip", T_.ti0, T_.s1], ["float", T_.h0, T_.h1], ["twine", T_.tw0, T_.tw1], ["unroll", T_.c0, T_.c1]];
  const stageAt = (x) => STAGES.find(([, a, b]) => x < b - 1e-4) || ["open", T_.end, T_.end];
  const seg = (x, a, b) => THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  const sm = (x) => x * x * (3 - 2 * x);
  const ease3 = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const pickE = (x) => (x <= T_.flyEnd ? ease3(x / T_.flyEnd) : x <= T_.h0 ? 1 : ease3(1 - seg(x, T_.h0, T_.back1)));
  const SCROLL_H = 0.165, CARD_D = 0.65;
  let seq = null, cardFrac = 0.62, lastU = -1;

  // ---------- Interaction ----------
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  const look = { x: 0, y: 0 }, lookTarget = { x: 0, y: 0 };
  let hovered = null, sunHover = false;
  const busy = () => !!seq;
  const pickable = () => bottles.list.filter((b) => !b.userData.leaving);
  const pick = (b) => {
    if (seq || !b || (canPick && !canPick())) return;
    hovered = null; sunHover = false; tipEl.classList.remove("on"); canvas.style.cursor = "default";
    const u = b.userData;
    seq = { b, t: 0, dir: 1, drag: null, hold: 0, stage: "" };
    onPick(u.letter, u.id);
    onSound?.("bottle-lift");
    if (reduceMotion || instant?.()) { seq.t = T_.end; lastU = 1; onStage?.("open"); onProgress(1); if (reduceMotion) return; }
    scene.add(u.scroll);
    u.scrollMats.forEach((mt) => { mt.transparent = true; mt.opacity = 1; mt.needsUpdate = true; });
  };
  // Skip: jump straight to the open letter.
  const skip = () => { if (seq && seq.dir > 0) { seq.t = T_.end; seq.drag = null; } };
  const advance = (k) => { if (seq && seq.dir > 0 && seq.stage === k) { const s = STAGES.find((x) => x[0] === k); seq.t = Math.max(seq.t, s[1] + (s[2] - s[1]) * 0.6); } };
  const ritualDown = (e) => {
    if (!seq || seq.dir < 0 || reduceMotion || !["cork", "tip", "unroll", "twine"].includes(seq.stage)) return;
    if (e.target.closest?.("button, a, [data-no-ritual]")) return;
    seq.drag = { x: e.clientX, y: e.clientY, moved: 0 };
  };
  let lastSqueak = 0;
  const ritualMove = (e) => {
    const d = seq?.drag;
    if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY; d.moved += Math.abs(dx) + Math.abs(dy);
    const [k, a, b] = stageAt(seq.t), len = b - a;
    let inc = 0;
    if (k === "cork") {
      inc = ((Math.abs(dx) + Math.max(0, -dy)) / 260) * len;
      const now = performance.now(); if (inc > 0 && now - lastSqueak > 260) { lastSqueak = now; onSound?.("cork-close", 0.12); }
    } else if (k === "tip") inc = (Math.max(0, dy) / 220) * len;
    else if (k === "unroll") {
      inc = (dx / (window.innerWidth * 0.45)) * len * (seq.unrollDir || (seq.unrollDir = Math.sign(dx) || 1));
      const now = performance.now(); if (Math.abs(inc) > 0.002 && now - lastSqueak > Math.max(120, 420 - Math.abs(dx) * 12)) { lastSqueak = now; onSound?.("paper-slide", 0.18); }
    }
    else if (k === "twine" && d.moved > 18) { advance("twine"); seq.drag = null; return; }
    seq.t = THREE.MathUtils.clamp(seq.t + inc, a, b);
  };
  const ritualUp = () => {
    const d = seq?.drag;
    if (!d) return;
    seq.drag = null;
    const [k, a, b] = stageAt(seq.t);
    if (k === "twine") advance("twine");
    if (k === "unroll" && d.moved > 6 && (seq.t - a) / (b - a) < 0.5) { seq.t = Math.max(a, seq.t - 0.12); seq.hold = 0.9; }
  };
  window.addEventListener("pointerdown", ritualDown);
  window.addEventListener("pointermove", ritualMove);
  window.addEventListener("pointerup", ritualUp);
  window.addEventListener("pointercancel", ritualUp);
  const drips = [];
  const dripGeo = new THREE.SphereGeometry(0.006, 6, 4), dripMat = new THREE.MeshBasicMaterial({ color: 0xdfeef5, transparent: true, opacity: 0.85, fog: false });
  const sandMat = new THREE.MeshBasicMaterial({ color: 0xd8c193, fog: false });
  track(dripGeo); track(dripMat); track(sandMat);
  function spawnDrop(p, sand) {
    const d = new THREE.Mesh(dripGeo, sand ? sandMat : dripMat);
    d.position.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * (sand ? 0.02 : 0.12), -0.02, (Math.random() - 0.5) * 0.03));
    d.scale.setScalar(sand ? 0.45 + Math.random() * 0.4 : 0.7 + Math.random() * 0.6);
    d.userData.vy = sand ? -0.05 : 0; d.userData.vx = sand ? (Math.random() - 0.5) * 0.05 : 0; d.userData.life = sand ? 1.4 : 1.2;
    scene.add(d); drips.push(d);
  }
  function stepDrips(dt) {
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i], u = d.userData; u.life -= dt; u.vy -= 4.5 * dt; d.position.y += u.vy * dt; d.position.x += u.vx * dt;
      if (u.life <= 0 || d.position.y < -0.6) { scene.remove(d); drips.splice(i, 1); }
    }
  }
  function finishSeq() {
    const u = seq.b.userData;
    if (!reduceMotion) {
      u.g.add(u.scroll);
      u.scroll.position.set(0, 0, 0); u.scroll.quaternion.identity(); u.scroll.scale.set(1, 1, 1); u.scroll.visible = true;
      u.scrollMats.forEach((mt) => { mt.transparent = false; mt.opacity = 1; mt.needsUpdate = true; });
      u.cork.position.set(0, u.corkY, 0); u.cork.rotation.y = 0; u.mat.roughness = 0.03;
    }
    u.read = true; if (u.letter) u.letter.read = true; seq = null; lastU = -1; onStage?.(null, 0);
    onSound?.("bottle-splash");
    onProgress(0); onClosed();
  }
  const release = () => {
    if (!seq || seq.t < T_.c1) return;
    if (reduceMotion) { finishSeq(); return; }
    seq.dir = -1;
  };
  function setRay(e) {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
  }
  function hitBottle() {
    const list = pickable(), hits = raycaster.intersectObjects(list, true);
    if (!hits.length) return null;
    let o = hits[0].object; while (o && !list.includes(o)) o = o.parent;
    return o;
  }
  const updateHover = (e) => {
    if (seq || mode === "ambient") {
      hovered = null; sunHover = false; tipEl.classList.remove("on"); canvas.style.cursor = "default"; return;
    }
    setRay(e);
    const prevHover = hovered;
    hovered = !canPick || canPick() ? hitBottle() : null;
    if (hovered && hovered !== prevHover) onSound?.("glass-tink");
    sunHover = !hovered && !trans && raycaster.intersectObject(sunHit).length > 0;
    canvas.style.cursor = hovered || sunHover ? "pointer" : "default";
    tipEl.textContent = sunHover ? "Tap the sun" : "Read this letter";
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
    const c = creatures.tap(raycaster);
    if (c && c !== true && !c.userData.leaving) { pick(c); return; }
    if (c) return;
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
  const onWinMove = (e) => { if (e.target !== canvas && (hovered || sunHover)) { onLeave(); canvas.style.cursor = "default"; } };
  window.addEventListener("pointermove", onWinMove, true);
  window.addEventListener("resize", onResize);

  // ---------- Loop ----------
  const clock = new THREE.Clock();
  const fwd = new THREE.Vector3(), upV = new THREE.Vector3(), rightV = new THREE.Vector3(), target = new THREE.Vector3(), from = new THREE.Vector3();
  const qFace = new THREE.Quaternion(), qTwist = new THREE.Quaternion(), qRoll = new THREE.Quaternion(), qTilt = new THREE.Quaternion();
  const xAxis = new THREE.Vector3(1, 0, 0), tn = new THREE.Vector3(), eul = new THREE.Euler();
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const mLocal = new THREE.Matrix4(), mWorld = new THREE.Matrix4();
  const pA = new THREE.Vector3(), qA = new THREE.Quaternion(), sA = new THREE.Vector3();
  const pC = new THREE.Vector3(), sC = new THREE.Vector3(), lp = new THREE.Vector3(), lq = new THREE.Quaternion(), ls = new THREE.Vector3(1, 1, 1);
  let t = 0, rippleT = 0, raf = 0, wash = null, nextWash = 6;

  function poseBottle(b) {
    const u = b.userData, x = seq.t, e = pickE(x);
    target.copy(camera.position).addScaledVector(fwd, 1.55).addScaledVector(upV, 0.16);
    from.copy(b.position);
    b.position.lerpVectors(from, target, e);
    b.position.y += Math.sin(Math.PI * e) * (x <= T_.flyEnd ? 0.35 : 0.2);
    const tl = sm(seg(x, T_.ti0, T_.ti1)) * e;
    qTilt.setFromEuler(eul.set(0, 0.5 * tl, 0.35 * tl));
    qFace.copy(camera.quaternion).multiply(qTilt).multiply(qTwist.setFromAxisAngle(xAxis, Math.sin(t * 0.8) * 0.08 * (1 - tl) + 0.15));
    b.quaternion.slerp(qFace, e);
    u.g.rotation.z = L(u.g.rotation.z, Math.PI / 2, e);
    const c = x < T_.h0 ? sm(seg(x, T_.u0, T_.u1)) : 1 - sm(seg(x, T_.h0, T_.h0 + 0.45));
    const pop = x >= T_.u1 && x < T_.h0 ? 0.03 : 0;
    u.cork.position.set(0.075 * c * c + pop, u.corkY + 0.08 * c + pop, 0);
    u.cork.rotation.y = c * 5.5;
    u.mat.roughness = 0.03 + 0.22 * e;
  }
  function poseScroll() {
    const u = seq.b.userData, x = seq.t, s = u.scroll;
    const travel = 0.4 * ease3(seg(x, T_.s0, T_.s1));
    const amt = Math.min(sm(seg(travel, 0, 0.05)), 1 - sm(seg(travel, 0.36, 0.4)));
    const sq = 1 - 0.3 * amt;
    const w = travel > 0.33 ? Math.sin(((travel - 0.33) / 0.07) * Math.PI * 2) * 0.09 * (1 - (travel - 0.33) / 0.07) : 0;
    const h = ease3(seg(x, T_.h0, T_.h1));
    const hw = Math.sin(h * Math.PI * 3) * 0.05 * (1 - h);
    seq.b.updateMatrixWorld(true);
    mLocal.compose(lp.set(0, travel, 0), lq.setFromEuler(eul.set(w + hw, 0, (w + hw) * 0.6)), ls.set(sq, 1, sq));
    mWorld.multiplyMatrices(u.g.matrixWorld, mLocal).decompose(pA, qA, sA);
    const S = THREE.MathUtils.clamp(cardFrac * 2 * CARD_D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / SCROLL_H, 1.2, 3.4);
    pC.copy(camera.position).addScaledVector(fwd, CARD_D).addScaledVector(upV, (SCROLL_H / 2 - 0.0075) * S);
    s.position.lerpVectors(pA, pC, h);
    s.quaternion.copy(qA).slerp(camera.quaternion, h);
    s.scale.lerpVectors(sA, sC.setScalar(S), h);
    const fade = 1 - seg(x, T_.c0, T_.c0 + 0.15);
    s.visible = fade > 0.001;
    u.scrollMats.forEach((mt) => (mt.opacity = fade));
    const cu = sm(seg(x, T_.c0, T_.c1));
    if (cu !== lastU) { lastU = cu; onProgress(cu); }
  }

  function updateBottles(dt) {
    for (const b of [...bottles.list]) {
      const u = b.userData;
      u.fade = u.leaving ? Math.max(0, u.fade - dt * (u.away ? 0.2 : 0.8)) : Math.min(1, u.fade + dt * 0.8);
      if (u.leaving && u.fade <= 0) { bottles.retire(b); continue; }
      if (u.away) { u.z -= dt * 0.7; u.x += Math.sign(u.x || 1) * dt * 0.15; }
      u.mat.opacity = bottles.glass.o * u.baseO * u.fade;
      u.mat.envMapIntensity = bottles.glass.env;
      const sinkIn = (1 - sm(u.fade)) * 0.35;
      const s = wave(u.x, u.z, t);
      const st = Math.min(dt * SPEED, 0.04);
      b.position.set(u.x + s.x, s.h - u.sink - sinkIn, u.z + s.z);
      tn.set(s.nx, s.ny, s.nz);
      u.nrm.lerp(tn, 1 - Math.exp(-st * 3.5)).normalize();
      q.setFromUnitVectors(up, u.nrm);
      qYaw.setFromAxisAngle(up, u.yaw + 0.1 * Math.sin(t * 0.21 + u.phase));
      qRoll.setFromAxisAngle(xAxis, 0.08 * Math.sin(t * 0.9 + u.phase) + 0.03 * Math.sin(t * 2.1 + u.phase * 3));
      b.quaternion.copy(q).multiply(qYaw).multiply(qRoll);
      u.g.rotation.z = u.tilt0 + 0.05 * Math.sin(t * 0.7 + u.phase * 2);
      u.hov += ((hovered === b ? 1 : 0) - u.hov) * Math.min(1, dt * 8);
      if (u.hov > 0.001) { b.position.y += 0.06 * u.hov; u.mat.envMapIntensity = bottles.glass.env * (1 + 0.9 * u.hov); }
      if (seq && seq.b === b && !reduceMotion) poseBottle(b);
    }
  }

  function updateWaterline(cs, dt) {
    const lh = compMat.uniforms.lineH.value;
    for (let i = 0; i < 10; i++) {
      const ox = camera.position.x + rightV.x * (i / 9 - 0.5) * 1.4 + fwd.x * 0.6, oz = camera.position.z + rightV.z * (i / 9 - 0.5) * 1.4 + fwd.z * 0.6;
      lh[i] = (wave(ox, oz, t).h - cs.h) * 0.25;
    }
    if (reduceMotion) return;
    if (!wash && t > nextWash) wash = { p: 0, amp: (0.06 + Math.random() * 0.05) * (1 + 0.8 * wx.spray) };
    if (wash) {
      wash.p += dt / 1.2;
      compMat.uniforms.wash.value = wash.amp * Math.pow(Math.sin(Math.PI * Math.min(wash.p, 1)), 1.5);
      if (wash.p >= 1) {
        drops.forEach((d, i) => { d.set(0.06 + Math.random() * 0.88, SPLIT + 0.04 + Math.random() * wash.amp * 1.6, 0.005 + Math.random() * 0.011, 1); dropV[i] = 0.006 + Math.random() * 0.018; });
        compMat.uniforms.washPh.value = Math.random() * 6.28;
        wash = null; compMat.uniforms.wash.value = 0; nextWash = t + (9 + Math.random() * 9) / (1 + 2.5 * wx.spray);
      }
    }
    drops.forEach((d, i) => { if (d.w > 0) { d.y -= dropV[i] * dt; d.w = Math.max(0, d.w - dt / 2.8); } });
  }

  // ---------- Sparkles: HDR points where ripple facets mirror the sun (bloomed + star rays in composite) ----------
  const SPK = isMobile ? 80 : 200;
  const spkGeo = new THREE.BufferGeometry();
  const spkPos = new Float32Array(SPK * 3), spkB = new Float32Array(SPK), spkS = new Float32Array(SPK);
  spkGeo.setAttribute("position", new THREE.BufferAttribute(spkPos, 3));
  spkGeo.setAttribute("aB", new THREE.BufferAttribute(spkB, 1));
  spkGeo.setAttribute("aS", new THREE.BufferAttribute(spkS, 1));
  const spkMat = new THREE.ShaderMaterial({
    uniforms: { cGl: { value: new THREE.Color() }, pxs: { value: 1 }, amt: { value: 1 } },
    vertexShader: `attribute float aB, aS; uniform float pxs; varying float vB;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vB = aB;
        gl_PointSize = aB > 0.002 ? clamp(aS * pxs / -mv.z, 1.5, 3.5) : 0.0;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 cGl; uniform float amt; varying float vB;
      void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p);
        float k = (1.0 - smoothstep(0.3, 1.0, r)) * vB * amt; if (k < 0.002) discard;
        gl_FragColor = vec4(cGl * k, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const sparkles = new THREE.Points(spkGeo, spkMat);
  sparkles.frustumCulled = false; sparkles.renderOrder = 2; scene.add(sparkles);
  const spk = Array.from({ length: SPK }, () => ({ x: 0, z: 0, life: 0, age: 1, tx: 0, tz: 0, s: 1 }));
  const spkW = { x: 0, z: 0, h: 0, nx: 0, ny: 1, nz: 0 }, hV = new THREE.Vector3(), toC = new THREE.Vector3();
  const facetTilt = (x0, z0, tx, tz) => {
    const w = wave(x0, z0, t, spkW), x = x0 + w.x, y = w.h + 0.01, z = z0 + w.z;
    toC.set(camera.position.x - x, camera.position.y - y, camera.position.z - z).normalize();
    hV.copy(toC).add(sun).normalize();
    return Math.hypot(hV.x - w.nx - tx, hV.y - w.ny, hV.z - w.nz - tz);
  };
  function spawnSpark(p) {
    const l = Math.hypot(sun.x, sun.z) || 1, dx = sun.x / l, dz = sun.z / l;
    let best = Infinity;
    for (let k = 0; k < 6; k++) {
      const d = 1.2 + 34 * Math.pow(Math.random(), 1.6), lat = (Math.random() * 2 - 1) * (0.25 + d * (0.06 + 0.03 * duskK));
      const x = camera.position.x + dx * d - dz * lat, z = camera.position.z + dz * d + dx * lat;
      const tx = (Math.random() * 2 - 1) * 0.25, tz = (Math.random() * 2 - 1) * 0.25, tl = facetTilt(x, z, tx, tz);
      if (tl < best) { best = tl; p.x = x; p.z = z; p.tx = tx; p.tz = tz; }
    }
    p.life = (0.6 + Math.random() * 0.6) * (reduceMotion ? 2 : 1); p.age = 0; p.s = 0.5 + Math.random();
  }
  let spkInit = false, sparkleOn = sparkle !== "off";
  function stepSparkles(dt) {
    sparkles.visible = sparkleOn; if (!sparkleOn) { spkMat.uniforms.amt.value = 0; spkB.fill(0); return; }
    if (!spkInit) { spkInit = true; spk.forEach((p) => { spawnSpark(p); p.age = Math.random() * p.life; }); }
    const maxT = 0.34 + 0.1 * duskK, storm = Math.min(1, wx.dark + 0.35 * lf.dark);
    const n = Math.round(SPK * (level >= LIGHT ? 0.6 : 1));
    spkGeo.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const p = spk[i];
      p.age += dt; if (p.age >= p.life) spawnSpark(p);
      const tilt = facetTilt(p.x, p.z, p.tx, p.tz), x = p.x + spkW.x, y = spkW.h + 0.01, z = p.z + spkW.z;
      const m = Math.max(0, 1 - tilt / maxT), ph = Math.min(1, p.age / p.life), env = ph * (1 - ph) * 4;
      spkPos[i * 3] = x; spkPos[i * 3 + 1] = y; spkPos[i * 3 + 2] = z;
      spkB[i] = Math.min(1, m * 1.6) * env; spkS[i] = p.s;
    }
    spkGeo.attributes.position.needsUpdate = true; spkGeo.attributes.aB.needsUpdate = true; spkGeo.attributes.aS.needsUpdate = true;
    { const g = waterMat.uniforms.cGlint.value, m = Math.max(g.r, g.g, g.b); spkMat.uniforms.cGl.value.setRGB(m, m, m).lerp(g, 0.35).multiplyScalar(0.07); }
    spkMat.uniforms.pxs.value = 6 * renderer.getPixelRatio();
    spkMat.uniforms.amt.value = (sparkleOn ? 1 : 0) * glitterAmt * (1 - 0.85 * storm) * (1 + 0.5 * lf.glit) * Math.min(1.3, 1.1 + sun.y * 1.0) * (1 + 0.4 * duskK);
  }

  const aboveOnly = [skyDome, overlay, water, sunGlow, sparkles];

  // ---------- Letters on bottles + live arrivals ----------
  let letters = [];
  const arrivals = [], glowTex = track(new THREE.CanvasTexture(glowCv));
  const homeD = (b) => Math.hypot(b.userData.hx, b.userData.hz);
  function assignLetters() {
    if (!letters.length) return;
    const alive = bottles.list.filter((b) => !b.userData.leaving);
    const used = new Set(alive.map((b) => b.userData.letter?.id).filter(Boolean));
    const freeL = letters.filter((l) => !used.has(l.id));
    alive.filter((b) => !b.userData.letter).sort((a, b) => homeD(a) - homeD(b))
      .forEach((b, i) => { b.userData.letter = freeL.length ? freeL[i % freeL.length] : letters[i % letters.length]; });
  }
  function endArrival(a) {
    arrivals.splice(arrivals.indexOf(a), 1);
    scene.remove(a.glow); a.glow.material.dispose(); a.el.remove();
  }
  function arrive(letter) {
    if (letters.some((l) => l.id === letter.id)) return false;
    letters.unshift(letter);
    const spot = bottles.findSpot(half);
    bottles.dropOne([seq?.b, hovered].filter(Boolean));
    const b = bottles.pin(spot), u = b.userData;
    u.letter = letter;
    const from = reduceMotion ? spot : { x: spot.x * 1.8 + (Math.random() - 0.5) * 3, z: spot.z - 13 };
    u.x = from.x; u.z = from.z;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffe2bd, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glow.scale.setScalar(0.95); scene.add(glow);
    const el = document.createElement("div");
    el.className = "ho-arrive"; el.textContent = "Just arrived"; el.setAttribute("data-testid", "bottle-just-arrived");
    tipEl.parentElement.appendChild(el);
    arrivals.push({ b, from, to: spot, t: 0, dur: reduceMotion ? 0 : 8, glow, el });
    return true;
  }
  function moveArrivals(dt) {
    for (const a of arrivals) {
      a.t += dt;
      if (seq && seq.b === a.b) continue;
      const u = a.b.userData, k = a.dur ? sm(Math.min(1, a.t / a.dur)) : 1;
      u.x = L(a.from.x, a.to.x, k); u.z = L(a.from.z, a.to.z, k);
    }
  }
  function showArrivals() {
    for (const a of [...arrivals]) {
      const u = a.b.userData, settled = a.t - a.dur;
      if (settled > 6 || u.leaving || (seq && seq.b === a.b)) { endArrival(a); continue; }
      const on = Math.min(1, a.t / 1.2) * (1 - sm(THREE.MathUtils.clamp((settled - 4.5) / 1.5, 0, 1)));
      a.glow.position.copy(a.b.position);
      a.glow.material.opacity = 0.5 * on * (0.85 + 0.15 * Math.sin(t * 2.4));
      pA.copy(a.b.position); pA.y += 0.3; pA.project(camera);
      const vis = !seq && pA.z < 1 && Math.abs(pA.x) < 1.05 && Math.abs(pA.y) < 1.05;
      a.el.style.opacity = vis ? on.toFixed(3) : "0";
      if (vis) a.el.style.transform = `translate(${((pA.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-pA.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
  const camW = { x: 0, z: 0, h: 0, nx: 0, ny: 1, nz: 0 };
  let sampleReq = null;
  function render() {
    const Lv = LEVELS[level];
    // pass 1: above water -> aboveRT
    waterMat.uniforms.glitter.value = glitterAmt * Lv.glitter * (1 + 0.6 * lf.glit);
    waterMat.uniforms.detail.value = isMobile || level >= LIGHT ? 0 : 1;
    const B = bottles.BK;
    B.bkRimDir.value.copy(sun).transformDirection(camera.matrixWorldInverse);
    B.bkUnder.value = 0;
    scene.fog = fogA;
    renderer.setRenderTarget(aboveRT);
    renderer.render(scene, camera);
    B.bkUnder.value = live.bUnder;
    // pass 2: underwater -> underRT, same camera (bottles unclipped so they stay continuous across the waterline)
    aboveOnly.forEach((o) => (o.visible = false));
    underBg.visible = true; motes.visible = true;
    shafts.visible = Lv.shafts > 0 && shaftAmt > 0.01;
    scene.fog = fogU;
    renderer.setRenderTarget(underRT);
    renderer.render(scene, camera);
    underOnly.forEach((o) => (o.visible = false));
    aboveOnly.forEach((o) => (o.visible = true));
    sunGlow.visible = sunHov > 0.002;
    scene.fog = fogA;
    // pass 3: composite (tone mapping happens only here)
    renderer.setRenderTarget(null);
    renderer.render(compScene, compCam);
    if (sampleReq) {
      const gl = renderer.getContext(), px = new Uint8Array(4), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const out = sampleReq.pts.map(([x, y]) => {
        gl.readPixels(Math.floor(x * (W - 1)), Math.floor((1 - y) * (H - 1)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return "#" + [px[0], px[1], px[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
      });
      sampleReq.res(out); sampleReq = null;
    }
  }

  function frame() {
    const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05);
    if (pendingLevel >= 0 && pendingLevel !== level) applyLevel(pendingLevel);
    pendingLevel = -1;
    t += dt * SPEED;
    stepMood();
    stepLetterFx(Math.min(rawDt, 0.1));
    stepLook();
    const gust = wx.gust * Math.max(0, Math.sin(t * 0.21) * Math.sin(t * 0.077 + 1.3));
    sea.scale = baseScale * wx.scale * (1 + 0.35 * lf.chop); sea.q = wx.q;
    const wu = waterMat.uniforms;
    wu.waveScale.value = sea.scale; wu.farCap.value = baseScale * 1.15; wu.waveQ.value = wx.q; wu.foamAmt.value = wx.foam * (1 + 0.5 * gust) + 0.25 * lf.chop; wu.nStr.value = wx.nStr * (1 + 0.6 * gust + 0.6 * lf.chop);
    cloudT += dt * SPEED * (reduceMotion ? 0.3 : 1) * wx.drift;
    overlayMat.uniforms.cloudT.value = cloudT; overlayMat.uniforms.cloudAmt.value = Math.min(1, baseCloud + wx.cloud);
    compMat.uniforms.storm.value = Math.min(1, wx.dark + 0.35 * lf.dark);
    compMat.uniforms.exposure.value = EXPOSURE * (1 + 0.07 * lf.glit);
    compMat.uniforms.starAmt.value = isMobile || level >= 3 ? 0 : 1;
    rippleT += dt * SPEED * sea.ripple * wx.ripple * (1 + 0.8 * gust);
    waterMat.uniforms.time.value = t; waterMat.uniforms.rippleTime.value = rippleT;
    stepTransition(dt);

    look.x += (lookTarget.x - look.x) * 0.03;
    look.y += (lookTarget.y - look.y) * 0.03;
    const cs = wave(0, 0, t, camW);
    onSwell?.(THREE.MathUtils.clamp(cs.h / (0.8 * sea.scale) + 0.5, 0, 1));
    camera.position.set(0, cs.h + EYE, 0);
    camera.rotation.order = "YXZ";
    camera.rotation.y = -look.x * 0.2;
    camera.rotation.x = pitchFor() - look.y * 0.012 - (cs.nz / cs.ny) * 0.25 * wx.rock;
    camera.rotation.z = -(cs.nx / cs.ny) * 0.2 * wx.rock;
    camera.updateMatrixWorld();
    if (!placed) { placed = true; bottles.update(half, seq?.b); assignLetters(); }
    camera.getWorldDirection(fwd);
    upV.set(0, 1, 0).applyQuaternion(camera.quaternion);
    rightV.set(1, 0, 0).applyQuaternion(camera.quaternion);

    if (seq && !reduceMotion) {
      const pt = seq.t;
      const rdt = Math.min(rawDt, 0.2);
      if (seq.dir < 0) seq.t = Math.max(0, seq.t - rdt * 1.5);
      else if (seq.hold > 0) seq.hold -= rdt;
      else if (!seq.drag) seq.t = Math.min(T_.end, seq.t + rdt);
      if (seq.dir > 0) {
        if (pt < T_.u1 && seq.t >= T_.u1) { onSound?.("cork-pop"); navigator.vibrate?.(15); }
        if (pt < T_.s0 && seq.t >= T_.s0) onSound?.("paper-slide");
        if (pt < T_.s1 - 0.05 && seq.t >= T_.s1 - 0.05) for (let i = 0; i < 14; i++) spawnDrop(seq.b.userData.scroll.position, true);
        if (seq.t > 0.25 && seq.t < 1.8 && Math.random() < dt * 9) spawnDrop(seq.b.position, false);
      } else if (pt > T_.u1 && seq.t <= T_.u1) onSound?.("cork-close");
      const st = stageAt(seq.t)[0];
      if (st !== seq.stage) { seq.stage = st; onStage?.(st, seq.dir); }
    }
    stepDrips(dt);
    moveArrivals(dt);
    updateBottles(dt);
    creatures.update(Math.min(rawDt, 0.25), t, { dusk: current === "dusk", storm: wx.dark, busy: !!seq, light: level >= LIGHT });
    showArrivals();
    if (seq && !reduceMotion) {
      poseScroll();
      if (seq.dir < 0 && seq.t <= 0) finishSeq();
    }

    sunGlow.position.copy(camera.position).addScaledVector(sun, SUN_D * 0.98);
    sunHit.position.copy(camera.position).addScaledVector(sun, SUN_D);
    sunHov += ((sunHover ? 1 : 0) - sunHov) * Math.min(1, dt * 6);
    sunGlow.material.opacity = 0.32 * sunHov;
    sunGlow.visible = sunHov > 0.002;
    skyMat.uniforms.glow.value = 1 + 0.35 * sunHov;
    overlayMat.uniforms.time.value = t;
    compMat.uniforms.time.value = t;
    updateWaterline(cs, dt);
    stepSparkles(dt);

    shafts.children.forEach((g, i) => {
      g.rotation.y = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z);
      g.children[0].rotation.z = g.userData.tilt + (reduceMotion ? 0 : 0.06 * Math.sin(t * 0.25 + g.userData.ph + i));
    });
    shaftMat.opacity = shaftAmt * (0.85 + 0.15 * Math.sin(t * 0.7));
    motes.position.set(Math.sin(t * 0.05) * 0.4, Math.sin(t * 0.07) * 0.15, 0);

    render();
    monitor(rawDt);
    raf = requestAnimationFrame(frame);
  }
  applyLevel(startLevel());
  raf = requestAnimationFrame(frame);
  if (/[?&]debug=1/.test(window.location.search)) window.__ocean = { water: waterMat.uniforms, spark: () => ({ on: Array.from(spkB).filter((b) => b > 0.3).length, any: Array.from(spkB).filter((b) => b > 0.01).length, amt: spkMat.uniforms.amt.value, c: spkMat.uniforms.cGl.value.toArray() }), level: () => level, sample: (pts) => new Promise((res) => { sampleReq = { pts, res }; }) };

  return {
    switchTo,
    setMood,
    moodInfo: () => ({ mood: moodName, k: wxK, ...wx }),
    creature: (k, o) => creatures.force(k, o),
    creatureFreeze: (v) => creatures.freeze(v),
    skip,
    advance,
    // Screen position (px) of the middle of the rolled scroll, where the twine is tied.
    twinePoint() {
      if (!seq) return null;
      const s = seq.b.userData.scroll, v = s.localToWorld(new THREE.Vector3(0, SCROLL_H / 2, 0)).project(camera);
      return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
    },
    creatureInfo: () => creatures.info(),
    setLetterMood,
    setLook: (k) => LOOKS[k] && setLook(k),
    lookInfo: () => ({ look: seaLook, k: lookK, deep: "#" + lookDeep.clone().convertLinearToSRGB().getHexString() }),
    letterFx: () => ({ ...lf, rings: rings.length }),
    setMode(m) { mode = m; },
    setSparkle(v) { sparkleOn = v !== "off"; },
    setQuality(m) {
      const nm = m === "low" ? "light" : m;
      if (nm === qMode) return;
      qMode = nm; pendingLevel = startLevel(); Object.assign(mon, { acc: 0, n: 0, low: 0, high: 0, cool: 2.5, noUp: 0 });
    },
    pickNear() {
      const all = pickable(), c = all.filter((b) => b.userData.z < -1.4 && b.userData.z > -4 && Math.abs(b.userData.x) < 1.6);
      const pool = c.length ? c : all;
      pick(pool[Math.floor(Math.random() * pool.length)]);
    },
    toggleScene() { return switchTo(NEXT[current] || "day"); },
    setLetters(list) {
      letters = list.slice();
      for (const a of arrivals) if (!letters.some((l) => l.id === a.b.userData.letter?.id)) letters.unshift(a.b.userData.letter);
      bottles.list.forEach((b) => { if (!(seq && seq.b === b) && !arrivals.some((a) => a.b === b)) b.userData.letter = null; });
      assignLetters();
    },
    arrive,
    sunScreen() {
      pC.copy(camera.position).addScaledVector(sun, SUN_D).project(camera);
      return { x: (pC.x * 0.5 + 0.5) * window.innerWidth, y: (-pC.y * 0.5 + 0.5) * window.innerHeight, vis: pC.z < 1 && Math.abs(pC.x) < 1 && Math.abs(pC.y) < 1 };
    },
    arrivalInfo: () => arrivals.map((a) => {
      pC.copy(a.b.position).project(camera);
      return { id: a.b.userData.letter?.id, x: (pC.x * 0.5 + 0.5) * window.innerWidth, y: (-pC.y * 0.5 + 0.5) * window.innerHeight, settled: a.t >= a.dur };
    }),
    busy,
    setCardHeight(px) { cardFrac = THREE.MathUtils.clamp(px / window.innerHeight, 0.3, 0.95); },
    release,
    dispose() {
      cancelAnimationFrame(raf);
      [...arrivals].forEach(endArrival);
      if (window.__ocean) delete window.__ocean;
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("click", onClick);
      window.removeEventListener("pointerdown", ritualDown); window.removeEventListener("pointermove", ritualMove); window.removeEventListener("pointerup", ritualUp); window.removeEventListener("pointercancel", ritualUp);
      canvas.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointermove", onWinMove, true);
      window.removeEventListener("resize", onResize);
      if (seq && !reduceMotion) seq.b.userData.g.add(seq.b.userData.scroll);
      const seen = new Set();
      const drop = (o) => { if (o && !seen.has(o)) { seen.add(o); o.dispose?.(); } };
      [scene, envScene, compScene].forEach((s) => s.traverse((o) => {
        drop(o.geometry);
        (Array.isArray(o.material) ? o.material : [o.material]).forEach((mt) => {
          if (!mt) return;
          Object.values(mt).forEach((v) => v?.isTexture && drop(v));
          Object.values(mt.uniforms || {}).forEach((u) => u?.value?.isTexture && drop(u.value));
          drop(mt);
        });
      }));
      disposables.forEach(drop);
      envRT?.dispose(); pmrem.dispose(); aboveRT.dispose(); underRT.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    },
  };
}

function createBottles({ THREE, scene, renderer, track, count }) {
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
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(130,110,80,${rn() * 0.06})`; g.fillRect(rn() * w, rn() * h, 2 + rn() * 6, 1 + rn() * 3); }
    g.strokeStyle = "rgba(40,35,60,0.45)"; g.lineWidth = 1.4;
    for (let y = 30; y < h - 20; y += 18) {
      g.beginPath(); let x = 20 + rn() * 10; g.moveTo(x, y);
      while (x < w - 30) { x += 3 + rn() * 5; g.lineTo(x, y + Math.sin(x * 0.7) * 2 + (rn() - 0.5) * 2); if (rn() < 0.06) { x += 8; g.moveTo(x, y); } }
      g.stroke();
    }
    const eg = g.createLinearGradient(0, 0, 0, h);
    eg.addColorStop(0, "rgba(110,80,45,0.3)"); eg.addColorStop(0.12, "rgba(110,80,45,0)");
    eg.addColorStop(0.88, "rgba(110,80,45,0)"); eg.addColorStop(1, "rgba(110,80,45,0.3)");
    g.fillStyle = eg; g.fillRect(0, 0, w, h);
  });
  const corkTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const v = rn(); g.fillStyle = v < 0.5 ? `rgba(60,50,40,${0.25 + rn() * 0.4})` : `rgba(255,250,240,${0.2 + rn() * 0.3})`;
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
  // Bottle-only lighting: fill from behind the camera, sunset rim, glass fresnel + shoulder highlight. Driven per scene.
  const lc = (h) => new THREE.Color(h).convertSRGBToLinear();
  const BK = {
    bkFillDir: { value: new THREE.Vector3(0, 0.45, 1).normalize() }, bkRimDir: { value: new THREE.Vector3(0, 0, -1) },
    bkFillC: { value: lc(0xf3d9d2) }, bkRimC: { value: lc(0xffc79a) }, bkFresC: { value: lc(0xf3d9d2) }, bkSpecC: { value: lc(0xffd7ad) },
    bkFill: { value: 0 }, bkRim: { value: 0 }, bkFres: { value: 0 }, bkFresA: { value: 0 }, bkSpec: { value: 0 }, bkEmis: { value: 0 }, bkUnder: { value: 0 },
  };
  const BK_PARS = "uniform vec3 bkFillDir, bkRimDir, bkFillC, bkRimC, bkFresC, bkSpecC; uniform float bkFill, bkRim, bkFres, bkFresA, bkSpec, bkEmis, bkUnder;\n";
  const BK_MAIN = `{
    vec3 bV = normalize(vViewPosition), bN = normal;
    float bF = pow(1.0 - clamp(abs(dot(bN, bV)), 0.0, 1.0), 4.0);
    float bR = bF * clamp(dot(bN, bkRimDir) + 0.35, 0.0, 1.0);
    #if BK == 0
      outgoingLight += bkFresC * bkFres * bF + bkRimC * bkRim * bR + bkSpecC * bkSpec * pow(max(dot(reflect(-bV, bN), bkRimDir), 0.0), 90.0);
      diffuseColor.a = max(diffuseColor.a, clamp((bF + bR * 0.5) * bkFresA, 0.0, 0.9));
    #else
      outgoingLight += diffuseColor.rgb * (bkFillC * bkFill * max(dot(bN, bkFillDir), 0.0) + bkEmis) + bkRimC * bkRim * bR * (BK == 2 ? 0.6 : 0.3);
    #endif
  }
  #include <output_fragment>`;
  const BK_UNDER = `#include <fog_fragment>
  #if BK == 0
  { float bF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
    gl_FragColor.rgb += bkFresC * bkUnder * bF; gl_FragColor.a = max(gl_FragColor.a, bF * bkUnder * 0.8); }
  #endif`;
  const bk = (mat, kind) => {
    mat.defines = { ...(mat.defines || {}), BK: kind };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, BK);
      sh.fragmentShader = BK_PARS + sh.fragmentShader.replace("#include <output_fragment>", BK_MAIN).replace("#include <fog_fragment>", BK_UNDER);
    };
    return mat;
  };
  const glassClear = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.26, depthWrite: false,
    specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: ENV, side: THREE.FrontSide });
  const corkGeo = track(new THREE.CylinderGeometry(0.0255, 0.0225, 0.046, 28)); corkGeo.translate(0, 0.207, 0);
  const corkMat = new THREE.MeshStandardMaterial({ map: corkTex, bumpMap: corkTex, bumpScale: 0.002, roughness: 0.95 });
  const paperGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 0.165, 40, 1, true)); paperGeo.translate(0, -0.075, 0);
  const paperMat = new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.95, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  const paperEndGeo = track(new THREE.RingGeometry(0.004, 0.034, 40, 3));
  const paperEndMat = new THREE.MeshStandardMaterial({ roughness: 0.98, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  const twineGeo = track(new THREE.TorusGeometry(0.0346, 0.0011, 6, 40)); twineGeo.rotateX(Math.PI / 2); twineGeo.translate(0, -0.07, 0);
  const twineMat = new THREE.MeshStandardMaterial({ map: twineTex, roughness: 1 });
  [glassClear, corkMat, paperMat, paperEndMat, twineMat].forEach(track);

  const hitGeo = track(new THREE.BoxGeometry(0.26, 0.5, 0.26));
  const hitMat = track(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));

  const CELL = 1.1;
  const hash = (a, b, k) => {
    let h = Math.imul(a + 7919, 374761393) ^ Math.imul(b + 104729, 668265263) ^ Math.imul(k + 1, -2048144777);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  const tintC = { glass: new THREE.Color(1, 1, 1), cork: new THREE.Color(1, 1, 1), paper: new THREE.Color(1, 1, 1), end: new THREE.Color(1, 1, 1) };
  const pool = [], free = [], active = new Map(), leaving = new Set(), list = [];
  function paint(o) {
    const u = o.userData;
    u.mat.color.copy(tintC.glass); u.cork.material.color.copy(tintC.cork);
    u.paper.material.color.copy(tintC.paper); u.extras[0].material.color.copy(tintC.end);
  }
  function makeObj() {
    const g = new THREE.Group();
    const mat = track(bk(glassClear.clone(), 0));
    const body = new THREE.Mesh(bottleGeo, mat); body.renderOrder = 2;
    const cork = new THREE.Mesh(corkGeo, bk(corkMat.clone(), 2));
    const paper = new THREE.Mesh(paperGeo, bk(paperMat.clone(), 1));
    const endA = new THREE.Mesh(paperEndGeo, bk(paperEndMat.clone(), 1)); endA.rotation.x = Math.PI / 2; endA.position.y = 0.0075;
    const endB = new THREE.Mesh(paperEndGeo, endA.material); endB.rotation.x = Math.PI / 2; endB.position.y = -0.1575;
    const twine = new THREE.Mesh(twineGeo, bk(twineMat.clone(), 2));
    const scroll = new THREE.Group(); scroll.add(paper, endA, endB, twine);
    g.add(scroll, cork, body, new THREE.Mesh(hitGeo, hitMat));
    const inner = new THREE.Group(); inner.add(g); inner.visible = false;
    inner.userData = {
      g, body, mat, cork, corkY: cork.position.y, scroll, paper, extras: [endA, endB, twine], baseO: 0.26,
      scrollMats: [...new Set(scroll.children.map((c) => c.material))], nrm: new THREE.Vector3(0, 1, 0),
    };
    paint(inner);
    scene.add(inner); pool.push(inner);
    return inner;
  }
  function assign(obj, c, instant) {
    const u = obj.userData, r = (k) => hash(c.ix, c.iz, k);
    u.baseO = 0.82 + r(3) * 0.36; u.mat.envMapIntensity = ENV;
    u.extras.forEach((m) => (m.visible = true));
    u.paper.rotation.y = r(4) * 6.28;
    u.tilt0 = Math.PI / 2 - (0.04 + r(5) * 0.12); u.g.rotation.z = u.tilt0;
    obj.scale.setScalar(1.4 + r(6) * 0.15);
    Object.assign(u, {
      id: Math.floor(r(9) * 1e6), x: c.x, z: c.z, hx: c.x, hz: c.z, yaw: c.yaw ?? r(7) * Math.PI * 2,
      sink: 0, phase: r(11) * 10, hov: 0, fade: instant ? 1 : 0, leaving: false, away: false, letter: null, read: false, key: c.key,
    });
    u.nrm.set(0, 1, 0);
    obj.visible = true;
  }
  const rebuild = (keep) => {
    list.length = 0; active.forEach((o) => list.push(o)); leaving.forEach((o) => list.push(o));
    if (keep && !list.includes(keep)) list.push(keep);
  };
  const HERO = [[-0.36, -0.95, 0.5], [0.42, -1.2, -0.7], [-0.12, -1.55, 1.9]];
  const pinned = new Set(), removed = new Set();
  let first = true, arrivals = 0;
  function cells(half) {
    const hero = HERO.map(([x, z, yaw], i) => ({ key: `h${i}`, ix: 90 + i, iz: 90, x, z, yaw }));
    const grid = [];
    for (let iz = 0; iz <= 6; iz++) for (let ix = -6; ix <= 5; ix++) {
      const x = (ix + 0.5) * CELL + (hash(ix, iz, 1) - 0.5) * CELL * 0.7;
      const z = -(iz + 0.5) * CELL - (hash(ix, iz, 2) - 0.5) * CELL * 0.7;
      const d = Math.hypot(x, z);
      if (d < 0.8 || d > 6 || Math.abs(Math.atan2(x, -z)) > half) continue;
      if (hero.some((h) => Math.hypot(h.x - x, h.z - z) < 0.75)) continue;
      grid.push({ key: `${ix},${iz}`, ix, iz, x, z, rank: hash(ix, iz, 14) });
    }
    grid.sort((a, b) => a.rank - b.rank);
    return [...hero.filter((h) => Math.abs(Math.atan2(h.x, -h.z)) <= half), ...grid].filter((c) => !removed.has(c.key));
  }
  function update(half, keep) {
    const chosen = cells(half).slice(0, Math.max(count() - pinned.size, 3));
    const want = new Set(pinned);
    for (const c of chosen) {
      want.add(c.key);
      if (!active.has(c.key)) { const o = free.pop() || makeObj(); assign(o, c, first); active.set(c.key, o); }
    }
    for (const [key, o] of active) if (!want.has(key) && o !== keep) { active.delete(key); o.userData.leaving = true; leaving.add(o); }
    rebuild(keep);
    first = false;
  }
  // An empty spot near the front for a newly arrived letter.
  function findSpot(half) {
    const homes = list.filter((b) => !b.userData.leaving).map((b) => b.userData);
    const near = (x, z) => homes.some((u) => Math.hypot(u.hx - x, u.hz - z) < 0.8);
    const ok = cells(half * 0.75).filter((c) => { const d = Math.hypot(c.x, c.z); return d >= 1.5 && d <= 3.5 && !active.has(c.key) && !near(c.x, c.z); });
    if (ok.length) { const c = ok[Math.floor(Math.random() * ok.length)]; return { x: c.x, z: c.z }; }
    for (let i = 0; i < 40; i++) {
      const a = (Math.random() - 0.5) * half, d = 1.6 + Math.random() * 2;
      const x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (!near(x, z) || i === 39) return { x, z };
    }
    return { x: 0, z: -2 };
  }
  // Let one old bottle drift away (prefer already-read, farthest first).
  function dropOne(skip) {
    const cand = [...active.entries()].filter(([, o]) => !skip.includes(o));
    if (!cand.length) return;
    const score = ([, o]) => (o.userData.read || o.userData.letter?.read ? 100 : 0) + Math.hypot(o.userData.hx, o.userData.hz);
    const [key, o] = cand.sort((a, b) => score(b) - score(a))[0];
    active.delete(key); pinned.delete(key);
    if (!key.startsWith("a")) removed.add(key);
    Object.assign(o.userData, { leaving: true, away: true });
    leaving.add(o); rebuild();
  }
  function pin(spot) {
    const key = `a${arrivals++}`, o = free.pop() || makeObj();
    assign(o, { key, ix: 300 + arrivals, iz: 300, x: spot.x, z: spot.z }, false);
    active.set(key, o); pinned.add(key); rebuild();
    return o;
  }
  function retire(o) { leaving.delete(o); o.visible = false; o.userData.letter = null; free.push(o); rebuild(); }
  function tint(glass, cork, paper) {
    tintC.glass.copy(glass).convertSRGBToLinear(); tintC.cork.copy(cork).convertSRGBToLinear();
    tintC.paper.copy(paper).convertSRGBToLinear(); tintC.end.copy(tintC.paper).multiplyScalar(0.78);
    pool.forEach(paint);
  }
  return { list, update, retire, tint, findSpot, dropOne, pin, ENV, BK, glass: { o: 0.27, env: ENV } };
}
