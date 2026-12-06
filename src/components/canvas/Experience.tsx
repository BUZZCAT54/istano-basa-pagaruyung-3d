import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CAMERA_PRESETS } from '../../data/spots';
import { CameraRig } from './CameraRig';
import { PagaruyungBlockout } from './PagaruyungBlockout';
import { PagaruyungModel } from './PagaruyungModel';

export interface ExperienceProps {
  useBakedModel?: boolean;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uHorizonCoolColor;
  uniform vec3 uHorizonWarmColor;
  uniform vec3 uHorizonGlowColor;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.15, 1.0);
    float horizonFactor = pow(1.0 - clamp(h, 0.0, 1.0), 5.5);
    float midFactor = pow(1.0 - clamp(h, 0.0, 1.0), 2.6);

    float sunAzimuth = smoothstep(-0.75, 0.95, dir.z);
    float sunCore = pow(max(0.0, dot(normalize(vec3(dir.x * 0.7, 0.0, dir.z)), vec3(0.0, 0.0, 1.0))), 3.0);

    vec3 skyCol = mix(uZenithColor, uMidSkyColor, midFactor);
    vec3 horizonBand = mix(uHorizonCoolColor, uHorizonWarmColor, sunAzimuth * 0.72);
    horizonBand = mix(horizonBand, uHorizonGlowColor, sunCore * 0.42);

    vec3 finalCol = mix(skyCol, horizonBand, horizonFactor);

    if (h > 0.24) {
      vec2 gridCoord = vec2(atan(dir.z, dir.x), dir.y) * 95.0;
      vec2 cellId = floor(gridCoord);
      vec2 cellUv = fract(gridCoord) - 0.5;
      float starRand = hash21(cellId);
      if (starRand > 0.989) {
        vec2 offset = vec2(hash21(cellId + 11.3), hash21(cellId + 27.1)) - 0.5;
        float dist = length(cellUv - offset * 0.45);
        float circle = smoothstep(0.14, 0.02, dist);
        float starFade = smoothstep(0.24, 0.68, h);
        finalCol += vec3(0.42, 0.50, 0.70) * circle * starFade * ((starRand - 0.989) / 0.011);
      }
    }

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

function createBukitBarisanGeometry(
  radius: number,
  baseY: number,
  segments: number,
  amplitude: number,
  minHeight: number,
  phase: number,
): THREE.BufferGeometry {
  const positions: number[] = [];

  const sampleHeight = (angle: number) => {
    const h1 = Math.sin(angle * 3.0 + phase) * 0.45 + 0.5;
    const h2 = Math.sin(angle * 7.0 - phase * 1.4) * 0.3;
    const h3 = Math.cos(angle * 13.0 + phase * 0.7) * 0.16;
    const axialBoost = Math.pow(Math.abs(Math.sin(angle)), 2.2) * 0.45;
    const norm = Math.max(0.14, h1 + h2 + h3 + axialBoost);
    return baseY + minHeight + norm * amplitude;
  };

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;

    const x0 = Math.cos(a0) * radius;
    const z0 = Math.sin(a0) * radius;
    const y0 = sampleHeight(a0);

    const x1 = Math.cos(a1) * radius;
    const z1 = Math.sin(a1) * radius;
    const y1 = sampleHeight(a1);

    positions.push(x0, baseY, z0, x1, baseY, z1, x1, y1, z1);
    positions.push(x0, baseY, z0, x1, y1, z1, x0, y0, z0);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

interface TreePlacement {
  x: number;
  z: number;
  scale: number;
  rotY: number;
  shade: number;
}

function generateForestPlacements(count: number): TreePlacement[] {
  let seed = 19450817;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const trees: TreePlacement[] = [];
  let attempts = 0;
  while (trees.length < count && attempts < count * 8) {
    attempts++;
    const angle = rand() * Math.PI * 2;
    const dist = 26 + rand() * 88;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist + 12;

    // Jaga area kompleks utama Istano, Laman Rangkiang, dan jalur masuk tengah tetap terbuka
    const insideCourtyard =
      Math.abs(x) < 25.5 && z > -13 && z < 40.5;
    const onApproachCorridor =
      Math.abs(x) < 6.2 && z >= 36 && z < 65;
    // Jaga koridor pandang langsung kamera AERIAL (pos [31, 21.5, 48] -> [-2.8, 5.8, 10.5])
    const blocksAerialCamera =
      x > 12 && x < 48 && z > 28 && z < 65;
    const blocksZoneRangkiangCamera =
      x > 10 && x < 34 && z > 30 && z < 54;

    if (
      insideCourtyard ||
      onApproachCorridor ||
      blocksAerialCamera ||
      blocksZoneRangkiangCamera
    ) {
      continue;
    }

    trees.push({
      x,
      z,
      scale: 0.72 + rand() * 0.95,
      rotY: rand() * Math.PI * 2,
      shade: 0.75 + rand() * 0.45,
    });
  }
  return trees;
}

function createOrganicCanopyGeometry(seedOffset: number): THREE.BufferGeometry {
  const geom = new THREE.IcosahedronGeometry(1.0, 1);
  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * 3.7 + seedOffset) * Math.cos(z * 4.1 - seedOffset);
    const n2 = Math.cos(y * 5.2 + x * 2.9);
    const radial = 0.84 + 0.24 * n1 + 0.14 * n2;
    // Ratakan bagian bawah kanopi agar tampak seperti tajuk pohon hujan tropis alami
    const yScaled = y < 0 ? y * 0.55 : y * 0.92;
    pos.setXYZ(i, x * radial, yScaled * radial, z * radial);
  }
  geom.computeVertexNormals();
  return geom;
}

