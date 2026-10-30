export const SCENES = ["day", "dusk", "night"];
export const PRESET_HOURS = { day: 13, dusk: 18.5, night: 22 };
export const PERIOD_LABEL = { day: "Daytime", dusk: "Dusk", night: "Night" };

export const localHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const hourFor = (env, forced) => (env && PRESET_HOURS[env] !== undefined ? PRESET_HOURS[env] : forced ?? localHour());
export const periodOf = (h) => (h >= 6 && h < 17 ? "day" : h >= 17 && h < 19.5 ? "dusk" : "night");
