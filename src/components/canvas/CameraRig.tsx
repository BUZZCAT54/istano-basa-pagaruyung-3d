import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useRef, type ComponentRef } from 'react';
import * as THREE from 'three';
import { CAMERA_PRESETS, SPOTS } from '../../data/spots';
import { useTourStore } from '../../store/useTourStore';
import type { CameraPreset, SpotId, TourMode } from '../../types/tour';

export interface CameraRigProps {
  /** Durasi transisi kamera GSAP dalam detik (default 1.5s). */
  transitionDuration?: number;
}

type OrbitControlsInstance = ComponentRef<typeof OrbitControls>;

const MAX_PARALLAX_YAW_RAD = THREE.MathUtils.degToRad(2.5);
const MAX_PARALLAX_PITCH_RAD = THREE.MathUtils.degToRad(1.8);
const WORLD_UP = new THREE.Vector3(0, 1, 0);

function resolveTargetPreset(
  mode: TourMode,
  selectedSpotId: SpotId | null,
): { key: string; preset: CameraPreset } {
  if (
    (mode === 'POV' || mode === 'CARD_PREVIEW' || mode === 'PASS_CONFIRMED') &&
    selectedSpotId
  ) {
    return {
      key: `POV:${selectedSpotId}`,
      preset: SPOTS[selectedSpotId].cameraPov,
    };
  }

  if (mode === 'ZONE_ISTANO') {
    return { key: 'ZONE_ISTANO', preset: CAMERA_PRESETS.ZONE_ISTANO };
  }

  if (mode === 'ZONE_RANGKIANG') {
    return { key: 'ZONE_RANGKIANG', preset: CAMERA_PRESETS.ZONE_RANGKIANG };
  }

  return { key: 'AERIAL', preset: CAMERA_PRESETS.AERIAL };
}

/**
 * Pengontrol kamera state-machine berbasis GSAP + OrbitControls + subtle mouse parallax POV.
 */