function TropicalLandscape() {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyLowRef = useRef<THREE.InstancedMesh>(null);
  const canopyTopRef = useRef<THREE.InstancedMesh>(null);

  const trees = useMemo(() => generateForestPlacements(340), []);
  const canopyGeoms = useMemo(
    () => ({
      low: createOrganicCanopyGeometry(1.3),
      top: createOrganicCanopyGeometry(4.7),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      canopyGeoms.low.dispose();
      canopyGeoms.top.dispose();
    };
  }, [canopyGeoms]);

  useEffect(() => {
    const trunk = trunkRef.current;
    const cLow = canopyLowRef.current;
    const cTop = canopyTopRef.current;
    if (!trunk || !cLow || !cTop) return;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    trees.forEach((t, i) => {
      const trunkH = 3.0 * t.scale;
      dummy.position.set(t.x, trunkH * 0.5 - 0.1, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(0.24 * t.scale, trunkH, 0.24 * t.scale);
      dummy.updateMatrix();
      trunk.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, trunkH + 1.15 * t.scale, t.z);
      dummy.scale.set(2.6 * t.scale, 1.85 * t.scale, 2.6 * t.scale);
      dummy.updateMatrix();
      cLow.setMatrixAt(i, dummy.matrix);
      tint.setRGB(0.032 * t.shade, 0.085 * t.shade, 0.058 * t.shade);
      cLow.setColorAt(i, tint);

      dummy.position.set(
        t.x + Math.sin(t.rotY) * 0.55 * t.scale,
        trunkH + 2.35 * t.scale,
        t.z + Math.cos(t.rotY) * 0.55 * t.scale,
      );
      dummy.scale.set(1.85 * t.scale, 1.6 * t.scale, 1.85 * t.scale);
      dummy.updateMatrix();
      cTop.setMatrixAt(i, dummy.matrix);
      tint.setRGB(0.042 * t.shade, 0.105 * t.shade, 0.072 * t.shade);
      cTop.setColorAt(i, tint);
    });

    trunk.instanceMatrix.needsUpdate = true;
    cLow.instanceMatrix.needsUpdate = true;
    cTop.instanceMatrix.needsUpdate = true;
    if (cLow.instanceColor) cLow.instanceColor.needsUpdate = true;
    if (cTop.instanceColor) cTop.instanceColor.needsUpdate = true;
  }, [trees]);

  return (
    <group name="TROPICAL_LANDSCAPE">
      {/* Hamparan tanah berumput gelap di luar tembok batu pelataran */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.07, 14]}
        receiveShadow
      >
        <circleGeometry args={[220, 64]} />
        <meshStandardMaterial
          color="#060D0A"
          roughness={0.98}
          metalness={0.0}
        />
      </mesh>

      {/* Batang pohon & kanopi hutan tropis Minangkabau (3 draw call) */}
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, trees.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.7, 1.0, 1.0, 6]} />
        <meshStandardMaterial color="#140F0C" roughness={0.95} />
      </instancedMesh>

      <instancedMesh
        ref={canopyLowRef}
        args={[canopyGeoms.low, undefined, trees.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.95} metalness={0.0} flatShading />
      </instancedMesh>

      <instancedMesh
        ref={canopyTopRef}
        args={[canopyGeoms.top, undefined, trees.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial roughness={0.93} metalness={0.0} flatShading />
      </instancedMesh>
    </group>
  );
}

function TwilightEnvironment() {
  const skyMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uZenithColor: { value: new THREE.Color('#070A12') },
          uMidSkyColor: { value: new THREE.Color('#0F1C30') },
          uHorizonCoolColor: { value: new THREE.Color('#1B2A3D') },
          uHorizonWarmColor: { value: new THREE.Color('#B8572D') },
          uHorizonGlowColor: { value: new THREE.Color('#D98743') },
        },
        vertexShader: SKY_VERTEX_SHADER,
        fragmentShader: SKY_FRAGMENT_SHADER,
      }),
    [],
  );

  const ridgeGeometries = useMemo(
    () => ({
      near: createBukitBarisanGeometry(118, -2, 160, 12.0, 6.0, 0.35),
      mid: createBukitBarisanGeometry(156, -2.5, 170, 18.0, 11.0, 1.45),
      far: createBukitBarisanGeometry(198, -3, 180, 26.0, 16.0, 2.75),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      skyMaterial.dispose();
      ridgeGeometries.near.dispose();
      ridgeGeometries.mid.dispose();
      ridgeGeometries.far.dispose();
    };
  }, [skyMaterial, ridgeGeometries]);

  return (
    <group name="TWILIGHT_ENVIRONMENT">
      <mesh material={skyMaterial} frustumCulled={false}>
        <sphereGeometry args={[250, 48, 32]} />
      </mesh>

      {/* Tiga lapis siluet Bukit Barisan memudar ke kabut blue-hour */}
      <mesh geometry={ridgeGeometries.far}>
        <meshBasicMaterial color="#121E2D" side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={ridgeGeometries.mid}>
        <meshBasicMaterial color="#0D1622" side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={ridgeGeometries.near}>
        <meshBasicMaterial color="#091019" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function ArchitecturalLighting({ isBakedActive }: { isBakedActive: boolean }) {
  const accentScale = isBakedActive ? 0.35 : 1.0;

  return (
    <group name="ARCHITECTURAL_LIGHTING">
      <hemisphereLight
        args={['#5479BD', '#1B1612', isBakedActive ? 0.55 : 0.85]}
      />

      {/* Cahaya senja / rembulan tipis untuk memberi siluet & specular lembut */}
      <directionalLight
        position={[-18, 22, 46]}
        intensity={isBakedActive ? 0.65 : 1.35}
        color="#FF9F56"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-near={5}
        shadow-camera-far={120}
        shadow-camera-left={-36}
        shadow-camera-right={36}
        shadow-camera-top={36}
        shadow-camera-bottom={-36}
      />

      <directionalLight
        position={[18, 28, -36]}
        intensity={isBakedActive ? 0.72 : 0.95}
        color="#7098E0"
      />

      {/* Lampu aksen 2700K (skala direduksi otomatis bila tekstur Cycles baked aktif) */}
      <pointLight
        position={[0, 3.2, 6.2]}
        color="#FF9D42"
        intensity={20 * accentScale}
        distance={16}
        decay={2}
      />
      <pointLight
        position={[-10.5, 4.4, 5.8]}
        color="#FF9D42"
        intensity={18 * accentScale}
        distance={16}
        decay={2}
      />
      <pointLight
        position={[10.5, 4.4, 5.8]}
        color="#FF9D42"
        intensity={18 * accentScale}
        distance={16}
        decay={2}
      />
      <pointLight
        position={[-9.0, 2.5, 24.0]}
        color="#FF9D42"
        intensity={20 * accentScale}
        distance={17}
        decay={2}
      />
      <pointLight
        position={[9.0, 2.5, 24.0]}
        color="#FF9D42"
        intensity={20 * accentScale}
        distance={17}
        decay={2}
      />
    </group>
  );
}

/**
 * Kanvas WebGL utama dengan Sky Dome blue-hour, hutan tropis InstancedMesh,
 * siluet Bukit Barisan berkabut, serta aset Cycles `.glb` dengan fallback ke blockout.
 */
export function Experience({ useBakedModel = true }: ExperienceProps) {
  const [bakedLoaded, setBakedLoaded] = useState(false);

  return (
    <div className="absolute inset-0 h-full w-full bg-canvas">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{
          position: CAMERA_PRESETS.AERIAL.position,
          fov: CAMERA_PRESETS.AERIAL.fov ?? 45,
          near: 0.1,
          far: 500,
        }}
      >
        <color attach="background" args={['#07090D']} />
        <fog attach="fog" args={['#141F2E', 55, 215]} />

        <TwilightEnvironment />
        <TropicalLandscape />
        <ArchitecturalLighting isBakedActive={useBakedModel && bakedLoaded} />
        <CameraRig />

        {useBakedModel ? (
          <PagaruyungModel
            onLoaded={() => setBakedLoaded(true)}
            onUnavailable={() => setBakedLoaded(false)}
            fallback={<PagaruyungBlockout />}
          />
        ) : (
          <PagaruyungBlockout />
        )}

        <EffectComposer multisampling={2} enableNormalPass={false}>
          <Bloom
            luminanceThreshold={1.1}
            mipmapBlur
            intensity={0.42}
            radius={0.58}
          />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
