"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, useAnimations } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { loadModel, type IncludeMap } from "@/lib/loadGltf";

type ModelProps = {
  url: string;
  include: IncludeMap;
  clip?: string | null;
  mini?: boolean;
  onReady?: () => void;
};

// A skinned mesh reports the bounds of its bind-pose geometry, which is not where
// the skin actually is, so the camera fit comes out wrong. SkinnedMesh can compute
// its own bounds with the current pose applied, so use that and fall back to plain
// geometry bounds for ordinary meshes.
function measure(object: THREE.Object3D) {
  object.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const temp = new THREE.Box3();
  object.traverse((child: any) => {
    if (child.isSkinnedMesh && typeof child.computeBoundingBox === "function") {
      child.computeBoundingBox();
      if (child.boundingBox) {
        temp.copy(child.boundingBox).applyMatrix4(child.matrixWorld);
        box.union(temp);
      }
    } else if (child.isMesh && child.geometry) {
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      if (child.geometry.boundingBox) {
        temp.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
        box.union(temp);
      }
    }
  });
  if (box.isEmpty()) box.setFromObject(object);
  return box;
}

function Model({ url, include, clip, mini, onReady }: ModelProps) {
  const [gltf, setGltf] = useState<any>(null);
  const group = useRef<THREE.Group>(null);
  const includeKey = useMemo(() => Object.keys(include).length, [include]);

  useEffect(() => {
    let alive = true;
    setGltf(null);
    loadModel(url, include)
      .then((loaded) => {
        if (!alive) return;
        setGltf(loaded);
        onReady?.();
      })
      .catch(() => {
        if (alive) setGltf(null);
      });
    return () => {
      alive = false;
    };
  }, [url, includeKey]);

  const scene = gltf?.scene;
  const animations = gltf?.animations ?? [];
  // SkeletonUtils.clone rebinds bones; a plain clone keeps pointing at the original
  // skeleton, so rigged characters render collapsed and measure wrong.
  const cloned = useMemo(() => (scene ? skeletonClone(scene) : null), [scene]);
  const { actions } = useAnimations(animations, group);

  useEffect(() => {
    if (!clip || !cloned) return;
    const name = clip === "__first" ? animations[0]?.name : clip;
    const action = name ? actions[name] : null;
    if (!action) return;
    action.reset().fadeIn(0.25).play();
    return () => {
      action.fadeOut(0.2);
    };
  }, [clip, actions, animations, cloned]);

  const bounds = useMemo(() => {
    if (!cloned) return null;
    // A detached clone still carries identity matrices, so a model whose root node
    // is scaled (most rigged characters) measures wrong and ends up cropped.
    const box = measure(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const center = new THREE.Vector3();
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const s = 2.3 / maxDim;
    return {
      scale: s,
      offset: [-center.x * s, -center.y * s, -center.z * s] as [number, number, number],
      height: size.y * s,
    };
  }, [cloned, gltf]);

  if (!cloned || !bounds) return null;

  return (
    <group ref={group}>
      <primitive object={cloned} scale={bounds.scale} position={bounds.offset} />
      {!mini && (
        <ContactShadows
          position={[0, -bounds.height / 2 - 0.005, 0]}
          opacity={0.6}
          scale={14}
          blur={2.6}
          far={5}
          resolution={512}
          color="#000000"
        />
      )}
    </group>
  );
}

// Studio lighting without any downloaded HDR: three's procedural room environment
// gives PBR materials (metal, glass, wet leaves) the reflections they need.
function StudioEnvironment() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room as unknown as THREE.Scene, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Spin({ children, enabled }: { children: React.ReactNode; enabled: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (enabled && ref.current) ref.current.rotation.y += delta * 0.35;
  });
  return <group ref={ref}>{children}</group>;
}

type Props = {
  url: string;
  include?: IncludeMap;
  autoRotate: boolean;
  clip?: string | null;
  onInteract?: () => void;
  mini?: boolean;
};

export default function Viewer3D({ url, include = {}, autoRotate, clip, onInteract, mini }: Props) {
  const [ready, setReady] = useState(false);

  return (
    <div className="relative h-full w-full">
      <Canvas
        dpr={mini ? 1 : [1, 2]}
        camera={{ position: mini ? [0, 0.6, 6.4] : [0, 0.9, 4.6], fov: mini ? 34 : 40 }}
        gl={{ antialias: !mini, alpha: true, toneMappingExposure: 1.15 }}
      >
        <color attach="background" args={["#0e1013"]} />
        <ambientLight intensity={0.45} />
        <hemisphereLight args={["#dfe6d5", "#191c15", 0.5]} />
        <directionalLight position={[4, 7, 5]} intensity={1.7} color="#fff6e8" />
        <directionalLight position={[-5, 3, -4]} intensity={0.7} color="#c9d6ff" />
        <pointLight position={[0, -2.5, 3]} intensity={0.5} color="#7c8f5a" />
        <StudioEnvironment />
        {mini ? (
          <Spin enabled={autoRotate}>
            <Model url={url} include={include} clip={clip} mini onReady={() => setReady(true)} />
          </Spin>
        ) : (
          <Model url={url} include={include} clip={clip} onReady={() => setReady(true)} />
        )}
        {!mini && (
          <OrbitControls
            autoRotate={autoRotate}
            autoRotateSpeed={1.1}
            enablePan={false}
            minDistance={1.6}
            maxDistance={9}
            onStart={() => onInteract?.()}
            makeDefault
          />
        )}
      </Canvas>
      {!ready && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="flex flex-col items-center gap-3">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-olive/30 border-t-olive" />
            <span className="text-xs text-muted">بنحمّل المجسم…</span>
          </div>
        </div>
      )}
    </div>
  );
}
