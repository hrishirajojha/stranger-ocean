import { useEffect, useMemo } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import { Color, PlaneGeometry, RepeatWrapping, TextureLoader, Vector3 } from "three";
import { Water } from "three/examples/jsm/objects/Water.js";
import { runtime, useStore, useTier } from "@/lib/store";

const MOON_SILVER = new Color("#cfdcf5");

export default function OceanWater() {
  const tier = useTier();
  const reduced = useStore((s) => s.prefs.reducedMotion);
  const normals = useLoader(TextureLoader, "/textures/waternormals.jpg");
  normals.wrapS = normals.wrapT = RepeatWrapping;
  const res = tier === "high" ? 512 : 256;

  const water = useMemo(() => {
    const w = new Water(new PlaneGeometry(10000, 10000), {
      textureWidth: res, textureHeight: res, waterNormals: normals,
      sunDirection: new Vector3(0, 1, 0), sunColor: 0xffffff, waterColor: 0x001e2f,
      distortionScale: 2.4, fog: true, alpha: 1,
    });
    w.rotation.x = -Math.PI / 2;
    w.material.uniforms.size.value = 1.0;
    return w;
  }, [res, normals]);

  useEffect(() => () => { water.geometry.dispose(); water.material.dispose(); }, [water]);

  useFrame((_, dt) => {
    const L = runtime.live; if (!L) return;
    const u = water.material.uniforms;
    u.time.value += Math.min(dt, 0.05) * (reduced ? 0.12 : 0.3);
    u.sunDirection.value.copy(L.lightDir);
    u.sunColor.value.copy(L.light).multiplyScalar(0.35 + L.lightIntensity * 0.3).lerp(MOON_SILVER, L.moon * 0.5);
    u.waterColor.value.copy(L.water);
    u.distortionScale.value = L.distortion;
  });

  return <primitive object={water} />;
}
