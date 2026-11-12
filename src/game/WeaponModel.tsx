import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import aster from "@/assets/models/aster-16.glb.asset.json";
import pulse from "@/assets/models/pulse-9.glb.asset.json";
import breaker from "@/assets/models/breaker-12.glb.asset.json";
import blade from "@/assets/models/combat-blade.glb.asset.json";
import vantage from "@/assets/models/vantage-7.glb.asset.json";
import longshot from "@/assets/models/longshot-50.glb.asset.json";
import bastion from "@/assets/models/bastion-60.glb.asset.json";
import kestrel from "@/assets/models/kestrel-9.glb.asset.json";
import iron from "@/assets/models/iron-6.glb.asset.json";
import rupture from "@/assets/models/rupture-rl.glb.asset.json";
import scope from "@/assets/models/rifle-scope.glb.asset.json";

const MODELS = [aster, pulse, breaker, blade, vantage, longshot, bastion, kestrel, iron, rupture];
const LENGTHS = [0.8, 0.54, 0.86, 0.48, 1.05, 1.5, 0.94, 0.36, 0.4, 1.02];
for (const model of [...MODELS, scope]) useGLTF.preload(model.url);

function restyle(source: THREE.Group, weapon: number, length: number, textures: boolean) {
  const model = source.clone(true);
  const css = getComputedStyle(document.documentElement);
  const color = (token: string) => css.getPropertyValue(token).trim();
  const shell = color(weapon === 9 ? "--weapon-field" : "--weapon-metal");
  const textureCache = new Map<THREE.Texture, THREE.CanvasTexture>();
  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const grip = /magazine|clip/i.test(node.name);
    const original = Array.isArray(node.material) ? node.material[0] : node.material;
    const sourceMap = original instanceof THREE.MeshStandardMaterial ? original.map : null;
    const sourceImage = sourceMap?.image;
    const validImage = sourceImage instanceof ImageBitmap || sourceImage instanceof HTMLImageElement || sourceImage instanceof HTMLCanvasElement;
    let map: THREE.CanvasTexture | undefined;
    if (textures && sourceMap && validImage) {
      map = textureCache.get(sourceMap);
      if (!map) {
        const canvas = document.createElement("canvas"); canvas.width = sourceImage.width; canvas.height = sourceImage.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(sourceImage, 0, 0);
          const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const accent = new THREE.Color(color(weapon === 9 || weapon === 1 ? "--weapon-field" : "--weapon-accent"));
          accent.convertLinearToSRGB();
          for (let i = 0; i < image.data.length; i += 4) {
            const r = image.data[i] ?? 0, g = image.data[i + 1] ?? 0, b = image.data[i + 2] ?? 0;
            const brightness = Math.max(r, g, b), saturation = brightness - Math.min(r, g, b);
            if (saturation > 55) { const shade = brightness / 255; image.data[i] = accent.r * 255 * shade; image.data[i + 1] = accent.g * 255 * shade; image.data[i + 2] = accent.b * 255 * shade; }
          }
          ctx.putImageData(image, 0, 0);
          map = new THREE.CanvasTexture(canvas); map.flipY = sourceMap.flipY; map.colorSpace = THREE.SRGBColorSpace;
          map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearMipmapLinearFilter;
          textureCache.set(sourceMap, map);
        }
      }
    }
    node.material = new THREE.MeshStandardMaterial({ map: map ?? null, color: map ? color("--weapon-base") : grip ? color("--weapon-grip") : shell, metalness: grip ? 0.15 : 0.55, roughness: grip ? 0.85 : 0.4 });
    node.frustumCulled = false;
  });
  if (weapon === 3) { model.rotation.x = -Math.PI / 2; model.rotation.z = 0.45; }
  else model.rotation.y = 0;
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model), size = bounds.getSize(new THREE.Vector3());
  const scale = length / Math.max(size.z, 0.01);
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  bounds.setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -center.y, -bounds.max.z + 0.1);
  return model;
}

export default function WeaponModel({ weapon, textures = true }: { weapon: number; textures?: boolean }) {
  const { scene } = useGLTF((MODELS[weapon] ?? aster).url);
  const { scene: scopeScene } = useGLTF(scope.url);
  const model = useMemo(() => restyle(scene, weapon, LENGTHS[weapon] ?? 0.8, textures), [scene, weapon, textures]);
  const optic = useMemo(() => restyle(scopeScene, weapon, 0.3, textures), [scopeScene, weapon, textures]);
  useEffect(() => {
    return () => { const maps = new Set<THREE.Texture>(); for (const object of [model, optic]) object.traverse((node) => { if (node instanceof THREE.Mesh) { const mats = Array.isArray(node.material) ? node.material : [node.material]; mats.forEach((m) => { if (m instanceof THREE.MeshStandardMaterial && m.map) maps.add(m.map); m.dispose(); }); } }); maps.forEach((map) => map.dispose()); };
  }, [model, optic]);
  return <group name={`weapon-${weapon}`}>
    <primitive object={model} />
    {weapon === 4 && <group position={[0, 0.17, -0.38]}><primitive object={optic} /></group>}
  </group>;
}