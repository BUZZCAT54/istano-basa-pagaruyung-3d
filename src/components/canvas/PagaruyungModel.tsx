import { Edges, Line, useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as THREE from 'three';
import { isSpotId, isZoneMesh, ZONE_MESH_MAP, ZONES } from '../../data/spots';
import { useTourStore } from '../../store/useTourStore';
import type { MeshNodeName, SpotId } from '../../types/tour';
import { PagaruyungBlockout } from './PagaruyungBlockout';

export interface PagaruyungModelProps {
  modelUrl?: string;
  onUnavailable?: () => void;
  onLoaded?: () => void;
  fallback?: ReactNode;
}

type ProbeStatus = 'checking' | 'available' | 'unavailable';

const GOLD_EDGE_HDR = new THREE.Color('#E2B857').multiplyScalar(1.75);
const NOOP_RAYCAST: THREE.Object3D['raycast'] = () => undefined;

const KNOWN_NODE_NAMES = new Set<MeshNodeName>([
  'HIT_ZONE_ISTANO',
  'HIT_ZONE_RANGKIANG',
  'SPOT_LANTAI_1',
  'SPOT_LANTAI_2',
  'SPOT_LANTAI_3',
  'SPOT_RANGKIANG_SITINJAU',
  'SPOT_RANGKIANG_SIBAYAU',
  'SPOT_RANGKIANG_SITANGGUANG',
  'SPOT_TABUAH',
]);

function isKnownMeshNode(name: string): name is MeshNodeName {
  return KNOWN_NODE_NAMES.has(name as MeshNodeName);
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

function findTaggedAncestor(
  object: THREE.Object3D | null,
  predicate: (name: MeshNodeName) => boolean,
): MeshNodeName | null {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    if (cursor.name && isKnownMeshNode(cursor.name) && predicate(cursor.name)) {
      return cursor.name;
    }
    cursor = cursor.parent;
  }
  return null;
}

function createEllipsePoints(
  cx: number,
  cz: number,
  rx: number,
  rz: number,
  y: number,
  segments = 80,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]);
  }
  return pts;
}

function AerialBeacon({
  position,
  highlighted,
  onOver,
  onOut,
  onClick,
}: {
  position: [number, number, number];
  highlighted: boolean;
  onOver: (e: ThreeEvent<PointerEvent>) => void;
  onOut: (e: ThreeEvent<PointerEvent>) => void;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringPts = useMemo(() => createEllipsePoints(0, 0, 0.95, 0.95, 0, 32), []);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;
    const t = clock.getElapsedTime();
    groupRef.current.position.y = position[1] + Math.sin(t * 2.1 + position[2]) * 0.25;
    groupRef.current.rotation.y = t * 0.55;
  });

  return (
    <group
      ref={groupRef}
      position={position}
      onPointerOver={onOver}
      onPointerOut={onOut}
      onClick={onClick}
    >
      <mesh>
        <octahedronGeometry args={[highlighted ? 0.55 : 0.42, 0]} />
        <meshBasicMaterial color={GOLD_EDGE_HDR} toneMapped={false} />
      </mesh>
      <Line
        points={ringPts}
        color={highlighted ? GOLD_EDGE_HDR : '#D4AF37'}
        lineWidth={highlighted ? 2.2 : 1.1}
        transparent
        opacity={highlighted ? 0.95 : 0.65}
        toneMapped={false}
        raycast={NOOP_RAYCAST}
      />
    </group>
  );
}

interface ModelErrorBoundaryProps {
  fallback: ReactNode;
  onError?: () => void;
  children: ReactNode;
}

interface ModelErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<
  ModelErrorBoundaryProps,
  ModelErrorBoundaryState
