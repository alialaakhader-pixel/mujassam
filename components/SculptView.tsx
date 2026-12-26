"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from "three-mesh-bvh";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { loadModel } from "@/lib/loadGltf";
import { saveBlob } from "@/lib/glb";
import * as C from "@/lib/sculpt/core";
import { prepareModel, SculptMesh } from "@/lib/three/model";
import { MATERIALS, PALETTES, type MaterialKey } from "@/lib/paint/paint";
import {
  applyLook,
  DEFAULT_LOOK,
  measureBody,
  patchMaterial,
  sleeveFor,
  type BodyMetrics,
  type HairStyle,
  type Look,
  type LookUniforms,
  type PantsStyle,
  type ShirtStyle,
} from "@/lib/charLook";
import {
  deleteCharacter,
  getCharacter,
  listCharacters,
  saveCharacter,
  type SavedMeta,
} from "@/lib/gallery";

// BVH: 19k مثلث لكل جسم بتخلي الـraycast سريع على الموبايل.
(THREE.BufferGeometry.prototype as unknown as { computeBoundsTree: () => void }).computeBoundsTree = computeBoundsTree;
(THREE.BufferGeometry.prototype as unknown as { disposeBoundsTree: () => void }).disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

type Hit = { point: THREE.Vector3; normal: THREE.Vector3 };
type Tool = "sculpt" | "color" | "mask" | "stamp";
type StampShape = "circle" | "star" | "scales" | "wrinkle";

const STAMPS: Record<StampShape, (u: number, v: number) => number> = {
  circle: (u, v) => Math.sqrt(Math.max(0, 1 - (u * u + v * v))),
  star: (u, v) => {
    const a = Math.atan2(v, u);
    const r = Math.hypot(u, v);
    const edge = 0.55 + 0.45 * Math.cos(a * 5);
    return Math.max(0, 1 - Math.abs(r - edge * 0.6) * 4);
  },
  scales: (u, v) => 0.5 + 0.5 * Math.sin(u * 14) * Math.sin(v * 14),
  wrinkle: (u, v) => 0.5 + 0.5 * Math.sin(v * 18 + Math.sin(u * 4)),
};

// دايرة على السطح توضح حجم الفرشة.
function BrushCursor({
  state,
  radius,
}: {
  state: React.MutableRefObject<{ p: THREE.Vector3; n: THREE.Vector3; on: boolean }>;
  radius: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const s = state.current;
    mesh.visible = s.on;
    if (!s.on) return;
    mesh.position.copy(s.p).addScaledVector(s.n, 0.003);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.n);
    mesh.scale.setScalar(radius);
  });
  return (
    <mesh ref={ref} renderOrder={9} visible={false}>
      <ringGeometry args={[0.955, 1, 64]} />
      <meshBasicMaterial color="#e8dcc8" transparent opacity={0.45} side={THREE.DoubleSide} depthTest={false} />
    </mesh>
  );
}
type Action =
  | { kind: "stroke" }
  | { kind: "proportions"; from: C.Proportions; to: C.Proportions }
  | { kind: "paint"; before: (Float32Array | null)[]; after: (Float32Array | null)[] };

const BASES = [
  {
    key: "man",
    label: "راجل",
    note: "مجسم أساس واقعي",
    url: "https://cdn.mint.gg/owned-artifacts/51d8057989c97ae20dd455e02761963b66d887f3f801660bcc71bf0ccb183525",
  },
  {
    key: "woman",
    label: "ست",
    note: "مجسم أساس واقعي",
    url: "https://cdn.mint.gg/owned-artifacts/052c4a668e131a15eee2f9eb7f6188e225945d519bd1186b0a68ff977fbe8a36",
  },
  {
    key: "boy",
    label: "ولد",
    note: "مجسم أساس واقعي",
    url: "https://cdn.mint.gg/owned-artifacts/56e2242de8a85969dde3ee01cfc1f23e73ffecd743085891b41d944342c3421a",
  },
];

const BRUSHES: { key: C.Brush; label: string; hint: string }[] = [
  { key: "pull", label: "ارفع", hint: "يزوّد الحجم للخارج" },
  { key: "push", label: "اضغط", hint: "يغطس لجوه" },
  { key: "grab", label: "اسحب", hint: "يشد السطح مع إيدك" },
  { key: "inflate", label: "ضخّم", hint: "ينفخ المنطقة" },
  { key: "pinch", label: "ضيّق", hint: "يلزق النقاط لبعض" },
  { key: "flatten", label: "سطّح", hint: "يفرد على مستوى" },
  { key: "smooth", label: "نعّم", hint: "يمسح النتوءات" },
];

const HAIR_STYLES: { key: HairStyle; label: string }[] = [
  { key: "short", label: "قصير" },
  { key: "long", label: "طويل" },
  { key: "curly", label: "كيرلي" },
  { key: "none", label: "أصلع" },
];

const SHIRTS: { key: ShirtStyle; label: string }[] = [
  { key: "tee", label: "تيشيرت" },
  { key: "long", label: "قميص" },
  { key: "jacket", label: "جاكيت" },
  { key: "none", label: "بدون" },
];

