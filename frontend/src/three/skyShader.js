import { Vector3 } from "three";

export const skyUniforms = () => ({ uSun: { value: new Vector3(0, 0.5, -0.86) }, uDusk: { value: 0 } });

export const SKY_GLSL = `
uniform vec3 uSun; uniform float uDusk;
vec3 abyss(){ return mix(vec3(0.012, 0.075, 0.16), vec3(0.02, 0.035, 0.08), uDusk); }
vec3 skyCol(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  float sd = max(dot(d, uSun), 0.0);
  vec3 dayHor = vec3(0.86, 0.91, 0.95), dayZen = vec3(0.07, 0.25, 0.6);
  vec3 day = mix(dayHor, dayZen, pow(h, 0.45));
  day = mix(day, dayHor * 1.02, exp(-h * 45.0) * 0.5);
  day += vec3(1.0, 0.97, 0.9) * (pow(sd, 6.0) * 0.1 + pow(sd, 250.0) * 0.5);
  vec3 dz = mix(vec3(0.98, 0.6, 0.38), vec3(0.86, 0.55, 0.64), smoothstep(0.0, 0.1, h));
  dz = mix(dz, vec3(0.42, 0.34, 0.6), smoothstep(0.06, 0.3, h));
  dz = mix(dz, vec3(0.1, 0.11, 0.27), smoothstep(0.3, 0.95, h));
  float away = 0.5 + 0.5 * dot(normalize(vec2(d.x, d.z) + 1e-4), normalize(vec2(uSun.x, uSun.z)));
  dz = mix(dz * vec3(0.62, 0.62, 0.86), dz, away);
  dz += vec3(1.0, 0.58, 0.3) * (pow(sd, 5.0) * 0.4 * exp(-h * 5.0) + pow(sd, 80.0) * 0.55);
  vec3 col = mix(day, dz, uDusk);
  float disc = smoothstep(0.99988, 0.99994, sd);
  col += mix(vec3(1.0, 0.98, 0.92) * 6.0, vec3(1.0, 0.62, 0.32) * 1.25, uDusk) * disc;
  return col;
}`;
