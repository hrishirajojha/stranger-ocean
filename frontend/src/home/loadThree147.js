const BASE = "https://cdn.jsdelivr.net/npm/three@0.147.0";
const SRC = [`${BASE}/build/three.min.js`, `${BASE}/examples/js/objects/Water.js`, `${BASE}/examples/js/objects/Sky.js`];
let promise = null;

const add = (src) => new Promise((resolve, reject) => {
  const s = document.createElement("script");
  s.src = src; s.async = false; s.onload = resolve; s.onerror = () => reject(new Error(`Failed to load ${src}`));
  document.head.appendChild(s);
});

export function loadThree147() {
  if (window.THREE?.Water && window.THREE?.Sky) return Promise.resolve(window.THREE);
  if (!promise) promise = SRC.reduce((p, src) => p.then(() => add(src)), Promise.resolve()).then(() => window.THREE);
  return promise;
}