const PANTS: { key: PantsStyle; label: string }[] = [
  { key: "pants", label: "بنطلون" },
  { key: "shorts", label: "شورت" },
  { key: "none", label: "بدون" },
];

const COLORS = ["#17191d", "#3b2a1e", "#7a5230", "#c69a5e", "#8a8f96", "#f0eee8", "#2f5d3a", "#7c8f5a", "#8f3b3b", "#2f3f6b"];

type Prepared = {
  root: THREE.Object3D;
  mesh: THREE.Mesh;
  metrics: BodyMetrics;
  uniforms: LookUniforms;
  box: THREE.Box3;
};

type View = "full" | "upper" | "head";

export default function SculptView() {
  const [baseKey, setBaseKey] = useState(BASES[0].key);
  const [prepared, setPrepared] = useState<{ root: THREE.Object3D; metrics: BodyMetrics; uniforms: LookUniforms } | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [brushMode, setBrushMode] = useState<C.Brush>("pull");
  const [radius, setRadius] = useState(0.035);
  const [strength, setStrength] = useState(0.9);
  const [symmetry, setSymmetry] = useState(true);
  const [tool, setTool] = useState<Tool>("sculpt");
  const [stampShape, setStampShape] = useState<StampShape>("circle");
  const [stampDepth, setStampDepth] = useState(0.5);
  const [paintColor, setPaintColor] = useState("#7c8f5a");
  const [palette, setPalette] = useState<keyof typeof PALETTES>("skin");
  const [gradA, setGradA] = useState("#7c8f5a");
  const [gradB, setGradB] = useState("#e8dcc8");
  const [gradAxis, setGradAxis] = useState<"x" | "y" | "z">("y");
  const [materialKey, setMaterialKey] = useState<MaterialKey>("skin");
  const paintBeforeRef = useRef<(Float32Array | null)[]>([]);
  const cursorRef = useRef<{ p: THREE.Vector3; n: THREE.Vector3; on: boolean }>({
    p: new THREE.Vector3(),
    n: new THREE.Vector3(0, 0, 1),
    on: false,
  });

  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const [pro, setPro] = useState(true);
  const [proExport, setProExport] = useState(true);
  const [proportions, setProportions] = useState<C.Proportions>(C.DEFAULT_PROPORTIONS);

  const [view, setView] = useState<View>("full");
  const [message, setMessage] = useState<string | null>(null);
  const [gallery, setGallery] = useState<SavedMeta[]>([]);
  const [charName, setCharName] = useState("");
  const [undoCount, setUndoCount] = useState(0);
  const [redoCount, setRedoCount] = useState(0);

  const groupRef = useRef<THREE.Group>(null);
  const controlsRef = useRef<any>(null);
  const glRef = useRef<THREE.WebGLRenderer | null>(null);
  const partsRef = useRef<SculptMesh[]>([]);
  const actionsRef = useRef<Action[]>([]);
  const redosRef = useRef<Action[]>([]);
  const strokeRef = useRef(false);
  const pendingRef = useRef<{ hit: Hit; delta?: THREE.Vector3 } | null>(null);
  const frameRef = useRef<number | null>(null);
  const proportionsRef = useRef<C.Proportions>(C.DEFAULT_PROPORTIONS);
  const maskEraseRef = useRef(false);
  const [maskErase, setMaskErase] = useState(false);

  const base = BASES.find((item) => item.key === baseKey) ?? BASES[0];

  const syncCounts = () => {
    setUndoCount(actionsRef.current.length);
    setRedoCount(redosRef.current.length);
  };

  const prepare = (source: THREE.Object3D) => {
    const root = prepareModel(source);
    const box3 = new THREE.Box3().setFromObject(root);
    const box: { min: C.Vec3; max: C.Vec3 } = {
      min: box3.min.toArray() as C.Vec3,
      max: box3.max.toArray() as C.Vec3,
    };
    const meshes = root.children.filter((child) => (child as THREE.Mesh).isMesh) as THREE.Mesh[];
    if (!meshes.length) {
      setError("المجسم مافيهوش سطوح قابلة للنحت.");
      setBusy(false);
      return;
    }
    const parts = meshes.map((mesh) => new SculptMesh(mesh, box));
    meshes.forEach((mesh) => {
      const geometry = mesh.geometry as THREE.BufferGeometry & { computeBoundsTree?: () => void };
      geometry.computeBoundsTree?.();
    });
    const body = parts.reduce((a, b) =>
      b.mesh.geometry.getAttribute("position").count > a.mesh.geometry.getAttribute("position").count ? b : a
    );
    const metrics = measureBody(box3);
    const material = (Array.isArray(body.mesh.material) ? body.mesh.material[0] : body.mesh.material) as THREE.Material;
    const uniforms = patchMaterial(material, metrics);
    partsRef.current = parts;
    actionsRef.current = [];
    redosRef.current = [];
    proportionsRef.current = C.DEFAULT_PROPORTIONS;
    setProportions(C.DEFAULT_PROPORTIONS);
    setUndoCount(0);
    setRedoCount(0);
    setPrepared({ root, metrics, uniforms });
    setBusy(false);
    setError(null);
  };

  useEffect(() => {
    let alive = true;
    setBusy(true);
    setPrepared(null);
    partsRef.current = [];
    loadModel(base.url)
      .then((gltf) => {
        if (!alive) return;
        prepare(gltf.scene);
      })
      .catch(() => {
        if (!alive) return;
        setError("المجسم مش راضي يحمّل. جرّب قاعدة تانية.");
        setBusy(false);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base.url]);

  useEffect(() => {
    if (!prepared) return;
    // وقت التلوين بنخفي طبقة الهدوم الإجرائية عشان اللون اللي بترسمه يبان زي ما هو.
    const effective =
      tool === "color"
        ? { ...look, shirt: "none" as const, pants: "none" as const, shoes: false, skinOn: false }
        : look;
    applyLook(prepared.uniforms, effective);
    prepared.uniforms.uSleeveLen.value = sleeveFor(effective.shirt, prepared.metrics);
  }, [look, prepared, tool]);

  useEffect(() => {
    listCharacters().then(setGallery).catch(() => undefined);
  }, []);

  // بعد أي تغيير في النسب، حدود الجسم بتتغير، فالمناطق في الشيدر (شعر/هدوم) تتحدّث.
  const refreshLook = () => {
    const root = groupRef.current;
    if (!prepared) return;
    const box3 = new THREE.Box3().setFromObject(prepared.root);
    const metrics = measureBody(box3);
    const u = prepared.uniforms;
    u.uHairlineY.value = metrics.hairlineY;
    u.uTopY.value = metrics.topY;
    u.uBottomY.value = metrics.bottomY;
    u.uShoulderY.value = metrics.shoulderY;
    u.uHipY.value = metrics.hipY;
    u.uAnkleY.value = metrics.ankleY;
    u.uKneeY.value = metrics.kneeY;
    u.uHeadR.value = metrics.headR;
    u.uTorsoHalf.value = metrics.torsoHalf;
    (u.uCenter.value as THREE.Vector2).set(metrics.centerX, metrics.centerZ);
    u.uSleeveLen.value = sleeveFor(look.shirt, metrics);
    setPrepared({ ...prepared, metrics });
    void root;
  };

  const hitFrom = (event: ThreeEvent<PointerEvent>): Hit => {
    const normal = event.face
      ? event.face.normal.clone().transformDirection(event.object.matrixWorld)
      : new THREE.Vector3(0, 1, 0);
    return { point: event.point.clone(), normal };
  };

  // ضربة واحدة كحد أقصى في كل فريم، مهما وصلت أحداث المؤشر.
  const schedule = () => {
    if (frameRef.current !== null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const item = pendingRef.current;
      pendingRef.current = null;
      if (item) paint(item.hit, item.delta);
    });
  };

  const paint = (hit: Hit, delta?: THREE.Vector3) => {
    const parts = partsRef.current;
    if (!parts.length) return;
    const centerX = prepared?.metrics.centerX ?? 0;
    for (const part of parts) {
      if (tool === "mask") {
        part.paintMask(part.mesh.worldToLocal(hit.point.clone()), radius, maskEraseRef.current ? -1 : 1);
        continue;
      }
      if (tool === "stamp") continue;
      if (tool === "color") {
        part.paint(part.mesh.worldToLocal(hit.point.clone()), radius, paintColor, Math.min(1, strength * 0.7));
        continue;
      }
      const center = part.mesh.worldToLocal(hit.point.clone()).toArray() as C.Vec3;
      let drag: C.Vec3 | undefined;
      if (delta) {
        const from = part.mesh.worldToLocal(hit.point.clone());
        const to = part.mesh.worldToLocal(hit.point.clone().add(delta));
        drag = [to.x - from.x, to.y - from.y, to.z - from.z];
      }
      part.dab({ center, radius, strength, brush: brushMode, drag, symmetryX: symmetry, centerX });
    }
  };

  const endStroke = () => {
    if (!strokeRef.current) return;
    strokeRef.current = false;
    if (tool === "color") {
      const parts = partsRef.current;
      actionsRef.current.push({
        kind: "paint",
        before: paintBeforeRef.current,
        after: parts.map((part) => part.colorsSnapshot()),
      });
      redosRef.current = [];
      syncCounts();
      return;
    }
    partsRef.current.forEach((part) => part.strokeEnd());
    actionsRef.current.push({ kind: "stroke" });
    redosRef.current = [];
    syncCounts();
  };

  const endStrokeRef = useRef(endStroke);
  endStrokeRef.current = endStroke;

  // الرفع ممكن يحصل بره المجسم، فبنسمعه على window.
  useEffect(() => {
    const up = () => endStrokeRef.current();
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (!prepared || event.button === 2) return;
    event.stopPropagation();
    const hit = hitFrom(event);
    if (tool === "stamp") {
      partsRef.current.forEach((part) => {
        part.strokeStart();
        part.stamp(part.mesh.worldToLocal(hit.point.clone()), hit.normal, radius * 1.5, stampDepth * radius, STAMPS[stampShape]);
        part.strokeEnd();
      });
      actionsRef.current.push({ kind: "stroke" });
      redosRef.current = [];
      syncCounts();
      return;
    }
    if (tool === "color") paintBeforeRef.current = partsRef.current.map((part) => part.colorsSnapshot());
    partsRef.current.forEach((part) => part.strokeStart());
    strokeRef.current = true;
    pendingRef.current = { hit };
    schedule();
  };

  const onPointerMove = (event: ThreeEvent<PointerEvent>) => {
    if (!prepared) return;
    const hover = hitFrom(event);
    cursorRef.current = { p: hover.point.clone(), n: hover.normal.clone(), on: true };
    if (!strokeRef.current) return;
    event.stopPropagation();
    const last = pendingRef.current?.hit.point ?? event.point;
    pendingRef.current = { hit: hitFrom(event), delta: event.point.clone().sub(last) };
    schedule();
  };

  const undo = () => {
    const action = actionsRef.current.pop();
    if (!action) return;
    const p = proportionsRef.current;
    if (action.kind === "paint") {
      partsRef.current.forEach((part, index) => part.restoreColors(action.before[index] ?? null));
    } else if (action.kind === "stroke") {
      partsRef.current.forEach((part) => part.undo(p));
    } else {
      proportionsRef.current = action.from;
      setProportions(action.from);
      partsRef.current.forEach((part) => part.proportions(action.from));
      refreshLook();
    }
    redosRef.current.push(action);
    syncCounts();
  };

  const redo = () => {
    const action = redosRef.current.pop();
    if (!action) return;
    const p = proportionsRef.current;
    if (action.kind === "paint") {
      partsRef.current.forEach((part, index) => part.restoreColors(action.after[index] ?? null));
    } else if (action.kind === "stroke") {
      partsRef.current.forEach((part) => part.redo(p));
    } else {
      proportionsRef.current = action.to;
      setProportions(action.to);
      partsRef.current.forEach((part) => part.proportions(action.to));
      refreshLook();
    }
    actionsRef.current.push(action);
    syncCounts();
  };

  const reset = () => {
    partsRef.current.forEach((part) => part.reset(C.DEFAULT_PROPORTIONS));
    actionsRef.current = [];
    redosRef.current = [];
    proportionsRef.current = C.DEFAULT_PROPORTIONS;
    setProportions(C.DEFAULT_PROPORTIONS);
    syncCounts();
    refreshLook();
  };

  const onProportions = (next: C.Proportions) => {
    const from = proportionsRef.current;
    proportionsRef.current = next;
    setProportions(next);
    partsRef.current.forEach((part) => part.proportions(next));
    const last = actionsRef.current[actionsRef.current.length - 1];
    if (last && last.kind === "proportions") {
      actionsRef.current[actionsRef.current.length - 1] = { kind: "proportions", from: last.from, to: next };
    } else {
      actionsRef.current.push({ kind: "proportions", from, to: next });
    }
    redosRef.current = [];
    syncCounts();
    refreshLook();
  };

  const fillAll = () => {
    const parts = partsRef.current;
    if (!parts.length) return;
    const before = parts.map((part) => part.colorsSnapshot());
    parts.forEach((part) => part.fill(paintColor));
    actionsRef.current.push({ kind: "paint", before, after: parts.map((part) => part.colorsSnapshot()) });
    redosRef.current = [];
    syncCounts();
  };

  const applyGradient = () => {
    const parts = partsRef.current;
    if (!parts.length) return;
    const before = parts.map((part) => part.colorsSnapshot());
    parts.forEach((part) => part.gradient([{ at: 0, color: gradA }, { at: 1, color: gradB }], gradAxis));
    actionsRef.current.push({ kind: "paint", before, after: parts.map((part) => part.colorsSnapshot()) });
    redosRef.current = [];
    syncCounts();
  };

  const buildExportRoot = () => {
    const group = groupRef.current;
    if (!group) return null;
    const root = new THREE.Group();
    const clone = group.clone(true);
    root.add(clone);
    if (!proExport) return root;
    clone.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      const source = mesh.material as THREE.MeshStandardMaterial;
      if (!source) return;
      const next = new THREE.MeshPhysicalMaterial({
        color: source.color ? source.color.clone() : new THREE.Color("#e8dcc8"),
        map: source.map ?? null,
        normalMap: source.normalMap ?? null,
        normalScale: source.normalScale ? source.normalScale.clone() : undefined,
        roughness: 0.52,
        metalness: 0.04,
        clearcoat: 0.18,
        clearcoatRoughness: 0.45,
      });
      next.onBeforeCompile = source.onBeforeCompile;
      next.customProgramCacheKey = () => "mj-studio-look";
      mesh.material = next;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    });
    const rig: { pos: [number, number, number]; intensity: number; color: string }[] = [
      { pos: [3, 5, 4], intensity: 2.4, color: "#ffffff" },
      { pos: [-4, 2.2, -3], intensity: 0.8, color: "#e8dcc8" },
      { pos: [0, 3, -5], intensity: 1.3, color: "#9bae78" },
    ];
    rig.forEach((item, index) => {
      const light = new THREE.DirectionalLight(new THREE.Color(item.color), item.intensity);
      light.position.set(item.pos[0], item.pos[1], item.pos[2]);
      light.name = index === 0 ? "key" : index === 1 ? "fill" : "rim";
      root.add(light);
    });
    return root;
  };

  const exportGlb = () => {
    const root = buildExportRoot();
    if (!root) return;
    setMessage("بنجهّز الملف…");
    const exporter = new GLTFExporter();
    exporter.parse(
      root,
      (result) => {
        saveBlob(new Blob([result as ArrayBuffer], { type: "model/gltf-binary" }), "mujassam-character.glb");
        setMessage("تم — mujassam-character.glb");
      },
      () => setMessage("التصدير فشل."),
      { binary: true }
    );
  };

  const exportObj = () => {
    const root = buildExportRoot();
    if (!root) return;
    const text = new OBJExporter().parse(root);
    saveBlob(new Blob([text], { type: "text/plain" }), "mujassam-character.obj");
    setMessage("تم — mujassam-character.obj");
  };

  const glbBuffer = (): Promise<ArrayBuffer | null> =>
    new Promise((resolve) => {
      const root = buildExportRoot();
      if (!root) return resolve(null);
      new GLTFExporter().parse(
        root,
        (result) => resolve(result as ArrayBuffer),
        () => resolve(null),
        { binary: true }
      );
    });

  const saveToGallery = async () => {
    setMessage("بنحفظ…");
    const glb = await glbBuffer();
    if (!glb) {
      setMessage("الحفظ فشل.");
      return;
    }
    const thumb = glRef.current ? glRef.current.domElement.toDataURL("image/jpeg", 0.7) : "";
    await saveCharacter({
      id: crypto.randomUUID(),
      name: charName.trim() || "شخصية",
      createdAt: Date.now(),
      thumb,
      glb,
    });
    setGallery(await listCharacters());
    setCharName("");
    setMessage("اتحفظت في المتصفح.");
  };

  const loadFromGallery = async (id: string) => {
    setMessage("بنفتح…");
    const item = await getCharacter(id);
    if (!item) return;
    const gltf = await new GLTFLoader().parseAsync(item.glb.slice(0), "");
    prepare(gltf.scene);
    setCharName(item.name);
    setMessage("اتفتحت — كمّل نحت.");
  };

  const removeFromGallery = async (id: string) => {
    await deleteCharacter(id);
    setGallery(await listCharacters());
  };

  const setViewPreset = (next: View) => {
    setView(next);
    const controls = controlsRef.current;
    if (!controls) return;
    const target = next === "full" ? [0, 0, 0] : next === "upper" ? [0, 0.25, 0] : [0, 0.68, 0];
    const distance = next === "full" ? 2.9 : next === "upper" ? 1.5 : 0.58;
    controls.target.set(target[0], target[1], target[2]);
    const camera = controls.object as THREE.PerspectiveCamera;
    camera.position.set(target[0], target[1], distance);
    camera.updateProjectionMatrix();
    controls.update();
  };

  const proLight = pro ? 1 : 0.55;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-sand sm:text-3xl">استوديو الشخصيات</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            ابدأ من جسم آدمي كامل، انحت بالفرشاة على الوش والجسم، ظبّط النسب، غيّر الشعر والهدوم، ونزّل GLB أو OBJ.
          </p>
        </div>
        <div className="flex gap-1.5">
          {[
            { key: "full" as View, label: "جسم كامل" },
            { key: "upper" as View, label: "نص" },
            { key: "head" as View, label: "راس" },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setViewPreset(item.key)}
              className={`mj-focus rounded-lg border px-2.5 py-1 text-[11px] transition-colors ${
                view === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="order-2 space-y-3 lg:order-1">
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">المجسم</h2>
            <div className="mt-3 grid gap-2">
              {BASES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setBaseKey(item.key)}
                  className={`mj-focus rounded-xl border px-3 py-2 text-start transition-colors ${
                    baseKey === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  <span className="block text-xs font-medium">{item.label}</span>
                  <span className="block text-[10px] text-muted">{item.note}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">الفرش</h2>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {BRUSHES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  title={item.hint}
                  onClick={() => setBrushMode(item.key)}
                  className={`mj-focus rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                    brushMode === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {[
                { key: "sculpt" as Tool, label: "نحت" },
                { key: "color" as Tool, label: "لون" },
                { key: "mask" as Tool, label: "قناع" },
                { key: "stamp" as Tool, label: "ختم" },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTool(item.key)}
                  className={`mj-focus rounded-lg border px-1 py-1.5 text-[11px] transition-colors ${
                    tool === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {tool === "mask" && (
              <div className="mt-2 space-y-2 rounded-xl border border-line bg-ink/40 p-2">
                <p className="text-[10px] leading-4 text-muted">القناع بيحمي المنطقة من الفرشة. ارسمه وبعدها انحت براحتك.</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { key: false, label: "احمِ" },
                    { key: true, label: "شيل الحماية" },
                  ].map((item) => (
                    <button
                      key={String(item.key)}
                      type="button"
                      onClick={() => {
                        setMaskErase(item.key);
                        maskEraseRef.current = item.key;
                      }}
                      className={`mj-focus rounded-lg border px-1 py-1 text-[10px] ${
                        maskErase === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    partsRef.current.forEach((part) => part.clearMask());
                    setMessage("اتمسح القناع.");
                  }}
                  className="mj-focus w-full rounded-lg border border-line bg-ink/60 px-2 py-1 text-[10px] text-muted hover:text-sand"
                >
                  امسح القناع كله
                </button>
              </div>
            )}
            {tool === "stamp" && (
              <div className="mt-2 space-y-2 rounded-xl border border-line bg-ink/40 p-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { key: "circle" as StampShape, label: "دايرة" },
                    { key: "star" as StampShape, label: "نجمة" },
                    { key: "scales" as StampShape, label: "حراشف" },
                    { key: "wrinkle" as StampShape, label: "تجاعيد" },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setStampShape(item.key)}
                      className={`mj-focus rounded-lg border px-1 py-1 text-[10px] ${
                        stampShape === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <label className="block text-[10px] text-muted">
                  عمق الختم <span className="text-sand">{stampDepth.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={stampDepth}
                    onChange={(event) => setStampDepth(Number(event.target.value))}
                    className="mj-range mt-1 w-full"
                  />
                </label>
              </div>
            )}
            <label className="mt-3 block text-[11px] text-muted">
              نصف القطر <span className="text-sand">{(radius * 100).toFixed(1)}</span>
              <input
                type="range"
                min={0.008}
                max={0.12}
                step={0.004}
                value={radius}
                onChange={(event) => setRadius(Number(event.target.value))}
                className="mj-range mt-1 w-full"
              />
            </label>
            <label className="mt-2 block text-[11px] text-muted">
              القوة <span className="text-sand">{strength.toFixed(1)}</span>
              <input
                type="range"
                min={0.1}
                max={1.8}
                step={0.1}
                value={strength}
                onChange={(event) => setStrength(Number(event.target.value))}
                className="mj-range mt-1 w-full"
              />
            </label>
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSymmetry((value) => !value)}
                className={`mj-focus rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                  symmetry ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                }`}
              >
                تماثل {symmetry ? "مفتوح" : "مقفول"}
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={undo}
                  disabled={!undoCount}
                  className="mj-focus rounded-lg border border-line bg-ink/60 px-2 py-1.5 text-[11px] text-muted transition-colors hover:text-sand disabled:opacity-40"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={!redoCount}
                  className="mj-focus rounded-lg border border-line bg-ink/60 px-2 py-1.5 text-[11px] text-muted transition-colors hover:text-sand disabled:opacity-40"
                >
                  إعادة
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="mj-focus rounded-lg border border-line bg-ink/60 px-2 py-1.5 text-[11px] text-muted transition-colors hover:text-sand"
                >
                  رجّع الأصل
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">النسب</h2>
            {[
              { key: "headSize" as const, label: "حجم الراس", min: 0.7, max: 1.4 },
              { key: "neck" as const, label: "طول الرقبة", min: -0.6, max: 0.9 },
              { key: "bodyWidth" as const, label: "عرض الجسم", min: 0.7, max: 1.35 },
              { key: "height" as const, label: "الطول", min: 0.9, max: 1.1 },
            ].map((item) => (
              <label key={item.key} className="mt-3 block text-[11px] text-muted">
                {item.label} <span className="text-sand">{proportions[item.key].toFixed(2)}</span>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={0.01}
                  value={proportions[item.key]}
                  onChange={(event) => onProportions({ ...proportions, [item.key]: Number(event.target.value) })}
                  className="mj-range mt-1 w-full"
                />
              </label>
            ))}
          </section>
        </div>

        <div className="order-1 lg:order-2">
          <div className="relative h-[540px] overflow-hidden rounded-3xl border border-line mj-studio touch-none sm:h-[680px] lg:h-[760px]">
            <Canvas
              camera={{ position: [0, 0.02, 2.9], fov: 34 }}
              gl={{ antialias: true, preserveDrawingBuffer: true }}
              dpr={[1, 2]}
              shadows
              style={{ touchAction: "none" }}
              onCreated={({ gl }) => {
                glRef.current = gl;
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 1.02;
              }}
            >
              <color attach="background" args={["#1a1e24"]} />
              <ambientLight intensity={pro ? 0.28 : 0.5} />
              <Environment resolution={pro ? 256 : 128} frames={1}>
                <Lightformer form="rect" intensity={2.4 * proLight} position={[0, 4, -5]} scale={[9, 6, 1]} />
                <Lightformer form="rect" intensity={1.2 * proLight} position={[-5, 1, 3]} scale={[5, 4, 1]} color="#e8dcc8" />
                <Lightformer form="circle" intensity={1.5 * proLight} position={[5, 2, 2]} scale={[3, 3, 1]} color="#9bae78" />
              </Environment>
              <directionalLight position={[3, 5, 4]} intensity={2.1 * proLight} castShadow shadow-mapSize={[2048, 2048]} />
              <directionalLight position={[-4, 2, -3]} intensity={0.7 * proLight} />
              <directionalLight position={[0, 2.6, -5.5]} intensity={2.2 * proLight} color="#d9e0cc" />
              <directionalLight position={[1.5, 0.6, -4]} intensity={1.1 * proLight} color="#e8dcc8" />
              <group ref={groupRef}>
                {prepared && (
                  <primitive
                    object={prepared.root}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={endStroke}
                    onPointerOut={() => {
                      cursorRef.current = { p: cursorRef.current.p, n: cursorRef.current.n, on: false };
                    }}
                  />
                )}
              </group>
              <BrushCursor state={cursorRef} radius={radius} />
              {pro && <ContactShadows position={[0, -0.82, 0]} opacity={0.55} scale={5} blur={2.6} far={3} />}
              <OrbitControls
                ref={controlsRef}
                makeDefault
                enablePan={false}
                minDistance={0.7}
                maxDistance={5}
                target={[0, 0, 0]}
                mouseButtons={{ LEFT: undefined as any, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
                touches={{ ONE: undefined as any, TWO: THREE.TOUCH.DOLLY_ROTATE }}
              />
            </Canvas>
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-ink/70 text-xs text-muted">بيجهّز المجسم…</div>
            )}
            {error && (
              <div className="absolute inset-x-4 bottom-4 rounded-xl border border-line bg-ink/90 px-3 py-2 text-[11px] text-sand">{error}</div>
            )}
            <div className="pointer-events-none absolute bottom-3 start-3 rounded-lg border border-line bg-ink/70 px-2 py-1 text-[10px] text-muted">
              اسحب على الجسم • بيمين الماوس أو بإصبعين تلف المجسم
            </div>
          </div>

          <div className="mt-3 rounded-2xl border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-sand">معرضي</h2>
              <span className="text-[10px] text-muted">{gallery.length} محفوظة في المتصفح</span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                value={charName}
                onChange={(event) => setCharName(event.target.value)}
                placeholder="اسم الشخصية"
                className="min-w-0 flex-1 rounded-lg border border-line bg-ink/60 px-3 py-2 text-xs text-sand outline-none focus:border-olive/60"
              />
              <button
                type="button"
                onClick={saveToGallery}
                className="mj-focus rounded-lg bg-olive px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-oliveSoft"
              >
                احفظ
              </button>
            </div>
            {gallery.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
                {gallery.map((item) => (
                  <div key={item.id} className="overflow-hidden rounded-xl border border-line bg-ink/60">
                    {item.thumb ? (
                      <img src={item.thumb} alt={item.name} className="h-20 w-full object-cover" />
                    ) : (
                      <div className="h-20 w-full bg-surface2" />
                    )}
                    <div className="px-1.5 py-1">
                      <p className="truncate text-[10px] text-sand">{item.name}</p>
                      <div className="mt-1 flex gap-1">
                        <button
                          type="button"
                          onClick={() => loadFromGallery(item.id)}
                          className="mj-focus flex-1 rounded bg-olive/25 px-1 py-0.5 text-[10px] text-sand"
                        >
                          افتح
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromGallery(item.id)}
                          className="mj-focus rounded bg-ink px-1 py-0.5 text-[10px] text-muted"
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

              </div>

<div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">الشعر</h2>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {HAIR_STYLES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setLook({ ...look, hair: item.key })}
                  className={`mj-focus rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                    look.hair === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  onClick={() => setLook({ ...look, hairColor: color })}
                  style={{ background: color }}
                  className={`h-6 w-6 rounded-full border ${look.hairColor === color ? "border-olive ring-2 ring-olive/40" : "border-line"}`}
                />
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">الألوان</h2>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {(Object.keys(PALETTES) as (keyof typeof PALETTES)[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPalette(key)}
                  className={`mj-focus rounded-lg border px-1 py-1.5 text-[10px] transition-colors ${
                    palette === key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {PALETTES[key].label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PALETTES[palette].colors.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  onClick={() => {
                    setPaintColor(color);
                    setTool("color");
                  }}
                  style={{ background: color }}
                  className={`h-6 w-6 rounded-full border ${paintColor === color ? "border-olive ring-2 ring-olive/40" : "border-line"}`}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <input
                type="color"
                value={paintColor}
                onChange={(event) => {
                  setPaintColor(event.target.value);
                  setTool("color");
                }}
                className="h-7 w-10 cursor-pointer rounded-lg border border-line bg-surface2"
                aria-label="لون مخصص"
              />
              <button
                type="button"
                onClick={fillAll}
                className="mj-focus rounded-lg border border-line bg-ink/60 px-2 py-1.5 text-[10px] text-muted hover:text-sand"
              >
                املأ الكل
              </button>
            </div>
            <div className="mt-3 rounded-xl border border-line bg-ink/40 p-2">
              <p className="text-[10px] text-muted">تدرج</p>
              <div className="mt-1 flex items-center gap-1.5">
                <input type="color" value={gradA} onChange={(event) => setGradA(event.target.value)} className="h-6 w-8 cursor-pointer rounded border border-line" aria-label="تدرج ١" />
                <input type="color" value={gradB} onChange={(event) => setGradB(event.target.value)} className="h-6 w-8 cursor-pointer rounded border border-line" aria-label="تدرج ٢" />
                {(["x", "y", "z"] as const).map((axis) => (
                  <button
                    key={axis}
                    type="button"
                    onClick={() => setGradAxis(axis)}
                    className={`mj-focus rounded border px-1.5 py-1 text-[10px] ${
                      gradAxis === axis ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted"
                    }`}
                  >
                    {axis}
                  </button>
                ))}
                <button type="button" onClick={applyGradient} className="mj-focus ms-auto rounded border border-olive/60 bg-olive/20 px-2 py-1 text-[10px] text-sand">
                  طبّق
                </button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1">
              {(Object.keys(MATERIALS) as MaterialKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMaterialKey(key);
                    partsRef.current.forEach((part) => part.materialPreset(key));
                  }}
                  className={`mj-focus rounded-lg border px-1 py-1.5 text-[10px] ${
                    materialKey === key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted"
                  }`}
                >
                  {MATERIALS[key].label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-4 text-muted">الألوان بتتحفظ في الهندسة نفسها، فبتطلع في GLB بعد التصدير.</p>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">الهدوم</h2>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {SHIRTS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setLook({ ...look, shirt: item.key })}
                  className={`mj-focus rounded-lg border px-1 py-1.5 text-[10px] transition-colors ${
                    look.shirt === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COLORS.map((color) => (
                <button
                  key={`s-${color}`}
                  type="button"
                  aria-label={`قميص ${color}`}
                  onClick={() => setLook({ ...look, shirtColor: color })}
                  style={{ background: color }}
                  className={`h-5 w-5 rounded-full border ${look.shirtColor === color ? "border-olive ring-2 ring-olive/40" : "border-line"}`}
                />
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {PANTS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setLook({ ...look, pants: item.key })}
                  className={`mj-focus rounded-lg border px-1 py-1.5 text-[10px] transition-colors ${
                    look.pants === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COLORS.map((color) => (
                <button
                  key={`p-${color}`}
                  type="button"
                  aria-label={`بنطلون ${color}`}
                  onClick={() => setLook({ ...look, pantsColor: color })}
                  style={{ background: color }}
                  className={`h-5 w-5 rounded-full border ${look.pantsColor === color ? "border-olive ring-2 ring-olive/40" : "border-line"}`}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted">
              <span>أحذية</span>
              <div className="flex items-center gap-1.5">
                {["#17191d", "#4a3527", "#e9e6df", "#7c8f5a"].map((color) => (
                  <button
                    key={`sh-${color}`}
                    type="button"
                    aria-label={`حذاء ${color}`}
                    onClick={() => setLook({ ...look, shoeColor: color, shoes: true })}
                    style={{ background: color }}
                    className={`h-5 w-5 rounded-full border ${look.shoeColor === color ? "border-olive ring-2 ring-olive/40" : "border-line"}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setLook({ ...look, shoes: !look.shoes })}
                  className={`mj-focus rounded-lg border px-2 py-1 text-[10px] ${
                    look.shoes ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted"
                  }`}
                >
                  {look.shoes ? "مفتوح" : "مقفول"}
                </button>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-muted">
              <span>لون البشرة</span>
              <div className="flex items-center gap-1.5">
                {["#f1d7bd", "#e8c9a8", "#c99b74", "#9a6b4b", "#6b4630"].map((color) => (
                  <button
                    key={`sk-${color}`}
                    type="button"
                    aria-label={`بشرة ${color}`}
                    onClick={() => setLook({ ...look, skinColor: color, skinOn: true })}
                    style={{ background: color }}
                    className={`h-5 w-5 rounded-full border ${look.skinOn && look.skinColor === color ? "border-olive ring-2 ring-olive/40" : "border-line"}`}
                  />
                ))}
                <button
                  type="button"
                  onClick={() => setLook({ ...look, skinOn: !look.skinOn })}
                  className={`mj-focus rounded-lg border px-2 py-1 text-[10px] ${
                    look.skinOn ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted"
                  }`}
                >
                  {look.skinOn ? "مفتوح" : "مقفول"}
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">الرندر</h2>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {[
                { key: false, label: "عادي" },
                { key: true, label: "احترافي" },
              ].map((item) => (
                <button
                  key={String(item.key)}
                  type="button"
                  onClick={() => setPro(item.key)}
                  className={`mj-focus rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                    pro === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[10px] leading-4 text-muted">الاحترافي: بيئة استوديو + ظل + خامات PBR، شغال وانت بتنحت.</p>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">التصدير</h2>
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {[
                { key: false, label: "عادي" },
                { key: true, label: "احترافي" },
              ].map((item) => (
                <button
                  key={`ex-${String(item.key)}`}
                  type="button"
                  onClick={() => setProExport(item.key)}
                  className={`mj-focus rounded-lg border px-2 py-1.5 text-[11px] transition-colors ${
                    proExport === item.key ? "border-olive/60 bg-olive/20 text-sand" : "border-line bg-ink/60 text-muted hover:text-sand"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={exportGlb}
                className="mj-focus rounded-xl bg-olive px-3 py-2.5 text-xs font-semibold text-ink transition-colors hover:bg-oliveSoft"
              >
                نزّل GLB
              </button>
              <button
                type="button"
                onClick={exportObj}
                className="mj-focus rounded-xl border border-olive/60 bg-olive/15 px-3 py-2.5 text-xs font-semibold text-sand transition-colors hover:bg-olive/25"
              >
                نزّل OBJ
              </button>
            </div>
            {message && <p className="mt-2 text-[11px] text-oliveSoft">{message}</p>}
          </section>
        </div>
    </div>
  );
}