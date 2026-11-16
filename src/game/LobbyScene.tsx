// Titanfall-style lobby backdrop: the player's pilot in front of their titan in a dim hangar.
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { TitanMesh, PilotFigure, TITAN_COLORS, titanScale, animateTitan } from "./Models";
import { skinById } from "./economy";
import type { TitanId } from "./sim";

function Rig({ titan, skin }: { titan: TitanId; skin: string }) {
  const t = useRef<THREE.Group | null>(null), pilot = useRef<THREE.Group>(null);
  useFrame(({ clock, camera }) => {
    const s = clock.elapsedTime;
    if (t.current) { animateTitan(t.current, 0, 0); t.current.rotation.y = Math.PI - 0.35 + Math.sin(s * 0.3) * 0.04; }
    if (pilot.current) pilot.current.position.y = Math.sin(s * 1.6) * 0.008;
    camera.position.x = 1.6 + Math.sin(s * 0.15) * 0.15; camera.lookAt(-0.2, 1.7, 0);
  });
  const sk = skinById(skin), sc = titanScale(titan);
  return (
    <>
      <group position={[-2.2, 0, -2.5]} scale={[sc, 1, sc]}><TitanMesh ref={(el) => { t.current = el; }} shadows color={TITAN_COLORS[titan]} key={titan} /></group>
      <group ref={pilot} position={[0.6, 0, 0.6]} rotation={[0, Math.PI + 0.4, 0]}><PilotFigure body={sk.body} visor={sk.visor} /></group>
    </>
  );
}

export default function LobbyScene({ titan, skin }: { titan: TitanId; skin: string }) {
  return (
    <Canvas shadows camera={{ position: [1.6, 1.8, 5.2], fov: 42 }} dpr={[1, 1.5]} className="!absolute inset-0">
      <color attach="background" args={["#0b1016"]} />
      <fog attach="fog" args={["#0b1016", 8, 22]} />
      <ambientLight intensity={0.25} />
      <spotLight position={[3, 7, 4]} angle={0.5} penumbra={0.6} intensity={120} color="#dbe8ff" castShadow />
      <pointLight position={[-5, 3, -4]} intensity={40} color="#ff9a4a" />
      <pointLight position={[4, 2, -3]} intensity={30} color="#4fc3f7" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[60, 60]} /><meshStandardMaterial color="#1a2028" roughness={0.6} metalness={0.4} /></mesh>
      <gridHelper args={[40, 40, "#2c3a48", "#1c2630"]} position={[0, 0.01, 0]} />
      {/* hangar back wall with ribbing and light strips */}
      <mesh position={[0, 5, -7]}><boxGeometry args={[30, 10, 0.5]} /><meshStandardMaterial color="#151b22" roughness={0.8} /></mesh>
      {[-9, -6, -3, 0, 3, 6, 9].map((x) => <mesh key={x} position={[x, 5, -6.6]}><boxGeometry args={[0.5, 10, 0.4]} /><meshStandardMaterial color="#222a33" metalness={0.5} roughness={0.5} /></mesh>)}
      {[-7.5, 4.5].map((x) => <mesh key={x} position={[x, 3.5, -6.35]}><boxGeometry args={[2.2, 0.08, 0.05]} /><meshStandardMaterial color="#000" emissive="#ffb070" emissiveIntensity={3} /></mesh>)}
      <mesh position={[-2.2, 0.05, -2.5]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[2.2, 2.35, 48]} /><meshStandardMaterial color="#000" emissive="#4fc3f7" emissiveIntensity={1.5} /></mesh>
      <Rig titan={titan} skin={skin} />
    </Canvas>
  );
}