> {
  constructor(props: ModelErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ModelErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(): void {
    this.props.onError?.();
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface TaggedEdgeMesh {
  key: string;
  geometry: THREE.BufferGeometry;
  position: [number, number, number];
  quaternion: [number, number, number, number];
  scale: [number, number, number];
}

interface BakedGlbSceneProps {
  modelUrl: string;
  onLoaded?: () => void;
}

function BakedGlbScene({ modelUrl, onLoaded }: BakedGlbSceneProps) {
  const gltf = useGLTF(modelUrl, '/draco/');

  const mode = useTourStore((state) => state.mode);
  const hoveredMesh = useTourStore((state) => state.hoveredMesh);
  const isTransitioning = useTourStore((state) => state.isTransitioning);
  const setHoveredMesh = useTourStore((state) => state.setHoveredMesh);
  const selectZone = useTourStore((state) => state.selectZone);
  const selectSpot = useTourStore((state) => state.selectSpot);

  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  }, [onLoaded]);

  useEffect(() => {
    onLoadedRef.current?.();
  }, []);

  const { clonedScene, taggedMeshes } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.updateMatrixWorld(true);

    const map = new Map<MeshNodeName, TaggedEdgeMesh[]>();
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const scl = new THREE.Vector3();

    clone.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) {
        return;
      }
      node.castShadow = true;
      node.receiveShadow = true;

      let cursor: THREE.Object3D | null = node;
      while (cursor) {
        if (cursor.name && isKnownMeshNode(cursor.name)) {
          node.matrixWorld.decompose(pos, quat, scl);
          const list = map.get(cursor.name) ?? [];
          list.push({
            key: `${cursor.name}-${node.uuid}`,
            geometry: node.geometry,
            position: [pos.x, pos.y, pos.z],
            quaternion: [quat.x, quat.y, quat.z, quat.w],
            scale: [scl.x, scl.y, scl.z],
          });
          map.set(cursor.name, list);
        }
        cursor = cursor.parent;
      }
    });

    return { clonedScene: clone, taggedMeshes: map };
  }, [gltf.scene]);

  const hitProxyMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      hitProxyMaterial.dispose();
    };
  }, [hitProxyMaterial]);

  const aerialOrbitGuides = useMemo(
    () => ({
      istanoRing: createEllipsePoints(0, 0.4, 21.5, 11.4, 0.16, 88),
      rangkiangRing: createEllipsePoints(0, 23.0, 17.8, 12.2, 0.16, 88),
    }),
    [],
  );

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

  const resolveInteractiveTarget = (
    object: THREE.Object3D,
  ): MeshNodeName | null => {
    if (mode === 'AERIAL') {
      return findTaggedAncestor(object, isZoneMesh);
    }
    if (mode === 'ZONE_ISTANO') {
      return findTaggedAncestor(object, isIstanoSpot);
    }
    if (mode === 'ZONE_RANGKIANG') {
      return findTaggedAncestor(object, isRangkiangSpot);
    }
    return null;
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (isTransitioning) return;
    const match = resolveInteractiveTarget(e.object);
    if (!match) return;
    e.stopPropagation();
    setHoveredMesh(match);
  };

  const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
    const match = resolveInteractiveTarget(e.object);
    if (!match) return;
    e.stopPropagation();
    if (useTourStore.getState().hoveredMesh === match) {
      setHoveredMesh(null);
    }
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (isTransitioning || e.delta > 6) return;
    const match = resolveInteractiveTarget(e.object);
    if (!match) return;
    e.stopPropagation();

    if (mode === 'AERIAL' && isZoneMesh(match)) {
      selectZone(ZONE_MESH_MAP[match]);
      return;
    }
    if (isSpotId(match)) {
      selectSpot(match);
    }
  };

  const isAerial = mode === 'AERIAL';
  const istanoZoneHover = isAerial && hoveredMesh === 'HIT_ZONE_ISTANO';
  const rangkiangZoneHover = isAerial && hoveredMesh === 'HIT_ZONE_RANGKIANG';

  const activeEdgeItems =
    hoveredMesh &&
    ((isAerial && isZoneMesh(hoveredMesh)) ||
      (mode === 'ZONE_ISTANO' && isIstanoSpot(hoveredMesh)) ||
      (mode === 'ZONE_RANGKIANG' && isRangkiangSpot(hoveredMesh)))
      ? (taggedMeshes.get(hoveredMesh) ?? [])
      : [];

  return (
    <group name="PAGARUYUNG_BAKED_MODEL">
      <primitive
        object={clonedScene}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {isAerial && (
        <group name="AERIAL_GUIDES_AND_HIT_PROXIES">
          <Line
            points={aerialOrbitGuides.istanoRing}
            color={istanoZoneHover ? GOLD_EDGE_HDR : '#D4AF37'}
            lineWidth={istanoZoneHover ? 2.4 : 1.0}
            dashed={!istanoZoneHover}
            dashSize={0.7}
            gapSize={0.55}
            transparent
            opacity={istanoZoneHover ? 0.95 : 0.35}
            toneMapped={false}
            raycast={NOOP_RAYCAST}
          />
          <Line
            points={aerialOrbitGuides.rangkiangRing}
            color={rangkiangZoneHover ? GOLD_EDGE_HDR : '#D4AF37'}
            lineWidth={rangkiangZoneHover ? 2.4 : 1.0}
            dashed={!rangkiangZoneHover}
            dashSize={0.7}
            gapSize={0.55}
            transparent
            opacity={rangkiangZoneHover ? 0.95 : 0.35}
            toneMapped={false}
            raycast={NOOP_RAYCAST}
          />

          {/* Proxy hit volume untuk area halaman Laman Rangkiang pada mode AERIAL */}
          <mesh
            position={[0, 2.2, 23.2]}
            material={hitProxyMaterial}
            onPointerOver={(e) => {
              if (isTransitioning) return;
              e.stopPropagation();
              setHoveredMesh('HIT_ZONE_RANGKIANG');
            }}
            onPointerOut={(e) => {
              e.stopPropagation();
              if (useTourStore.getState().hoveredMesh === 'HIT_ZONE_RANGKIANG') {
                setHoveredMesh(null);
              }
            }}
            onClick={(e) => {
              if (isTransitioning || e.delta > 6) return;
              e.stopPropagation();
              selectZone('LAMAN_RANGKIANG');
            }}
          >
            <boxGeometry args={[34, 5.2, 20]} />
          </mesh>

          <AerialBeacon
            position={ZONES.ISTANO_UTAMA.markerPosition}
            highlighted={istanoZoneHover}
            onOver={(e) => {
              if (isTransitioning) return;
              e.stopPropagation();
              setHoveredMesh('HIT_ZONE_ISTANO');
            }}
            onOut={(e) => {
              e.stopPropagation();
              if (useTourStore.getState().hoveredMesh === 'HIT_ZONE_ISTANO') {
                setHoveredMesh(null);
              }
            }}
            onClick={(e) => {
              if (isTransitioning || e.delta > 6) return;
              e.stopPropagation();
              selectZone('ISTANO_UTAMA');
            }}
          />

          <AerialBeacon
            position={ZONES.LAMAN_RANGKIANG.markerPosition}
            highlighted={rangkiangZoneHover}
            onOver={(e) => {
              if (isTransitioning) return;
              e.stopPropagation();
              setHoveredMesh('HIT_ZONE_RANGKIANG');
            }}
            onOut={(e) => {
              e.stopPropagation();
              if (useTourStore.getState().hoveredMesh === 'HIT_ZONE_RANGKIANG') {
                setHoveredMesh(null);
              }
            }}
            onClick={(e) => {
              if (isTransitioning || e.delta > 6) return;
              e.stopPropagation();
              selectZone('LAMAN_RANGKIANG');
            }}
          />
        </group>
      )}

      {activeEdgeItems.map((item) => (
        <group
          key={item.key}
          position={item.position}
          quaternion={item.quaternion}
          scale={item.scale}
        >
          <Edges
            geometry={item.geometry}
            threshold={24}
            lineWidth={2.0}
            color={GOLD_EDGE_HDR}
            toneMapped={false}
          />
        </group>
      ))}
    </group>
  );
}

