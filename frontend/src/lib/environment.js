import { MathUtils, Vector3 } from "three";

export const SCENES = ["day", "dusk"];
export const PRESET_HOURS = { day: 13, dusk: 19.5 };
export const PERIOD_LABEL = { day: "Daytime", dusk: "Dusk" };

export const localHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const hourFor = (env, forced) => (env && PRESET_HOURS[env] !== undefined ? PRESET_HOURS[env] : forced ?? localHour());
export const periodOf = (h) => (h >= 5 && h < 17.5 ? "day" : "dusk");

const sunFrom = (elevDeg, azRad, out = new Vector3()) => {
  const e = MathUtils.degToRad(elevDeg);
  return out.set(Math.sin(azRad) * Math.cos(e), Math.sin(e), -Math.cos(azRad) * Math.cos(e)).normalize();
};

export const paramsAt = (h) => ({ dusk: periodOf(h) === "dusk" ? 1 : 0 });

export function lerpLive(live, target, k) {
  live.dusk += (target.dusk - live.dusk) * k;
  return live;
}

export const sunDirFor = (dusk, out = new Vector3()) => sunFrom(MathUtils.lerp(30, 1.2, dusk), MathUtils.lerp(0.22, -0.12, dusk), out);
