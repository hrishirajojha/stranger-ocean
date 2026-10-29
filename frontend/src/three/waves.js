const G = 9.81;
const RAW = [
  [44, 0.2, 0.3, 0.32], [24, 0.11, -0.25, 0.45], [12.5, 0.06, 0.85, 0.6], [7, 0.034, -0.55, 0.7],
  [4.1, 0.019, 0.15, 0.75], [2.4, 0.011, 1.3, 0.7], [1.45, 0.006, -1.05, 0.6], [0.9, 0.0035, 0.6, 0.5],
];
export const WAVES = RAW.map(([len, amp, ang, steep], i) => {
  const k = (2 * Math.PI) / len;
  return { len, amp, k, w: Math.sqrt(G * k), dx: Math.sin(ang), dz: Math.cos(ang), q: steep / (k * amp * RAW.length), ph: i * 1.7 };
});
export const N_WAVES = WAVES.length;

export const waveUniforms = () => ({
  uWaveA: { value: WAVES.map((w) => [w.dx, w.dz, w.k, w.amp]).flat() },
  uWaveB: { value: WAVES.map((w) => [w.w, w.q, w.ph, w.len]).flat() },
});

export function waveHeight(x, z, t) {
  let x0 = x, z0 = z;
  for (const w of WAVES) {
    const c = Math.cos(w.k * (w.dx * x + w.dz * z) - w.w * t + w.ph) * w.q * w.amp;
    x0 -= c * w.dx; z0 -= c * w.dz;
  }
  let y = 0;
  for (const w of WAVES) y += w.amp * Math.sin(w.k * (w.dx * x0 + w.dz * z0) - w.w * t + w.ph);
  return y;
}

export const GERSTNER_GLSL = `
uniform vec4 uWaveA[${RAW.length}];
uniform vec4 uWaveB[${RAW.length}];
void gerstner(vec2 p, float t, float dist, out vec3 disp, out vec3 nrm, out float crest){
  disp = vec3(0.); vec3 n = vec3(0., 1., 0.); crest = 0.;
  for (int i = 0; i < ${RAW.length}; i++){
    vec4 a = uWaveA[i]; vec4 b = uWaveB[i];
    float fade = clamp(1.0 - (dist - 30.0) / (b.w * 14.0), 0.0, 1.0);
    if (fade <= 0.0) continue;
    float A = a.w * fade; float th = a.z * dot(a.xy, p) - b.x * t + b.z;
    float s = sin(th), c = cos(th), wa = a.z * A;
    disp.x += b.y * A * a.x * c; disp.z += b.y * A * a.y * c; disp.y += A * s;
    n.x -= a.x * wa * c; n.z -= a.y * wa * c; n.y -= b.y * wa * s;
    crest += b.y * wa * s;
  }
  nrm = normalize(n);
}`;
