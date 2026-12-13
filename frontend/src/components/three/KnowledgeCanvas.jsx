'use client'

import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Stars } from '@react-three/drei'
import { useRef } from 'react'

function Core() {
  const group = useRef(null)
  const core = useRef(null)
  const ring = useRef(null)
  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.x += (state.pointer.y * 0.12 - group.current.rotation.x) * 0.025
      group.current.rotation.y += (state.pointer.x * 0.16 - group.current.rotation.y) * 0.025
    }
    if (core.current) core.current.rotation.y += delta * 0.12
    if (ring.current) ring.current.rotation.z -= delta * 0.08
    state.gl.setClearColor('#08090d', 0)
  })

  return (
    <group ref={group}>
      <Float speed={0.45} rotationIntensity={0.12} floatIntensity={0.3}>
        <mesh ref={core}>
          <icosahedronGeometry args={[1.1, 2]} />
          <meshStandardMaterial color="#7659ff" emissive="#301d87" emissiveIntensity={1.35} roughness={0.28} metalness={0.72} wireframe />
        </mesh>
        <mesh scale={0.72}>
          <icosahedronGeometry args={[1.1, 1]} />
          <meshStandardMaterial color="#15102c" emissive="#563cff" emissiveIntensity={0.5} roughness={0.3} metalness={0.8} />
        </mesh>
        <mesh ref={ring} rotation={[1.05, 0.3, 0]} scale={[1.55, 1.55, 0.16]}>
          <torusGeometry args={[1, 0.012, 8, 96]} />
          <meshBasicMaterial color="#42d9ff" transparent opacity={0.78} />
        </mesh>
      </Float>
      <Stars radius={8} depth={4} count={65} factor={1.2} saturation={0.25} fade speed={0.12} />
      <pointLight position={[3, 2, 4]} color="#7957ff" intensity={3} distance={8} />
      <pointLight position={[-3, -1, 2]} color="#42d9ff" intensity={1.6} distance={7} />
    </group>
  )
}

export default function KnowledgeCanvas() {
  return (
    <Canvas
      camera={{ position: [0, 0, 4.2], fov: 40 }}
      dpr={[1, 1.35]}
      gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
      fallback={<div className="hero-orb-fallback" aria-hidden="true" />}
    >
      <ambientLight intensity={0.35} />
      <Core />
    </Canvas>
  )
}
