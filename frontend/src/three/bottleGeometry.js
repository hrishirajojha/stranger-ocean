import { CylinderGeometry, LatheGeometry, MeshPhysicalMaterial, MeshStandardMaterial, TorusGeometry, Vector2, DoubleSide } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const PROFILES = [
  { pts: [[0, 0], [0.25, 0], [0.3, 0.04], [0.31, 0.12], [0.31, 0.74], [0.28, 0.87], [0.17, 0.99], [0.105, 1.07], [0.095, 1.38], [0.115, 1.41], [0.115, 1.46], [0.09, 1.48]], paperY: 0.42, paperH: 0.6 },
  { pts: [[0, 0], [0.28, 0], [0.37, 0.1], [0.41, 0.3], [0.38, 0.52], [0.24, 0.7], [0.11, 0.79], [0.095, 1.02], [0.11, 1.05], [0.105, 1.1]], paperY: 0.33, paperH: 0.42 },
];

export function buildBottle(shape, seg = 20) {
  const p = PROFILES[shape];
  const h = p.pts[p.pts.length - 1][1];
  const glass = new LatheGeometry(p.pts.map(([r, y]) => new Vector2(r, y)), seg);
  glass.translate(0, -h / 2, 0);
  glass.computeVertexNormals();
  const roll = new CylinderGeometry(0.16, 0.16, p.paperH, 14, 1);
  const twine = new TorusGeometry(0.163, 0.012, 6, 18);
  twine.rotateX(Math.PI / 2);
  const paper = mergeGeometries([roll.toNonIndexed(), twine.toNonIndexed()]);
  paper.translate(0, p.paperY - h / 2, 0);
  const cork = new CylinderGeometry(0.105, 0.085, 0.2, 12);
  cork.translate(0, h - 0.05 - h / 2, 0);
  return { glass, paper, cork, h };
}

export const glassMat = new MeshPhysicalMaterial({
  color: "#ffffff", transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0.05,
  clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.5, specularIntensity: 1, depthWrite: false, side: DoubleSide,
});
export const paperMat = new MeshStandardMaterial({ color: "#efdfc2", roughness: 0.92, emissive: "#7a5426", emissiveIntensity: 0.22 });
export const corkMat = new MeshStandardMaterial({ color: "#8b6340", roughness: 1, transparent: true });
