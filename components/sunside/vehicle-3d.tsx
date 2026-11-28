'use client'

import { useEffect, useMemo, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import type { DirectionalLight } from 'three'
import type { Sample } from '@/lib/journey'
import { type Cabin, HEAT_STYLE } from '@/lib/seats'

const WALL = '#e7e5e4'
const T = 0.06

function Box({
  position,
  size,
  color = WALL,
  opacity = 1,
}: {
  position: [number, number, number]
  size: [number, number, number]
  color?: string
  opacity?: number
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} roughness={0.8} />
    </mesh>
  )
}

function Shell({ cabin }: { cabin: Cabin }) {
  const { width: W, length: Lg, windowBottom: wb, windowTop: wt } = cabin
  const roofY = wt + 0.12
  const pillars = Math.max(1, Math.round(Lg / 1.3))
  const sideWall = (x: number) => (
    <group>
      <Box position={[x, wb / 2, 0]} size={[T, wb, Lg]} />
      <Box position={[x, (wt + roofY) / 2, 0]} size={[T, roofY - wt, Lg]} />
      {Array.from({ length: pillars + 1 }, (_, i) => (
        <Box key={i} position={[x, (wb + wt) / 2, -Lg / 2 + (i * Lg) / pillars]} size={[T, wt - wb, 0.08]} color="#a8a29e" />
      ))}
    </group>
  )
  const endWall = (z: number, glass: boolean) =>
    glass ? (
      <Box position={[0, (wb - 0.1) / 2, z]} size={[W, wb - 0.1, T]} />
    ) : (
      <Box position={[0, roofY / 2, z]} size={[W, roofY, T]} />
    )
  return (
    <group>
      {sideWall(-W / 2)}
      {sideWall(W / 2)}
      {endWall(-Lg / 2, cabin.frontGlass)}
      {endWall(Lg / 2, cabin.rearGlass)}
      <Box position={[0, roofY, 0]} size={[W + T, T, Lg + T]} color="#d6d3d1" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[W, Lg]} />
        <meshStandardMaterial color="#d6d3d1" />
      </mesh>
    </group>
  )
}

function Seats({ cabin, sample }: { cabin: Cabin; sample: Sample }) {
  const seatW = 0.42
  return (
    <group>
      {cabin.seats.map((s, i) => {
        const x = s.x - cabin.width / 2
        const z = s.y - cabin.length / 2
        const color = HEAT_STYLE[sample.heat[i]].color
        const seatTop = cabin.lapHeight - 0.08
        return (
          <group key={s.id} position={[x, 0, z]}>
            <Box position={[0, seatTop / 2, 0]} size={[seatW, seatTop, 0.45]} color={color} />
            <Box position={[0, seatTop + 0.35, 0.22]} size={[seatW, 0.7, 0.09]} color={color} />
            <mesh position={[0, cabin.faceHeight, 0.08]} castShadow receiveShadow>
              <sphereGeometry args={[0.11, 20, 16]} />
              <meshStandardMaterial color="#e7c9a9" roughness={0.6} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

function SunLight({ sample }: { sample: Sample }) {
  const ref = useRef<DirectionalLight>(null)
  const dir = useMemo(() => {
    const a = (Math.max(sample.altitude, 0) * Math.PI) / 180
    const r = (sample.rel * Math.PI) / 180
    return [Math.sin(r) * Math.cos(a), Math.sin(a), -Math.cos(r) * Math.cos(a)] as const
  }, [sample.altitude, sample.rel])
  const up = sample.altitude > 0
  useEffect(() => {
    ref.current?.shadow.camera.updateProjectionMatrix()
  }, [])
  return (
    <>
      <directionalLight
        ref={ref}
        position={[dir[0] * 30, dir[1] * 30 + 0.01, dir[2] * 30]}
        intensity={up ? 3.2 : 0}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0006}
      />
      {up && (
        <mesh position={[dir[0] * 13, dir[1] * 13, dir[2] * 13]}>
          <sphereGeometry args={[0.7, 24, 16]} />
          <meshBasicMaterial color="#fbbf24" />
        </mesh>
      )}
    </>
  )
}

export default function Vehicle3D({ cabin, sample }: { cabin: Cabin; sample: Sample }) {
  const dist = cabin.vehicle === 'car' ? 5.5 : 13
  return (
    <Canvas shadows camera={{ position: [dist * 0.55, dist * 0.75, dist * 0.7], fov: 40 }} dpr={[1, 2]}>
      <color attach="background" args={[sample.altitude > 0 ? '#e0f2fe' : '#292524']} />
      <hemisphereLight args={['#ffffff', '#a8a29e', sample.altitude > 0 ? 0.7 : 0.25]} />
      <SunLight sample={sample} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#a3b18a" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
        <planeGeometry args={[cabin.width + 3, 60]} />
        <meshStandardMaterial color="#57534e" />
      </mesh>
      <Shell cabin={cabin} />
      <Seats cabin={cabin} sample={sample} />
      <Html position={[0, cabin.windowTop + 0.5, -cabin.length / 2 - 0.4]} center>
        <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-bold tracking-widest whitespace-nowrap text-background">
          FRONT
        </span>
      </Html>
      <OrbitControls enablePan={false} minDistance={dist * 0.4} maxDistance={dist * 2} maxPolarAngle={Math.PI / 2.1} target={[0, 0.6, 0]} />
    </Canvas>
  )
}
