export const SCENES = ["day", "dusk"];
export const PRESET_HOURS = { day: 13, dusk: 19.5 };
export const PERIOD_LABEL = { day: "Daytime", dusk: "Dusk" };

export const localHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
export const hourFor = (env, forced) => (env && PRESET_HOURS[env] !== undefined ? PRESET_HOURS[env] : forced ?? localHour());
export const periodOf = (h) => (h >= 5 && h < 17.5 ? "day" : "dusk");