function PagaruyungModelProbe({
  modelUrl,
  onUnavailable,
  onLoaded,
  fallback,
}: Required<Pick<PagaruyungModelProps, 'modelUrl'>> &
  Pick<PagaruyungModelProps, 'onUnavailable' | 'onLoaded' | 'fallback'>) {
  const [status, setStatus] = useState<ProbeStatus>('checking');
  const onUnavailableRef = useRef(onUnavailable);

  useEffect(() => {
    onUnavailableRef.current = onUnavailable;
  }, [onUnavailable]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const probeModel = async () => {
      try {
        const headRes = await fetch(modelUrl, {
          method: 'HEAD',
          signal: controller.signal,
        });

        if (!active) return;

        const headType = (headRes.headers.get('content-type') ?? '').toLowerCase();
        if (headRes.ok && !headType.includes('text/html')) {
          setStatus('available');
          return;
        }

        if (headRes.status === 405 || headRes.status === 501) {
          const getRes = await fetch(modelUrl, {
            method: 'GET',
            headers: { Range: 'bytes=0-15' },
            signal: controller.signal,
          });
          if (!active) return;

          const getType = (getRes.headers.get('content-type') ?? '').toLowerCase();
          if (getRes.ok && !getType.includes('text/html')) {
            const bytes = new Uint8Array(await getRes.arrayBuffer());
            const isGlbMagic =
              bytes.length >= 4 &&
              bytes[0] === 0x67 &&
              bytes[1] === 0x6c &&
              bytes[2] === 0x54 &&
              bytes[3] === 0x46;

            if (isGlbMagic) {
              setStatus('available');
              return;
            }
          }
        }

        setStatus('unavailable');
        onUnavailableRef.current?.();
      } catch {
        if (!active) return;
        setStatus('unavailable');
        onUnavailableRef.current?.();
      }
    };

    void probeModel();

    return () => {
      active = false;
      controller.abort();
    };
  }, [modelUrl]);

  const resolvedFallback = fallback ?? <PagaruyungBlockout />;

  if (status !== 'available') {
    return <>{resolvedFallback}</>;
  }

  return (
    <ModelErrorBoundary
      fallback={resolvedFallback}
      onError={() => {
        setStatus('unavailable');
        onUnavailableRef.current?.();
      }}
    >
      <Suspense fallback={resolvedFallback}>
        <BakedGlbScene modelUrl={modelUrl} onLoaded={onLoaded} />
      </Suspense>
    </ModelErrorBoundary>
  );
}

/**
 * Loader aset .glb terkompresi Draco (`public/models/pagaruyung_baked.glb`).
 * Menggunakan decoder Draco lokal di `/draco/` serta fallback mulus ke `PagaruyungBlockout`.
 */
export function PagaruyungModel({
  modelUrl = '/models/pagaruyung_baked.glb',
  onUnavailable,
  onLoaded,
  fallback,
}: PagaruyungModelProps) {
  return (
    <PagaruyungModelProbe
      key={modelUrl}
      modelUrl={modelUrl}
      onUnavailable={onUnavailable}
      onLoaded={onLoaded}
      fallback={fallback}
    />
  );
}
