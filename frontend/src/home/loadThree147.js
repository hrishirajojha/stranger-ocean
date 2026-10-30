const SRC = "https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.min.js";
let promise = null;

export function loadThree147() {
  if (window.THREE) return Promise.resolve(window.THREE);
  if (!promise) promise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC; s.async = false; s.onload = () => resolve(window.THREE); s.onerror = () => reject(new Error(`Failed to load ${SRC}`));
    document.head.appendChild(s);
  });
  return promise;
}
