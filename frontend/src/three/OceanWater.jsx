import { useEffect, useMemo } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Color, PlaneGeometry, RepeatWrapping, TextureLoader, Vector3 } from "three";
import { Water } from "three/examples/jsm/objects/Water.js";
import { runtime, useStore, useTier } from "@/lib/store";

export default function OceanWater() {
  const tier = useTier();
  const reduced = useStore((s) => s.prefs.reducedMotion);
  const normals = useLoader(TextureLoader, "/textures/waternormals.jpg");
  normals.wrapS = normals.wrapT = RepeatWrapping;
  const res = tier === "high" ? 1024 : 384;

  const water = useMemo(() => {
    const w = new Water(new PlaneGeometry(10000, 10000), {
      textureWidth: res, textureHeight: res, waterNormals: normals,
      sunDirection: new Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: 0x0d3d60,
      distortionScale: 3.2, fog: true,
    });
    w.rotation.x = -Math.PI / 2;
    w.material.uniforms.size.value = tier === "high" ? 2.2 : 1.6;
    return w;
  }, [res, normals, tier]);

  useEffect(() => () => { water.geometry.dispose(); water.material.dispose(); }, [water]);

  useFrame((_, dt) => {
    const L = runtime.live; if (!L) return;
    const u = water.material.uniforms;
    u.time.value += dt * (reduced ? 0.25 : 0.6);
    u.sunDirection.value.copy(L.lightDir);
    u.sunColor.value.copy(L.light).multiplyScalar(Math.min(1.3, 0.5 + L.lightIntensity * 0.4) * (1 + L.moon * 0.9));
    if (L.moon > 0.01) u.sunColor.value.lerp(new Color("#dfe8ff").multiplyScalar(1.5), L.moon * 0.6);
    u.waterColor.value.copy(L.water);
    u.distortionScale.value = L.distortion;
  });

  return <primitive object={water} />;
}