export function CameraRig({ transitionDuration = 1.5 }: CameraRigProps) {
  const mode = useTourStore((state) => state.mode);
  const selectedSpotId = useTourStore((state) => state.selectedSpotId);
  const isTransitioning = useTourStore((state) => state.isTransitioning);
  const setTransitioning = useTourStore((state) => state.setTransitioning);

  const getThree = useThree((state) => state.get);
  const controlsRef = useRef<OrbitControlsInstance | null>(null);

  const initializedRef = useRef(false);
  const activePresetKeyRef = useRef<string>('');
  const activeTweenRef = useRef<gsap.core.Tween | null>(null);
  const syncedControlsRef = useRef<OrbitControlsInstance | null>(null);

  const basePosRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.AERIAL.position));
  const baseTargetRef = useRef(new THREE.Vector3(...CAMERA_PRESETS.AERIAL.target));
  const currentLookTargetRef = useRef(
    new THREE.Vector3(...CAMERA_PRESETS.AERIAL.target),
  );

  const parallaxRef = useRef({ yaw: 0, pitch: 0 });
  const scratchDir = useRef(new THREE.Vector3());
  const scratchRight = useRef(new THREE.Vector3());
  const scratchQuatYaw = useRef(new THREE.Quaternion());
  const scratchQuatPitch = useRef(new THREE.Quaternion());

  const { key, preset } = resolveTargetPreset(mode, selectedSpotId);

  useEffect(() => {
    const { camera } = getThree();
    const controls = controlsRef.current;

    const endPos = new THREE.Vector3(...preset.position);
    const endTarget = new THREE.Vector3(...preset.target);
    const endFov = preset.fov ?? 45;

    if (!initializedRef.current) {
      initializedRef.current = true;
      activePresetKeyRef.current = key;
      basePosRef.current.copy(endPos);
      baseTargetRef.current.copy(endTarget);
      currentLookTargetRef.current.copy(endTarget);

      camera.position.copy(endPos);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = endFov;
        camera.updateProjectionMatrix();
      }
      if (controls) {
        controls.target.copy(endTarget);
        controls.update();
        syncedControlsRef.current = controls;
      } else {
        camera.lookAt(endTarget);
      }
      return;
    }

    if (activePresetKeyRef.current === key) {
      if (controls && syncedControlsRef.current !== controls && !activeTweenRef.current) {
        controls.target.copy(baseTargetRef.current);
        controls.update();
        syncedControlsRef.current = controls;
      }
      return;
    }

    activePresetKeyRef.current = key;

    if (activeTweenRef.current) {
      activeTweenRef.current.kill();
      activeTweenRef.current = null;
    }

    const startPos = camera.position.clone();
    const startTarget = currentLookTargetRef.current.clone();
    const startFov =
      camera instanceof THREE.PerspectiveCamera ? camera.fov : 45;

    basePosRef.current.copy(endPos);
    baseTargetRef.current.copy(endTarget);
    parallaxRef.current.yaw = 0;
    parallaxRef.current.pitch = 0;

    if (transitionDuration <= 0) {
      camera.position.copy(endPos);
      currentLookTargetRef.current.copy(endTarget);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = endFov;
        camera.updateProjectionMatrix();
      }
      if (controls) {
        controls.target.copy(endTarget);
        controls.update();
      } else {
        camera.lookAt(endTarget);
      }
      setTransitioning(false);
      return;
    }

    setTransitioning(true);
    const proxy = { t: 0 };

    const tween = gsap.to(proxy, {
      t: 1,
      duration: transitionDuration,
      ease: 'power3.inOut',
      onUpdate: () => {
        const t = proxy.t;
        camera.position.lerpVectors(startPos, endPos, t);
        currentLookTargetRef.current.lerpVectors(startTarget, endTarget, t);

        if (camera instanceof THREE.PerspectiveCamera) {
          camera.fov = THREE.MathUtils.lerp(startFov, endFov, t);
          camera.updateProjectionMatrix();
        }

        if (controls) {
          controls.target.copy(currentLookTargetRef.current);
        }
        camera.lookAt(currentLookTargetRef.current);
      },
      onComplete: () => {
        activeTweenRef.current = null;
        camera.position.copy(endPos);
        currentLookTargetRef.current.copy(endTarget);

        if (camera instanceof THREE.PerspectiveCamera) {
          camera.fov = endFov;
          camera.updateProjectionMatrix();
        }

        if (controls) {
          controls.target.copy(endTarget);
          controls.update();
          syncedControlsRef.current = controls;
        } else {
          camera.lookAt(endTarget);
        }

        setTransitioning(false);
      },
    });

    activeTweenRef.current = tween;

    return () => {
      if (activeTweenRef.current === tween) {
        tween.kill();
        activeTweenRef.current = null;
        setTransitioning(false);
      }
    };
  }, [key, preset, transitionDuration, getThree, setTransitioning]);

  useFrame((state, delta) => {
    if (isTransitioning) {
      return;
    }

    const { camera } = getThree();
    const controls = controlsRef.current;
    const isLockedPovStage =
      mode === 'POV' || mode === 'CARD_PREVIEW' || mode === 'PASS_CONFIRMED';

    if (!isLockedPovStage) {
      if (controls) {
        currentLookTargetRef.current.copy(controls.target);
      }
      return;
    }

    const damp = 1 - Math.exp(-5.5 * Math.min(delta, 0.05));
    const targetYaw =
      mode === 'POV'
        ? -THREE.MathUtils.clamp(state.pointer.x, -1, 1) * MAX_PARALLAX_YAW_RAD
        : 0;
    const targetPitch =
      mode === 'POV'
        ? THREE.MathUtils.clamp(state.pointer.y, -1, 1) * MAX_PARALLAX_PITCH_RAD
        : 0;

    parallaxRef.current.yaw = THREE.MathUtils.lerp(
      parallaxRef.current.yaw,
      targetYaw,
      damp,
    );
    parallaxRef.current.pitch = THREE.MathUtils.lerp(
      parallaxRef.current.pitch,
      targetPitch,
      damp,
    );

    const basePos = basePosRef.current;
    const baseTarget = baseTargetRef.current;
    const dir = scratchDir.current.subVectors(baseTarget, basePos);
    const distance = dir.length();
    if (distance < 0.001) {
      return;
    }
    dir.divideScalar(distance);

    const right = scratchRight.current.crossVectors(dir, WORLD_UP);
    if (right.lengthSq() > 0.0001) {
      right.normalize();
    } else {
      right.set(1, 0, 0);
    }

    scratchQuatYaw.current.setFromAxisAngle(WORLD_UP, parallaxRef.current.yaw);
    scratchQuatPitch.current.setFromAxisAngle(right, parallaxRef.current.pitch);

    dir.applyQuaternion(scratchQuatPitch.current);
    dir.applyQuaternion(scratchQuatYaw.current);

    camera.position.copy(basePos);
    currentLookTargetRef.current.copy(basePos).addScaledVector(dir, distance);
    camera.lookAt(currentLookTargetRef.current);
  });

  const orbitEnabled =
    !isTransitioning &&
    (mode === 'AERIAL' || mode === 'ZONE_ISTANO' || mode === 'ZONE_RANGKIANG');

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbitEnabled}
      enableDamping
      dampingFactor={0.06}
      enablePan={false}
      minDistance={10}
      maxDistance={80}
      minPolarAngle={0.18}
      maxPolarAngle={Math.PI * 0.475}
    />
  );
}
