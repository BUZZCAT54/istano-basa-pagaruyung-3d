import { Edges, Line } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { ZONES } from '../../data/spots';
import { useTourStore } from '../../store/useTourStore';
import type {
  MeshNodeName,
  SpotId,
  ZoneId,
} from '../../types/tour';

export interface PagaruyungBlockoutProps {
  visible?: boolean;
}

const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => undefined;
const MESH_RAYCAST: THREE.Object3D['raycast'] = THREE.Mesh.prototype.raycast;

const GOLD_EDGE_HDR = new THREE.Color('#E2B857').multiplyScalar(1.75);
const LANTERN_HDR = new THREE.Color('#FF9D42').multiplyScalar(2.4);
const WINDOW_HDR = new THREE.Color('#FF8C32').multiplyScalar(1.45);

interface GonjongConfig {
  halfSpan: number;
  halfDepth: number;
  centerDip: number;
  hornHeight: number;
  hornFlare?: number;
  thickness?: number;
  leftHornScale?: number;
  rightHornScale?: number;
  uSegs?: number;
  vSegs?: number;
}

function createGonjongRoofGeometry({
  halfSpan,
  halfDepth,
  centerDip,
  hornHeight,
  hornFlare = 0.65,
  thickness = 0.16,
  leftHornScale = 1,
  rightHornScale = 1,
  uSegs = 26,
  vSegs = 10,
}: GonjongConfig): THREE.BufferGeometry {
  const cols = uSegs + 1;
  const rows = vSegs + 1;

  const evalPoint = (
    uNorm: number,
    vNorm: number,
    yOffset: number,
  ): [number, number, number] => {
    const au = Math.abs(uNorm);
    const av = Math.abs(vNorm);
    const hornScale = uNorm < 0 ? leftHornScale : rightHornScale;
    const localHornH = THREE.MathUtils.lerp(centerDip, hornHeight, hornScale);
    const ridgeY = centerDip + (localHornH - centerDip) * Math.pow(au, 2.2);
    const flare = hornFlare * hornScale * Math.pow(au, 2.4);
    const xBase = uNorm * (halfSpan + flare * (1 - 0.65 * av));
    const zExtent = halfDepth * (1 - 0.52 * Math.pow(au, 1.85));
    const z = vNorm * zExtent;
    const y = ridgeY * Math.pow(1 - av, 1.25) + yOffset;
    return [xBase, y, z];
  };

  const positions: number[] = [];

  const pushTri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
  ) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  const topGrid: [number, number, number][][] = [];
  const botGrid: [number, number, number][][] = [];

  for (let iu = 0; iu < cols; iu++) {
    const uNorm = (iu / uSegs) * 2 - 1;
    const topCol: [number, number, number][] = [];
    const botCol: [number, number, number][] = [];
    for (let iv = 0; iv < rows; iv++) {
      const vNorm = (iv / vSegs) * 2 - 1;
      topCol.push(evalPoint(uNorm, vNorm, 0));
      botCol.push(evalPoint(uNorm, vNorm, -thickness));
    }
    topGrid.push(topCol);
    botGrid.push(botCol);
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      // Top surface (+Y winding)
      pushQuad(
        topGrid[iu][iv],
        topGrid[iu][iv + 1],
        topGrid[iu + 1][iv + 1],
        topGrid[iu + 1][iv],
      );
      // Bottom soffit (-Y winding)
      pushQuad(
        botGrid[iu][iv],
        botGrid[iu + 1][iv],
        botGrid[iu + 1][iv + 1],
        botGrid[iu][iv + 1],
      );
    }
  }

  // Front & back eave borders (v = -1 and v = +1)
  for (let iu = 0; iu < uSegs; iu++) {
    pushQuad(
      topGrid[iu][0],
      topGrid[iu + 1][0],
      botGrid[iu + 1][0],
      botGrid[iu][0],
    );
    pushQuad(
      topGrid[iu + 1][vSegs],
      topGrid[iu][vSegs],
      botGrid[iu][vSegs],
      botGrid[iu + 1][vSegs],
    );
  }

  // Left & right horn gable borders (u = -1 and u = +1)
  for (let iv = 0; iv < vSegs; iv++) {
    pushQuad(
      topGrid[0][iv + 1],
      topGrid[0][iv],
      botGrid[0][iv],
      botGrid[0][iv + 1],
    );
    pushQuad(
      topGrid[uSegs][iv],
      topGrid[uSegs][iv + 1],
      botGrid[uSegs][iv + 1],
      botGrid[uSegs][iv],
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function createGonjongSingokGeometry({
  halfSpan,
  halfDepth,
  centerDip,
  hornHeight,
  hornFlare = 0.65,
  leftHornScale = 1,
  rightHornScale = 1,
  side,
}: GonjongConfig & { side: 'left' | 'right' }): THREE.BufferGeometry {
  const sign = side === 'left' ? -1 : 1;
  const hornScale = side === 'left' ? leftHornScale : rightHornScale;
  const peakY = THREE.MathUtils.lerp(centerDip, hornHeight, hornScale) - 0.08;
  const peakX = sign * (halfSpan + hornFlare * hornScale * 0.94);
  const eaveZ = halfDepth * 0.48;
  const baseX = sign * (halfSpan + hornFlare * hornScale * 0.32);

  const positions = [
    // Outer face
    baseX, 0, -eaveZ,
    baseX, 0, eaveZ,
    peakX, peakY, 0,
    // Inner face (closed double-side for clean shading)
    baseX, 0, eaveZ,
    baseX, 0, -eaveZ,
    peakX, peakY, 0,
  ];

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

function createFlaredBoxGeometry(
  bottomW: number,
  bottomD: number,
  topW: number,
  topD: number,
  height: number,
): THREE.BufferGeometry {
  const bw = bottomW / 2;
  const bd = bottomD / 2;
  const tw = topW / 2;
  const td = topD / 2;

  const b0: [number, number, number] = [-bw, 0, bd];
  const b1: [number, number, number] = [bw, 0, bd];
  const b2: [number, number, number] = [bw, 0, -bd];
  const b3: [number, number, number] = [-bw, 0, -bd];

  const t0: [number, number, number] = [-tw, height, td];
  const t1: [number, number, number] = [tw, height, td];
  const t2: [number, number, number] = [tw, height, -td];
  const t3: [number, number, number] = [-tw, height, -td];

  const positions: number[] = [];
  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
  ) => {
    positions.push(
      a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
      a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2],
    );
  };

  pushQuad(b0, b1, t1, t0); // +Z front
  pushQuad(b2, b3, t3, t2); // -Z back
  pushQuad(b1, b2, t2, t1); // +X right
  pushQuad(b3, b0, t0, t3); // -X left
  pushQuad(t0, t1, t2, t3); // +Y top
  pushQuad(b3, b2, b1, b0); // -Y bottom

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

interface HighlightEdgesProps {
  active: boolean;
  threshold?: number;
  lineWidth?: number;
}

function HighlightEdges({
  active,
  threshold = 22,
  lineWidth = 2.0,
}: HighlightEdgesProps) {
  if (!active) {
    return null;
  }

  return (
    <Edges
      threshold={threshold}
      lineWidth={lineWidth}
      color={GOLD_EDGE_HDR}
      toneMapped={false}
    />
  );
}

interface GonjongRoofProps {
  position: [number, number, number];
  rotationY?: number;
  config: GonjongConfig;
  finials?: 'both' | 'left' | 'right' | 'none';
  gables?: 'both' | 'left' | 'right' | 'none';
  highlighted: boolean;
  roofMaterial: THREE.Material;
  gableMaterial: THREE.Material;
  goldMaterial: THREE.Material;
}

function GonjongRoof({
  position,
  rotationY = 0,
  config,
  finials = 'both',
  gables = 'both',
  highlighted,
  roofMaterial,
  gableMaterial,
  goldMaterial,
}: GonjongRoofProps) {
  const { roofGeo, leftGableGeo, rightGableGeo } = useMemo(() => {
    const roof = createGonjongRoofGeometry(config);
    const leftGable =
      gables === 'both' || gables === 'left'
        ? createGonjongSingokGeometry({ ...config, side: 'left' })
        : null;
    const rightGable =
      gables === 'both' || gables === 'right'
        ? createGonjongSingokGeometry({ ...config, side: 'right' })
        : null;
    return { roofGeo: roof, leftGableGeo: leftGable, rightGableGeo: rightGable };
  }, [config, gables]);

  useEffect(() => {
    return () => {
      roofGeo.dispose();
      leftGableGeo?.dispose();
      rightGableGeo?.dispose();
    };
  }, [roofGeo, leftGableGeo, rightGableGeo]);

  const flare = config.hornFlare ?? 0.65;
  const leftScale = config.leftHornScale ?? 1;
  const rightScale = config.rightHornScale ?? 1;

  const leftTipX = -(config.halfSpan + flare * leftScale);
  const leftTipY = THREE.MathUtils.lerp(
    config.centerDip,
    config.hornHeight,
    leftScale,
  );
  const rightTipX = config.halfSpan + flare * rightScale;
  const rightTipY = THREE.MathUtils.lerp(
    config.centerDip,
    config.hornHeight,
    rightScale,
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh
        geometry={roofGeo}
        material={roofMaterial}
        castShadow
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <HighlightEdges active={highlighted} threshold={24} lineWidth={2.1} />
      </mesh>

      {leftGableGeo && (
        <mesh
          geometry={leftGableGeo}
          material={gableMaterial}
          raycast={NOOP_RAYCAST}
        />
      )}

      {rightGableGeo && (
        <mesh
          geometry={rightGableGeo}
          material={gableMaterial}
          raycast={NOOP_RAYCAST}
        />
      )}

      {(finials === 'both' || finials === 'left') && (
        <mesh
          position={[leftTipX, leftTipY + 0.34, 0]}
          rotation={[0, 0, 0.22]}
          material={goldMaterial}
          raycast={NOOP_RAYCAST}
        >
          <coneGeometry args={[0.1, 0.78, 6]} />
        </mesh>
      )}

      {(finials === 'both' || finials === 'right') && (
        <mesh
          position={[rightTipX, rightTipY + 0.34, 0]}
          rotation={[0, 0, -0.22]}
          material={goldMaterial}
          raycast={NOOP_RAYCAST}
        >
          <coneGeometry args={[0.1, 0.78, 6]} />
        </mesh>
      )}
    </group>
  );
}

function isIstanoSpot(mesh: MeshNodeName | null): mesh is SpotId {
  return (
    mesh === 'SPOT_LANTAI_1' ||
    mesh === 'SPOT_LANTAI_2' ||
    mesh === 'SPOT_LANTAI_3'
  );
}

function isRangkiangSpot(mesh: MeshNodeName | null): mesh is SpotId {
  return (
    mesh === 'SPOT_RANGKIANG_SITINJAU' ||
    mesh === 'SPOT_RANGKIANG_SIBAYAU' ||
    mesh === 'SPOT_RANGKIANG_SITANGGUANG' ||
    mesh === 'SPOT_TABUAH'
  );
}

interface AerialBeaconProps {
  position: [number, number, number];
  highlighted: boolean;
  onOver: (e: ThreeEvent<PointerEvent>) => void;
  onOut: (e: ThreeEvent<PointerEvent>) => void;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}

function AerialBeacon({
  position,
  highlighted,
  onOver,
  onOut,
  onClick,
}: AerialBeaconProps) {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((state) => {
    if (!groupRef.current) {
      return;
    }
    const t = state.clock.elapsedTime;
    groupRef.current.position.y = position[1] + Math.sin(t * 1.9 + position[2]) * 0.16;
    groupRef.current.rotation.y = t * 0.55;
  });

  const color = highlighted ? GOLD_EDGE_HDR : '#D4AF37';

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={onOver}
      onPointerOut={onOut}
      onClick={onClick}
    >
      <mesh>
        <octahedronGeometry args={[highlighted ? 0.56 : 0.44, 0]} />
        <meshBasicMaterial
          color={color}
          toneMapped={false}
          wireframe={!highlighted}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.7, 0.82, 24]} />
        <meshBasicMaterial
          color={color}
          toneMapped={false}
          side={THREE.DoubleSide}
          transparent
          opacity={highlighted ? 0.95 : 0.6}
        />
      </mesh>
    </group>
  );
}

