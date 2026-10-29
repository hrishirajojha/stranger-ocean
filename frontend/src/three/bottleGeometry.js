import { CanvasTexture, RepeatWrapping, SRGBColorSpace, CylinderGeometry, LatheGeometry, MeshPhysicalMaterial, MeshStandardMaterial, TorusGeometry, Vector2, DoubleSide, Matrix4, Euler, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const PROFILES = [
  { pts: [[0, 0], [0.26, 0], [0.295, 0.025], [0.305, 0.09], [0.305, 0.8], [0.292, 0.9], [0.24, 0.985], [0.165, 1.06], [0.115, 1.13], [0.1, 1.2], [0.098, 1.46], [0.114, 1.48], [0.114, 1.53], [0.098, 1.545]], bodyMid: 0.5 },
  { pts: [[0, 0], [0.27, 0], [0.31, 0.03], [0.32, 0.1], [0.32, 0.7], [0.3, 0.8], [0.24, 0.88], [0.16, 0.95], [0.115, 1.01], [0.1, 1.07], [0.098, 1.3], [0.114, 1.32], [0.114, 1.37], [0.098, 1.385]], bodyMid: 0.44 },
];

const place = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }) =>
  g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), new Vector3(1, 1, 1)));

export function buildBottle(shape, seg = 20) {
  const p = PROFILES[shape];
  const h = p.pts[p.pts.length - 1][1];
  const glass = new LatheGeometry(p.pts.map(([r, y]) => new Vector2(r, y)), seg);
  glass.translate(0, -h / 2, 0);
  glass.computeVertexNormals();

  const tilt = 0.32, len = shape === 0 ? 0.98 : 0.86, cy = p.bodyMid + 0.06 - h / 2;
  const roll = place(new CylinderGeometry(0.075, 0.075, len, 14, 1).toNonIndexed(), { y: cy, x: 0.02, rz: tilt });
  const paper = roll;

  const k = Math.round(seg / 2) + 6;
  const parts = [
    place(new TorusGeometry(0.078, 0.007, 5, k), { y: cy - 0.02, x: 0.025, rx: Math.PI / 2, ry: tilt }),
    place(new TorusGeometry(0.045, 0.006, 5, 12), { y: cy - 0.02, x: 0.1, z: 0.05, rz: tilt + 0.9 }),
    place(new TorusGeometry(0.045, 0.006, 5, 12), { y: cy - 0.02, x: 0.1, z: 0.05, rz: tilt - 0.9 }),
    place(new CylinderGeometry(0.005, 0.005, 0.22, 4), { y: cy - 0.12, x: 0.12, z: 0.06, rz: tilt - 0.35 }),
    place(new CylinderGeometry(0.005, 0.005, 0.18, 4), { y: cy - 0.11, x: 0.07, z: 0.07, rz: tilt + 0.25 }),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  parts.forEach((g) => { g.deleteAttribute("uv"); });
  const twine = mergeGeometries(parts);

  const cork = new CylinderGeometry(0.104, 0.09, 0.27, 14);
  cork.translate(0, h + 0.07 - h / 2, 0);
  return { glass, paper, twine, cork, h };
}

export const glassMat = new MeshPhysicalMaterial({
  color: "#ffffff", transparent: true, opacity: 0.26, roughness: 0.03, metalness: 0,
  clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.52, specularIntensity: 1, envMapIntensity: 2.2,
  depthWrite: false, side: DoubleSide,
});
glassMat.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <dithering_fragment>",
    `float fres = pow(1.0 - abs(dot(normalize(-vViewPosition), normal)), 2.4);
     float tintAmt = 1.0 - dot(diffuseColor.rgb, vec3(0.333));
     gl_FragColor.rgb += mix(vec3(0.85, 0.94, 1.0), diffuseColor.rgb, 0.55) * fres * 0.32;
     gl_FragColor.a = clamp(gl_FragColor.a + fres * 0.42 + tintAmt * 0.22, 0.0, 0.85);
     #include <dithering_fragment>`,
  );
};
const paperTex = (() => {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#e9dcbc"; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 512, y = Math.random() * 256, r = 10 + Math.random() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(150,110,60,0.12)"); gr.addColorStop(1, "rgba(150,110,60,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = "rgba(70,52,36,0.42)"; g.lineWidth = 1.3; g.lineCap = "round";
  for (let row = 22; row < 240; row += 17) {
    let x = 16 + Math.random() * 10;
    while (x < 490) {
      const w = 14 + Math.random() * 40;
      g.beginPath(); g.moveTo(x, row);
      for (let k = x; k < x + w; k += 3) g.lineTo(k, row - Math.abs(Math.sin(k * 0.9 + row)) * (3 + Math.random() * 4));
      g.stroke(); x += w + 6 + Math.random() * 6;
    }
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
})();
const corkTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"); g.fillStyle = "#a9794a"; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = Math.random();
    g.fillStyle = v < 0.5 ? `rgba(80,50,25,${0.2 + v * 0.5})` : `rgba(215,170,120,${(v - 0.5) * 0.6})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 3, 1 + Math.random() * 2);
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping;
  return t;
})();
export const paperMat = new MeshStandardMaterial({ map: paperTex, color: "#f4ead2", roughness: 0.92, emissive: "#4a3418", emissiveIntensity: 0.12 });
export const twineMat = new MeshStandardMaterial({ color: "#7a5434", roughness: 1 });
export const corkMat = new MeshStandardMaterial({ map: corkTex, bumpMap: corkTex, bumpScale: 2, color: "#d2a678", roughness: 1, transparent: true });
