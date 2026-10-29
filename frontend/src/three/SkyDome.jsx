import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { BackSide, ShaderMaterial } from "three";
import { runtime } from "@/lib/store";
import { SKY_GLSL, skyUniforms } from "./skyShader";

export const makeSkyMaterial = () => new ShaderMaterial({
  side: BackSide, depthWrite: false, fog: false,
  uniforms: skyUniforms(),
  vertexShader: "varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }",
  fragmentShader: `${SKY_GLSL}
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec3 col = d.y < 0.0 ? mix(skyCol(normalize(vec3(d.x, 0.0, d.z))), abyss(), smoothstep(0.0, -0.03, d.y)) : skyCol(d);
  gl_FragColor = vec4(col, 1.0);
}`,
});

export default function SkyDome() {
  const mat = useMemo(makeSkyMaterial, []);
  useFrame(({ camera }, _dt, ) => {
    const L = runtime.live; if (!L) return;
    mat.uniforms.uSun.value.copy(L.sunDir); mat.uniforms.uDusk.value = L.dusk;
  });
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false} onUpdate={(m) => (runtime.skyMesh = m)}>
      <sphereGeometry args={[9000, 48, 24]} />
    </mesh>
  );
}