/**
 * Arsitektur blockout prosedural Istano Basa Pagaruyung (3 lantai, 11 atap gonjong)
 * dan Laman Rangkiang (3 lumbung adat + Tabuah Larangan), lengkap dengan collider
 * raycasting dan golden <Edges> highlight.
 */
export function PagaruyungBlockout({ visible = true }: PagaruyungBlockoutProps) {
  const mode = useTourStore((state) => state.mode);
  const hoveredMesh = useTourStore((state) => state.hoveredMesh);
  const isTransitioning = useTourStore((state) => state.isTransitioning);
  const setHoveredMesh = useTourStore((state) => state.setHoveredMesh);
  const selectZone = useTourStore((state) => state.selectZone);
  const selectSpot = useTourStore((state) => state.selectSpot);

  const materials = useMemo(() => {
    const darkWood = new THREE.MeshStandardMaterial({
      color: '#1E1512',
      roughness: 0.78,
      metalness: 0.08,
    });
    const carvedWall = new THREE.MeshStandardMaterial({
      color: '#2A1C16',
      roughness: 0.72,
      metalness: 0.08,
    });
    const deckTimber = new THREE.MeshStandardMaterial({
      color: '#221712',
      roughness: 0.82,
      metalness: 0.05,
    });
    const roofIjuk = new THREE.MeshStandardMaterial({
      color: '#191D26',
      roughness: 0.85,
      metalness: 0.06,
    });
    const singokGable = new THREE.MeshStandardMaterial({
      color: '#341A15',
      roughness: 0.65,
      metalness: 0.16,
    });
    const marawaRed = new THREE.MeshStandardMaterial({
      color: '#82141B',
      roughness: 0.6,
      metalness: 0.1,
    });
    const goldLeaf = new THREE.MeshStandardMaterial({
      color: '#D4AF37',
      roughness: 0.3,
      metalness: 0.82,
    });
    const ebonyTrim = new THREE.MeshStandardMaterial({
      color: '#0D0B0A',
      roughness: 0.86,
      metalness: 0.05,
    });
    const stoneDark = new THREE.MeshStandardMaterial({
      color: '#222934',
      roughness: 0.86,
      metalness: 0.06,
    });
    const stonePath = new THREE.MeshStandardMaterial({
      color: '#313B4B',
      roughness: 0.8,
      metalness: 0.08,
    });
    const drumSkin = new THREE.MeshStandardMaterial({
      color: '#CBB695',
      roughness: 0.75,
      metalness: 0.04,
    });
    const warmWindow = new THREE.MeshStandardMaterial({
      color: '#FFAE5C',
      emissive: WINDOW_HDR,
      emissiveIntensity: 1,
      roughness: 0.35,
      toneMapped: false,
    });
    const lanternCore = new THREE.MeshBasicMaterial({
      color: LANTERN_HDR,
      toneMapped: false,
    });
    const hitProxy = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });

    return {
      darkWood,
      carvedWall,
      deckTimber,
      roofIjuk,
      singokGable,
      marawaRed,
      goldLeaf,
      ebonyTrim,
      stoneDark,
      stonePath,
      drumSkin,
      warmWindow,
      lanternCore,
      hitProxy,
    };
  }, []);

  const flaredGeometries = useMemo(() => {
    return {
      lantai1Hall: createFlaredBoxGeometry(27.2, 7.6, 28.0, 8.2, 3.85),
      lantai2Hall: createFlaredBoxGeometry(16.6, 6.8, 17.4, 7.4, 3.75),
      anjuangWing: createFlaredBoxGeometry(5.2, 6.8, 5.8, 7.4, 3.5),
      lantai3Mahligai: createFlaredBoxGeometry(8.8, 5.4, 9.4, 6.0, 3.15),
      sitinjauHull: createFlaredBoxGeometry(2.1, 2.3, 2.9, 3.1, 2.05),
      sibayauHull: createFlaredBoxGeometry(2.4, 3.1, 3.3, 3.9, 2.15),
      sitangguangHull: createFlaredBoxGeometry(2.1, 2.3, 2.9, 3.1, 2.05),
    };
  }, []);

  const roofConfigs = useMemo<Record<string, GonjongConfig>>(
    () => ({
      mahligai: {
        halfSpan: 4.3,
        halfDepth: 4.2,
        centerDip: 2.0,
        hornHeight: 5.2,
        hornFlare: 0.72,
      },
      innerWingL: {
        halfSpan: 2.4,
        halfDepth: 4.6,
        centerDip: 1.65,
        hornHeight: 4.5,
        hornFlare: 0.55,
        leftHornScale: 1,
        rightHornScale: 0.22,
      },
      innerWingR: {
        halfSpan: 2.4,
        halfDepth: 4.6,
        centerDip: 1.65,
        hornHeight: 4.5,
        hornFlare: 0.55,
        leftHornScale: 0.22,
        rightHornScale: 1,
      },
      midWingL: {
        halfSpan: 2.4,
        halfDepth: 4.7,
        centerDip: 1.55,
        hornHeight: 4.0,
        hornFlare: 0.55,
        leftHornScale: 1,
        rightHornScale: 0.18,
      },
      midWingR: {
        halfSpan: 2.4,
        halfDepth: 4.7,
        centerDip: 1.55,
        hornHeight: 4.0,
        hornFlare: 0.55,
        leftHornScale: 0.18,
        rightHornScale: 1,
      },
      outerWingL: {
        halfSpan: 2.6,
        halfDepth: 4.8,
        centerDip: 1.4,
        hornHeight: 3.4,
        hornFlare: 0.55,
        leftHornScale: 1,
        rightHornScale: 0.15,
      },
      outerWingR: {
        halfSpan: 2.6,
        halfDepth: 4.8,
        centerDip: 1.4,
        hornHeight: 3.4,
        hornFlare: 0.55,
        leftHornScale: 0.15,
        rightHornScale: 1,
      },
      porticoFront: {
        halfSpan: 2.1,
        halfDepth: 3.2,
        centerDip: 1.05,
        hornHeight: 2.35,
        hornFlare: 0.45,
        leftHornScale: 0.15,
        rightHornScale: 1,
      },
      anjuangFront: {
        halfSpan: 2.0,
        halfDepth: 2.8,
        centerDip: 1.1,
        hornHeight: 2.6,
        hornFlare: 0.42,
        leftHornScale: 0.15,
        rightHornScale: 1,
      },
      rangkiangSmall: {
        halfSpan: 1.85,
        halfDepth: 2.0,
        centerDip: 1.05,
        hornHeight: 2.45,
        hornFlare: 0.42,
      },
      rangkiangLarge: {
        halfSpan: 2.15,
        halfDepth: 2.25,
        centerDip: 1.15,
        hornHeight: 2.65,
        hornFlare: 0.46,
      },
      tabuahRoof: {
        halfSpan: 2.2,
        halfDepth: 2.15,
        centerDip: 1.0,
        hornHeight: 2.4,
        hornFlare: 0.42,
      },
    }),
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((m) => m.dispose());
      Object.values(flaredGeometries).forEach((g) => g.dispose());
    };
  }, [materials, flaredGeometries]);

  // Sinkronisasi kursor pointer secara aman saat hover/unhover/mode berubah/unmount.
  useEffect(() => {
    const canHoverZone =
      mode === 'AERIAL' &&
      (hoveredMesh === 'HIT_ZONE_ISTANO' ||
        hoveredMesh === 'HIT_ZONE_RANGKIANG');
    const canHoverSpot =
      (mode === 'ZONE_ISTANO' && isIstanoSpot(hoveredMesh)) ||
      (mode === 'ZONE_RANGKIANG' && isRangkiangSpot(hoveredMesh));

    document.body.style.cursor =
      !isTransitioning && (canHoverZone || canHoverSpot) ? 'pointer' : 'auto';

    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [mode, hoveredMesh, isTransitioning]);

  const aerialOrbitGuides = useMemo(() => {
    const istanoRing: [number, number, number][] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      istanoRing.push([Math.cos(a) * 18.2, 0.16, Math.sin(a) * 10.2]);
    }
    const rangkiangRing: [number, number, number][] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      rangkiangRing.push([Math.cos(a) * 18.2, 0.16, 23.8 + Math.sin(a) * 8.4]);
    }
    const bridgeLeft: [number, number, number][] = [
      [-2.1, 0.16, 9.6],
      [-2.1, 0.16, 15.2],
    ];
    const bridgeRight: [number, number, number][] = [
      [2.1, 0.16, 9.6],
      [2.1, 0.16, 15.2],
    ];
    return { istanoRing, rangkiangRing, bridgeLeft, bridgeRight };
  }, []);

  const stiltX = useMemo(
    () => [-12.6, -9.45, -6.3, -3.15, 0, 3.15, 6.3, 9.45, 12.6],
    [],
  );
  const stiltZ = useMemo(() => [-3.6, -1.2, 1.2, 3.6], []);

  if (!visible) {
    return null;
  }

  const isAerialMode = mode === 'AERIAL';
  const isIstanoMode = mode === 'ZONE_ISTANO';
  const isRangkiangMode = mode === 'ZONE_RANGKIANG';

  const zoneIstanoHighlighted =
    isAerialMode && hoveredMesh === 'HIT_ZONE_ISTANO';
  const zoneRangkiangHighlighted =
    isAerialMode && hoveredMesh === 'HIT_ZONE_RANGKIANG';

  const makeZoneHandlers = (zoneId: ZoneId, meshName: MeshNodeName) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!isAerialMode || isTransitioning) return;
      e.stopPropagation();
      setHoveredMesh(meshName);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      if (!isAerialMode) return;
      e.stopPropagation();
      if (useTourStore.getState().hoveredMesh === meshName) {
        setHoveredMesh(null);
      }
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!isAerialMode || isTransitioning || e.delta > 6) return;
      e.stopPropagation();
      selectZone(zoneId);
    },
  });

  const makeSpotHandlers = (spotId: SpotId, allowed: boolean) => ({
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (!allowed || isTransitioning) return;
      e.stopPropagation();
      setHoveredMesh(spotId);
    },
    onPointerOut: (e: ThreeEvent<PointerEvent>) => {
      if (!allowed) return;
      e.stopPropagation();
      if (useTourStore.getState().hoveredMesh === spotId) {
        setHoveredMesh(null);
      }
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (!allowed || isTransitioning || e.delta > 6) return;
      e.stopPropagation();
      selectSpot(spotId);
    },
  });

  const l1Highlighted =
    zoneIstanoHighlighted || (!isAerialMode && hoveredMesh === 'SPOT_LANTAI_1');
  const l2Highlighted =
    zoneIstanoHighlighted || (!isAerialMode && hoveredMesh === 'SPOT_LANTAI_2');
  const l3Highlighted =
    zoneIstanoHighlighted || (!isAerialMode && hoveredMesh === 'SPOT_LANTAI_3');

  const sitinjauHighlighted =
    zoneRangkiangHighlighted ||
    (!isAerialMode && hoveredMesh === 'SPOT_RANGKIANG_SITINJAU');
  const sibayauHighlighted =
    zoneRangkiangHighlighted ||
    (!isAerialMode && hoveredMesh === 'SPOT_RANGKIANG_SIBAYAU');
  const sitangguangHighlighted =
    zoneRangkiangHighlighted ||
    (!isAerialMode && hoveredMesh === 'SPOT_RANGKIANG_SITANGGUANG');
  const tabuahHighlighted =
    zoneRangkiangHighlighted || (!isAerialMode && hoveredMesh === 'SPOT_TABUAH');

  const istanoZoneHandlers = makeZoneHandlers('ISTANO_UTAMA', 'HIT_ZONE_ISTANO');
  const rangkiangZoneHandlers = makeZoneHandlers(
    'LAMAN_RANGKIANG',
    'HIT_ZONE_RANGKIANG',
  );

  const l1Handlers = makeSpotHandlers('SPOT_LANTAI_1', isIstanoMode);
  const l2Handlers = makeSpotHandlers('SPOT_LANTAI_2', isIstanoMode);
  const l3Handlers = makeSpotHandlers('SPOT_LANTAI_3', isIstanoMode);

  const sitinjauHandlers = makeSpotHandlers(
    'SPOT_RANGKIANG_SITINJAU',
    isRangkiangMode,
  );
  const sibayauHandlers = makeSpotHandlers(
    'SPOT_RANGKIANG_SIBAYAU',
    isRangkiangMode,
  );
  const sitangguangHandlers = makeSpotHandlers(
    'SPOT_RANGKIANG_SITANGGUANG',
    isRangkiangMode,
  );
  const tabuahHandlers = makeSpotHandlers('SPOT_TABUAH', isRangkiangMode);

  const renderFacadeWindows = (
    xs: number[],
    y: number,
    z: number,
    w = 1.15,
    h = 1.65,
  ): ReactNode =>
    xs.map((x) => (
      <group key={`win-${x}-${y}-${z}`} position={[x, y, z]}>
        <mesh material={materials.warmWindow} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[w, h, 0.08]} />
        </mesh>
        <mesh position={[0, 0, 0.04]} material={materials.ebonyTrim} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[0.08, h, 0.04]} />
        </mesh>
        <mesh position={[0, 0, 0.04]} material={materials.ebonyTrim} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[w, 0.08, 0.04]} />
        </mesh>
      </group>
    ));

  const renderBalustrade = (
    width: number,
    y: number,
    z: number,
    postCount = 9,
  ): ReactNode => {
    const posts: number[] = [];
    for (let i = 0; i < postCount; i++) {
      posts.push(-width / 2 + (i / (postCount - 1)) * width);
    }
    return (
      <group position={[0, y, z]}>
        <mesh position={[0, 0.78, 0]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[width + 0.14, 0.09, 0.12]} />
        </mesh>
        <mesh position={[0, 0.08, 0]} material={materials.darkWood} raycast={NOOP_RAYCAST}>
          <boxGeometry args={[width + 0.1, 0.14, 0.12]} />
        </mesh>
        {posts.map((px) => (
          <mesh
            key={`bal-${px}`}
            position={[px, 0.43, 0]}
            material={materials.goldLeaf}
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[0.08, 0.64, 0.08]} />
          </mesh>
        ))}
      </group>
    );
  };

  return (
    <group name="PAGARUYUNG_BLOCKOUT">
      {/* Hamparan tanah lembah gelap */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.02, 10]}
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <circleGeometry args={[235, 64]} />
        <meshStandardMaterial color="#090D14" roughness={0.96} metalness={0.02} />
      </mesh>

      {/* Garis orbit tipis & penanda zona khusus mode AERIAL */}
      {isAerialMode && (
        <group name="AERIAL_GUIDES">
          <Line
            points={aerialOrbitGuides.istanoRing}
            color="#D4AF37"
            lineWidth={1.15}
            transparent
            opacity={zoneIstanoHighlighted ? 0.75 : 0.28}
            dashed
            dashSize={0.75}
            gapSize={0.45}
            raycast={NOOP_RAYCAST}
          />
          <Line
            points={aerialOrbitGuides.rangkiangRing}
            color="#D4AF37"
            lineWidth={1.15}
            transparent
            opacity={zoneRangkiangHighlighted ? 0.75 : 0.28}
            dashed
            dashSize={0.75}
            gapSize={0.45}
            raycast={NOOP_RAYCAST}
          />
          <Line
            points={aerialOrbitGuides.bridgeLeft}
            color="#D4AF37"
            lineWidth={1}
            transparent
            opacity={0.25}
            raycast={NOOP_RAYCAST}
          />
          <Line
            points={aerialOrbitGuides.bridgeRight}
            color="#D4AF37"
            lineWidth={1}
            transparent
            opacity={0.25}
            raycast={NOOP_RAYCAST}
          />

          <AerialBeacon
            position={ZONES.ISTANO_UTAMA.markerPosition}
            highlighted={zoneIstanoHighlighted}
            onOver={istanoZoneHandlers.onPointerOver}
            onOut={istanoZoneHandlers.onPointerOut}
            onClick={istanoZoneHandlers.onClick}
          />
          <AerialBeacon
            position={ZONES.LAMAN_RANGKIANG.markerPosition}
            highlighted={zoneRangkiangHighlighted}
            onOver={rangkiangZoneHandlers.onPointerOver}
            onOut={rangkiangZoneHandlers.onPointerOut}
            onClick={rangkiangZoneHandlers.onClick}
          />
        </group>
      )}

      {/* ================================================================ */}
      {/* ZONA 1: ISTANO BASA PAGARUYUNG UTAMA (HIT_ZONE_ISTANO)           */}
      {/* ================================================================ */}
      <group name="HIT_ZONE_ISTANO">
        {/* Hit volume utama zona Istano untuk mode AERIAL */}
        <mesh
          position={[0, 8.8, 0.5]}
          material={materials.hitProxy}
          raycast={isAerialMode ? MESH_RAYCAST : NOOP_RAYCAST}
          {...istanoZoneHandlers}
        >
          <boxGeometry args={[32.5, 18.2, 13.8]} />
        </mesh>

        {/* Pendar cincin perimeter lantai saat zona Istano di-hover di AERIAL */}
        {zoneIstanoHighlighted && (
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.14, 0.2]}
            raycast={NOOP_RAYCAST}
          >
            <ringGeometry args={[16.2, 16.55, 64]} />
            <meshBasicMaterial
              color={GOLD_EDGE_HDR}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Fondasi batu berundak & kolong tiang Istano */}
        <mesh
          position={[0, 0.15, 0]}
          material={materials.stoneDark}
          receiveShadow
          raycast={NOOP_RAYCAST}
        >
          <boxGeometry args={[29.8, 0.3, 10.8]} />
        </mesh>
        <mesh
          position={[0, 0.32, 0]}
          material={materials.stonePath}
          receiveShadow
          raycast={NOOP_RAYCAST}
        >
          <boxGeometry args={[28.4, 0.08, 9.6]} />
        </mesh>

        {stiltX.map((x) =>
          stiltZ.map((z) => (
            <mesh
              key={`stilt-${x}-${z}`}
              position={[x, 1.12, z]}
              material={materials.darkWood}
              castShadow
              receiveShadow
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.2, 0.23, 1.65, 10]} />
            </mesh>
          )),
        )}

        {/* -------------------- SPOT LANTAI 1: RUANG SINGGASANA -------------------- */}
        <group name="SPOT_LANTAI_1">
          <mesh
            position={[0, 2.9, 1.4]}
            material={materials.hitProxy}
            raycast={isIstanoMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...l1Handlers}
          >
            <boxGeometry args={[29.0, 5.6, 13.6]} />
          </mesh>

          {/* Dek lantai 1 */}
          <mesh
            position={[0, 1.94, 0]}
            material={materials.deckTimber}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[27.8, 0.16, 8.6]} />
            <HighlightEdges active={l1Highlighted} />
          </mesh>

          {/* Dinding utama lantai 1 melebar ke atas */}
          <mesh
            position={[0, 2.0, -0.2]}
            geometry={flaredGeometries.lantai1Hall}
            material={materials.carvedWall}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <HighlightEdges active={l1Highlighted} />
          </mesh>

          {/* Ornamen Marawa horizontal lantai 1 */}
          <mesh position={[0, 2.45, 3.85]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[27.5, 0.26, 0.14]} />
          </mesh>
          <mesh position={[0, 5.45, 4.02]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[28.1, 0.18, 0.16]} />
          </mesh>
          <mesh position={[0, 5.65, 4.06]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[28.2, 0.2, 0.16]} />
          </mesh>

          {/* Jendela berukir menyala hangat lantai 1 */}
          {renderFacadeWindows([-11.2, -7.8, 7.8, 11.2], 3.7, 3.92)}
          {renderFacadeWindows([-2.4, 2.4], 3.75, 3.92, 1.25, 1.85)}

          {/* Serambi / balkon terbuka Lantai 1 menghadap +Z */}
          <mesh
            position={[0, 1.94, 5.05]}
            material={materials.deckTimber}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[9.4, 0.16, 2.45]} />
            <HighlightEdges active={l1Highlighted} />
          </mesh>

          {/* Tiang tepi beranda Lantai 1 (x = +-4.4, area tengah terbuka penuh untuk POV) */}
          {[-4.4, 4.4].map((px) => (
            <mesh
              key={`p1-col-${px}`}
              position={[px, 3.75, 6.0]}
              material={materials.darkWood}
              castShadow
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.16, 0.18, 3.65, 10]} />
            </mesh>
          ))}

          {/* Pagar langkan beranda Lantai 1 di z = 6.15 (tinggi 0.82m, di bawah sudut pandang y=3.55) */}
          <group position={[-3.05, 1.98, 6.15]}>
            {renderBalustrade(2.7, 0, 0, 5)}
          </group>
          <group position={[3.05, 1.98, 6.15]}>
            {renderBalustrade(2.7, 0, 0, 5)}
          </group>

          {/* Tangga masuk depan di tengah +Z */}
          <group position={[0, 0, 0]}>
            {Array.from({ length: 9 }).map((_, idx) => {
              const stepY = 0.18 + idx * 0.2;
              const stepZ = 8.9 - idx * 0.32;
              return (
                <mesh
                  key={`stair-${idx}`}
                  position={[0, stepY, stepZ]}
                  material={idx % 2 === 0 ? materials.stonePath : materials.deckTimber}
                  castShadow
                  receiveShadow
                  raycast={NOOP_RAYCAST}
                >
                  <boxGeometry args={[3.2, 0.2, 0.38]} />
                  {idx === 0 && <HighlightEdges active={l1Highlighted} />}
                </mesh>
              );
            })}
            {/* Pipi tangga kiri dan kanan */}
            {[-1.72, 1.72].map((sx) => (
              <mesh
                key={`stair-rail-${sx}`}
                position={[sx, 1.25, 7.62]}
                rotation={[0.56, 0, 0]}
                material={materials.marawaRed}
                castShadow
                raycast={NOOP_RAYCAST}
              >
                <boxGeometry args={[0.2, 0.45, 3.45]} />
                <HighlightEdges active={l1Highlighted} />
              </mesh>
            ))}
            {/* Lentera penyambut di kaki tangga */}
            {[-2.15, 2.15].map((lx) => (
              <group key={`stair-lamp-${lx}`} position={[lx, 0, 9.2]}>
                <mesh position={[0, 0.65, 0]} material={materials.stoneDark} raycast={NOOP_RAYCAST}>
                  <boxGeometry args={[0.38, 1.3, 0.38]} />
                </mesh>
                <mesh position={[0, 1.44, 0]} material={materials.lanternCore} raycast={NOOP_RAYCAST}>
                  <boxGeometry args={[0.22, 0.28, 0.22]} />
                </mesh>
                <mesh position={[0, 1.66, 0]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
                  <coneGeometry args={[0.26, 0.2, 4]} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Gonjong #9: Atap serambi tangga depan (eave y=5.55, puncak z=7.35, y=7.90) */}
          <GonjongRoof
            position={[0, 5.55, 4.8]}
            rotationY={-Math.PI / 2}
            config={roofConfigs.porticoFront}
            finials="right"
            gables="right"
            highlighted={l1Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>

        {/* -------------------- SPOT LANTAI 2: ANJUANG PERANGINAN -------------------- */}
        <group name="SPOT_LANTAI_2">
          <mesh
            position={[0, 7.75, 0.6]}
            material={materials.hitProxy}
            raycast={isIstanoMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...l2Handlers}
          >
            <boxGeometry args={[32.0, 3.8, 11.4]} />
          </mesh>

          {/* Aula tengah lantai 2 mundur ke z=-0.4 agar serambi depan tetap lapang */}
          <mesh
            position={[0, 5.82, -0.4]}
            geometry={flaredGeometries.lantai2Hall}
            material={materials.carvedWall}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <HighlightEdges active={l2Highlighted} />
          </mesh>
          {renderFacadeWindows([-5.6, -2.0, 2.0, 5.6], 7.45, 3.25)}

          {/* Sayap Anjuang Barat & Timur (dinding mundur ke z=-0.4, balkon depan terbuka z=3.3..5.9) */}
          {[-11.1, 11.1].map((ax) => (
            <group key={`anjuang-${ax}`}>
              <mesh
                position={[ax, 5.82, -0.4]}
                geometry={flaredGeometries.anjuangWing}
                material={materials.carvedWall}
                castShadow
                receiveShadow
                raycast={NOOP_RAYCAST}
              >
                <HighlightEdges active={l2Highlighted} />
              </mesh>
              {/* Dek balkon Anjuang menghadap +Z */}
              <mesh
                position={[ax, 5.84, 4.65]}
                material={materials.deckTimber}
                castShadow
                receiveShadow
                raycast={NOOP_RAYCAST}
              >
                <boxGeometry args={[5.4, 0.16, 2.6]} />
                <HighlightEdges active={l2Highlighted} />
              </mesh>
              {/* Kolom tepi balkon (sisi tengah dibiarkan terbuka penuh untuk POV) */}
              {[-2.45, 2.45].map((dx) => (
                <mesh
                  key={`anj-col-${ax}-${dx}`}
                  position={[ax + dx, 7.55, 5.75]}
                  material={materials.darkWood}
                  castShadow
                  raycast={NOOP_RAYCAST}
                >
                  <cylinderGeometry args={[0.14, 0.16, 3.35, 10]} />
                </mesh>
              ))}
              {/* Langkan kayu berukir di sisi depan balkon */}
              <group position={[ax, 5.88, 5.82]}>
                {renderBalustrade(4.8, 0, 0, 7)}
              </group>
              {/* Jendela hangat di dinding belakang balkon */}
              {renderFacadeWindows([ax - 1.15, ax + 1.15], 7.35, 3.2)}
            </group>
          ))}

          {/* Jalur lis Marawa lantai 2 */}
          <mesh position={[0, 6.08, 3.35]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[28.4, 0.22, 0.14]} />
          </mesh>
          <mesh position={[0, 9.2, 3.55]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[28.8, 0.18, 0.16]} />
          </mesh>

          {/* Gonjong #1 & #2: Sayap luar Barat & Timur */}
          <GonjongRoof
            position={[-12.6, 8.4, -0.3]}
            config={roofConfigs.outerWingL}
            finials="left"
            gables="left"
            highlighted={l2Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
          <GonjongRoof
            position={[12.6, 8.4, -0.3]}
            config={roofConfigs.outerWingR}
            finials="right"
            gables="right"
            highlighted={l2Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />

          {/* Gonjong #3 & #4: Sayap tengah Barat & Timur */}
          <GonjongRoof
            position={[-9.4, 9.5, -0.3]}
            config={roofConfigs.midWingL}
            finials="left"
            gables="left"
            highlighted={l2Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
          <GonjongRoof
            position={[9.4, 9.5, -0.3]}
            config={roofConfigs.midWingR}
            finials="right"
            gables="right"
            highlighted={l2Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />

          {/* Gonjong #10 & #11: Pelana depan Anjuang Barat & Timur */}
          <GonjongRoof
            position={[-11.1, 9.15, 3.6]}
            rotationY={-Math.PI / 2}
            config={roofConfigs.anjuangFront}
            finials="right"
            gables="right"
            highlighted={l2Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
          <GonjongRoof
            position={[11.1, 9.15, 3.6]}
            rotationY={-Math.PI / 2}
            config={roofConfigs.anjuangFront}
            finials="right"
            gables="right"
            highlighted={l2Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>

        {/* -------------------- SPOT LANTAI 3: MAHLIGAI PUNCAK -------------------- */}
        <group name="SPOT_LANTAI_3">
          <mesh
            position={[0, 14.0, -0.2]}
            material={materials.hitProxy}
            raycast={isIstanoMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...l3Handlers}
          >
            <boxGeometry args={[18.8, 8.8, 10.2]} />
          </mesh>

          {/* Ruang Mahligai Puncak (dinding mundur ke z=-0.5, balkon terbuka di z=2.5..4.9) */}
          <mesh
            position={[0, 9.58, -0.5]}
            geometry={flaredGeometries.lantai3Mahligai}
            material={materials.carvedWall}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <HighlightEdges active={l3Highlighted} />
          </mesh>

          <mesh position={[0, 9.85, 2.45]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[9.0, 0.2, 0.14]} />
          </mesh>
          <mesh position={[0, 12.45, 2.58]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[9.4, 0.18, 0.16]} />
          </mesh>
          {renderFacadeWindows([-2.4, 0, 2.4], 11.1, 2.45, 1.05, 1.45)}

          {/* Balkon terbuka Lantai 3 menghadap +Z */}
          <mesh
            position={[0, 9.62, 3.7]}
            material={materials.deckTimber}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <boxGeometry args={[9.2, 0.16, 2.45]} />
            <HighlightEdges active={l3Highlighted} />
          </mesh>
          {[-4.4, 4.4].map((mx) => (
            <mesh
              key={`mah-col-${mx}`}
              position={[mx, 11.1, 4.75]}
              material={materials.darkWood}
              castShadow
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.14, 0.16, 2.95, 10]} />
            </mesh>
          ))}
          <group position={[0, 9.66, 4.82]}>
            {renderBalustrade(8.8, 0, 0, 11)}
          </group>

          {/* Gonjong #5 & #6: Bahu dalam Barat & Timur */}
          <GonjongRoof
            position={[-6.2, 10.6, -0.3]}
            config={roofConfigs.innerWingL}
            finials="left"
            gables="left"
            highlighted={l3Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
          <GonjongRoof
            position={[6.2, 10.6, -0.3]}
            config={roofConfigs.innerWingR}
            finials="right"
            gables="right"
            highlighted={l3Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />

          {/* Gonjong #7 & #8: Puncak Mahligai Utama */}
          <GonjongRoof
            position={[0, 12.6, -0.35]}
            config={roofConfigs.mahligai}
            finials="both"
            gables="both"
            highlighted={l3Highlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>
      </group>

      {/* ================================================================ */}
      {/* ZONA 2: LAMAN & RANGKIANG (HIT_ZONE_RANGKIANG)                   */}
      {/* ================================================================ */}
      <group name="HIT_ZONE_RANGKIANG">
        {/* Hit volume halaman Rangkiang untuk mode AERIAL */}
        <mesh
          position={[0, 3.6, 23.8]}
          material={materials.hitProxy}
          raycast={isAerialMode ? MESH_RAYCAST : NOOP_RAYCAST}
          {...rangkiangZoneHandlers}
        >
          <boxGeometry args={[32.5, 7.4, 15.0]} />
        </mesh>

        {/* Pendar perimeter halaman batu saat di-hover pada mode AERIAL */}
        {zoneRangkiangHighlighted && (
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.13, 23.8]}
            raycast={NOOP_RAYCAST}
          >
            <ringGeometry args={[16.8, 17.15, 64]} />
            <meshBasicMaterial
              color={GOLD_EDGE_HDR}
              toneMapped={false}
              side={THREE.DoubleSide}
            />
          </mesh>
        )}

        {/* Pelataran batu andesit gelap */}
        <mesh
          position={[0, 0.04, 23.2]}
          material={materials.stoneDark}
          receiveShadow
          raycast={NOOP_RAYCAST}
        >
          <boxGeometry args={[40, 0.08, 28.5]} />
        </mesh>

        {/* Jalur setapak batu tengah menuju tangga Istano */}
        <mesh
          position={[0, 0.09, 23.0]}
          material={materials.stonePath}
          receiveShadow
          raycast={NOOP_RAYCAST}
        >
          <boxGeometry args={[4.4, 0.06, 28.5]} />
        </mesh>

        {/* Lentera taman sepanjang jalur tengah */}
        {[12.2, 17.8, 23.4, 29.2].map((lz) =>
          [-2.65, 2.65].map((lx) => (
            <group key={`garden-lamp-${lx}-${lz}`} position={[lx, 0.08, lz]}>
              <mesh position={[0, 0.42, 0]} material={materials.stoneDark} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.28, 0.84, 0.28]} />
              </mesh>
              <mesh position={[0, 0.96, 0]} material={materials.lanternCore} raycast={NOOP_RAYCAST}>
                <boxGeometry args={[0.18, 0.22, 0.18]} />
              </mesh>
              <mesh position={[0, 1.13, 0]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
                <coneGeometry args={[0.2, 0.16, 4]} />
              </mesh>
            </group>
          )),
        )}

        {/* 1. RANGKIANG SITINJAU LAUIK (4 tiang, Barat) */}
        <group name="SPOT_RANGKIANG_SITINJAU" position={[-12.6, 0.08, 20.2]}>
          <mesh
            position={[0, 3.3, 0]}
            material={materials.hitProxy}
            raycast={isRangkiangMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...sitinjauHandlers}
          >
            <boxGeometry args={[4.6, 6.8, 4.6]} />
          </mesh>

          <mesh position={[0, 0.1, 0]} material={materials.stonePath} receiveShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[3.2, 0.2, 3.4]} />
            <HighlightEdges active={sitinjauHighlighted} />
          </mesh>

          {[
            [-0.85, -0.95],
            [0.85, -0.95],
            [-0.85, 0.95],
            [0.85, 0.95],
          ].map(([sx, sz], idx) => (
            <mesh
              key={`stj-leg-${idx}`}
              position={[sx, 1.1, sz]}
              material={materials.darkWood}
              castShadow
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.14, 0.17, 1.9, 10]} />
              <HighlightEdges active={sitinjauHighlighted} />
            </mesh>
          ))}

          <mesh
            position={[0, 2.0, 0]}
            geometry={flaredGeometries.sitinjauHull}
            material={materials.carvedWall}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <HighlightEdges active={sitinjauHighlighted} />
          </mesh>
          <mesh position={[0, 3.72, 1.48]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.8, 0.18, 0.1]} />
          </mesh>
          <mesh position={[0, 1.92, 0]} material={materials.lanternCore} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.12, 10, 10]} />
          </mesh>

          <GonjongRoof
            position={[0, 4.02, 0]}
            config={roofConfigs.rangkiangSmall}
            highlighted={sitinjauHighlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>

        {/* 2. RANGKIANG SIBAYAU-BAYAU (6 tiang, Barat-Tengah) */}
        <group name="SPOT_RANGKIANG_SIBAYAU" position={[-5.6, 0.08, 26.2]}>
          <mesh
            position={[0, 3.5, 0]}
            material={materials.hitProxy}
            raycast={isRangkiangMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...sibayauHandlers}
          >
            <boxGeometry args={[5.2, 7.2, 5.2]} />
          </mesh>

          <mesh position={[0, 0.1, 0]} material={materials.stonePath} receiveShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[3.6, 0.2, 4.2]} />
            <HighlightEdges active={sibayauHighlighted} />
          </mesh>

          {[-0.95, 0.95].map((sx) =>
            [-1.3, 0, 1.3].map((sz) => (
              <mesh
                key={`sby-leg-${sx}-${sz}`}
                position={[sx, 1.1, sz]}
                material={materials.darkWood}
                castShadow
                raycast={NOOP_RAYCAST}
              >
                <cylinderGeometry args={[0.14, 0.17, 1.9, 10]} />
                <HighlightEdges active={sibayauHighlighted} />
              </mesh>
            )),
          )}

          <mesh
            position={[0, 2.0, 0]}
            geometry={flaredGeometries.sibayauHull}
            material={materials.carvedWall}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <HighlightEdges active={sibayauHighlighted} />
          </mesh>
          <mesh position={[0, 3.8, 1.88]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[3.2, 0.18, 0.1]} />
          </mesh>
          <mesh position={[0, 1.92, 0]} material={materials.lanternCore} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.12, 10, 10]} />
          </mesh>

          <GonjongRoof
            position={[0, 4.12, 0]}
            config={roofConfigs.rangkiangLarge}
            highlighted={sibayauHighlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>

        {/* 3. RANGKIANG SITANGGUANG LAPA (4 tiang, Timur-Tengah) */}
        <group name="SPOT_RANGKIANG_SITANGGUANG" position={[5.6, 0.08, 26.2]}>
          <mesh
            position={[0, 3.3, 0]}
            material={materials.hitProxy}
            raycast={isRangkiangMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...sitangguangHandlers}
          >
            <boxGeometry args={[4.6, 6.8, 4.6]} />
          </mesh>

          <mesh position={[0, 0.1, 0]} material={materials.stonePath} receiveShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[3.2, 0.2, 3.4]} />
            <HighlightEdges active={sitangguangHighlighted} />
          </mesh>

          {[
            [-0.85, -0.95],
            [0.85, -0.95],
            [-0.85, 0.95],
            [0.85, 0.95],
          ].map(([sx, sz], idx) => (
            <mesh
              key={`stg-leg-${idx}`}
              position={[sx, 1.1, sz]}
              material={materials.darkWood}
              castShadow
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.14, 0.17, 1.9, 10]} />
              <HighlightEdges active={sitangguangHighlighted} />
            </mesh>
          ))}

          <mesh
            position={[0, 2.0, 0]}
            geometry={flaredGeometries.sitangguangHull}
            material={materials.carvedWall}
            castShadow
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <HighlightEdges active={sitangguangHighlighted} />
          </mesh>
          <mesh position={[0, 3.72, 1.48]} material={materials.marawaRed} raycast={NOOP_RAYCAST}>
            <boxGeometry args={[2.8, 0.18, 0.1]} />
          </mesh>
          <mesh position={[0, 1.92, 0]} material={materials.lanternCore} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.12, 10, 10]} />
          </mesh>

          <GonjongRoof
            position={[0, 4.02, 0]}
            config={roofConfigs.rangkiangSmall}
            highlighted={sitangguangHighlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>

        {/* 4. PAVILIUN TABUAH LARANGAN (Paviliun terbuka & bedug besar tergantung) */}
        <group name="SPOT_TABUAH" position={[12.6, 0.08, 20.2]}>
          <mesh
            position={[0, 2.8, 0]}
            material={materials.hitProxy}
            raycast={isRangkiangMode ? MESH_RAYCAST : NOOP_RAYCAST}
            {...tabuahHandlers}
          >
            <boxGeometry args={[5.2, 5.8, 4.8]} />
          </mesh>

          <mesh position={[0, 0.16, 0]} material={materials.stonePath} receiveShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[4.2, 0.32, 3.8]} />
            <HighlightEdges active={tabuahHighlighted} />
          </mesh>

          {[
            [-1.55, -1.35],
            [1.55, -1.35],
            [-1.55, 1.35],
            [1.55, 1.35],
          ].map(([tx, tz], idx) => (
            <mesh
              key={`tab-col-${idx}`}
              position={[tx, 1.75, tz]}
              material={materials.darkWood}
              castShadow
              raycast={NOOP_RAYCAST}
            >
              <cylinderGeometry args={[0.14, 0.16, 2.95, 10]} />
              <HighlightEdges active={tabuahHighlighted} />
            </mesh>
          ))}

          {/* Balok gantung dan Tabuah Larangan */}
          <mesh position={[0, 3.05, 0]} material={materials.carvedWall} castShadow raycast={NOOP_RAYCAST}>
            <boxGeometry args={[3.4, 0.18, 0.22]} />
          </mesh>
          <mesh position={[-0.75, 2.45, 0]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.03, 0.03, 1.15, 6]} />
          </mesh>
          <mesh position={[0.75, 2.45, 0]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
            <cylinderGeometry args={[0.03, 0.03, 1.15, 6]} />
          </mesh>

          {/* Badan bedug besar */}
          <group position={[0, 1.75, 0]} rotation={[0, 0, Math.PI / 2]}>
            <mesh material={materials.marawaRed} castShadow raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.62, 0.54, 2.15, 20]} />
              <HighlightEdges active={tabuahHighlighted} />
            </mesh>
            <mesh position={[0, 1.09, 0]} material={materials.drumSkin} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.52, 0.52, 0.05, 20]} />
            </mesh>
            <mesh position={[0, -1.09, 0]} material={materials.drumSkin} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.6, 0.6, 0.05, 20]} />
            </mesh>
            <mesh position={[0, 0.45, 0]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.635, 0.615, 0.1, 20]} />
            </mesh>
            <mesh position={[0, -0.45, 0]} material={materials.goldLeaf} raycast={NOOP_RAYCAST}>
              <cylinderGeometry args={[0.615, 0.59, 0.1, 20]} />
            </mesh>
          </group>

          <mesh position={[0, 2.9, 0]} material={materials.lanternCore} raycast={NOOP_RAYCAST}>
            <sphereGeometry args={[0.13, 10, 10]} />
          </mesh>

          <GonjongRoof
            position={[0, 3.2, 0]}
            config={roofConfigs.tabuahRoof}
            highlighted={tabuahHighlighted}
            roofMaterial={materials.roofIjuk}
            gableMaterial={materials.singokGable}
            goldMaterial={materials.goldLeaf}
          />
        </group>
      </group>
    </group>
  );
}
