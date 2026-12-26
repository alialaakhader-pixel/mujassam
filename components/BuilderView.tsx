"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, TransformControls, Grid, ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { saveBlob } from "@/lib/glb";

type ShapeType = "box" | "sphere" | "cylinder" | "cone";

type Shape = {
  id: string;
  type: ShapeType;
  color: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
};

const SHAPES: { type: ShapeType; label: string }[] = [
  { type: "box", label: "مكعب" },
  { type: "sphere", label: "كرة" },
  { type: "cylinder", label: "أسطوانة" },
  { type: "cone", label: "مخروط" },
];

const PALETTE = ["#7C8F5A", "#E8DCC8", "#C4703F", "#3F6CC4", "#8E5AC4", "#2F333A"];

// Pro mode raises the segment counts so curved shapes read as smooth surfaces
// instead of faceted ones, and the GLB keeps those normals when it is exported.
function Geometry({ type, pro }: { type: ShapeType; pro: boolean }) {
  if (type === "sphere") return <sphereGeometry args={[0.6, pro ? 96 : 48, pro ? 64 : 32]} />;
  if (type === "cylinder") return <cylinderGeometry args={[0.5, 0.5, 1.1, pro ? 96 : 40, 1]} />;
  if (type === "cone") return <coneGeometry args={[0.6, 1.1, pro ? 96 : 40, 1]} />;
  return <boxGeometry args={[1, 1, 1, pro ? 4 : 1, pro ? 4 : 1, pro ? 4 : 1]} />;
}

type ShapeMeshProps = {
  shape: Shape;
  pro: boolean;
  onSelect: (id: string) => void;
  register: (id: string, node: THREE.Object3D | null) => void;
};

function ShapeMesh({ shape, pro, onSelect, register }: ShapeMeshProps) {
  const handleClick = (event: any) => {
    event.stopPropagation();
    onSelect(shape.id);
  };

  const material = pro ? (
    <meshStandardMaterial color={shape.color} metalness={0.4} roughness={0.25} envMapIntensity={1.2} />
  ) : (
    <meshStandardMaterial color={shape.color} roughness={0.55} metalness={0.1} />
  );

  // Only the box gets rounded edges: a RoundedBox replaces the geometry, so a
  // sphere or cylinder has to stay a plain mesh with denser segments.
  if (pro && shape.type === "box") {
    return (
      <RoundedBox
        ref={(node: any) => register(shape.id, node)}
        args={[1, 1, 1]}
        radius={0.09}
        smoothness={5}
        position={shape.position}
        rotation={shape.rotation}
        scale={shape.scale}
        onClick={handleClick}
        castShadow
        receiveShadow
      >
        {material}
      </RoundedBox>
    );
  }

  return (
    <mesh
      ref={(node) => register(shape.id, node)}
      position={shape.position}
      rotation={shape.rotation}
      scale={shape.scale}
      onClick={handleClick}
      castShadow={pro}
      receiveShadow={pro}
    >
      <Geometry type={shape.type} pro={pro} />
      {material}
    </mesh>
  );
}

export default function BuilderView() {
  const [shapes, setShapes] = useState<Shape[]>([
    { id: "s1", type: "box", color: "#7C8F5A", position: [0, 0.5, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  ]);
  const [selected, setSelected] = useState<string | null>("s1");
  const [mode, setMode] = useState<"translate" | "rotate" | "scale">("translate");
  const [pro, setPro] = useState(false);
  const [target, setTarget] = useState<THREE.Object3D | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<Record<string, THREE.Object3D | null>>({});
  const gizmo = useRef<any>(null);

  useEffect(() => {
    setTarget(selected ? meshes.current[selected] ?? null : null);
  }, [selected, shapes.length]);

  useEffect(() => {
    const controls = gizmo.current;
    if (!controls) return;
    if (target) controls.attach(target);
    else controls.detach();
  }, [target]);

  const addShape = (type: ShapeType) => {
    const id = `s${Date.now().toString(36)}`;
    const color = PALETTE[shapes.length % PALETTE.length];
    // place new shapes on a ring around the origin so nothing ever spawns inside
    // the default cube (or inside each other)
    const angle = ((shapes.length - 1) * Math.PI) / 2;
    const radius = 1.9;
    const position: [number, number, number] = [
      Number((Math.cos(angle) * radius).toFixed(3)),
      0.5,
      Number((Math.sin(angle) * radius).toFixed(3)),
    ];
    setShapes((prev) => [
      ...prev,
      { id, type, color, position, rotation: [0, 0, 0], scale: [1, 1, 1] },
    ]);
    setSelected(id);
  };

  const updateSelected = (patch: Partial<Shape>) => {
    setShapes((prev) => prev.map((shape) => (shape.id === selected ? { ...shape, ...patch } : shape)));
  };

  const removeSelected = () => {
    if (!selected) return;
    setShapes((prev) => prev.filter((shape) => shape.id !== selected));
    delete meshes.current[selected];
    setSelected(null);
    setTarget(null);
  };

  const syncFromObject = () => {
    if (!target || !selected) return;
    updateSelected({
      position: [target.position.x, target.position.y, target.position.z],
      rotation: [target.rotation.x, target.rotation.y, target.rotation.z],
      scale: [target.scale.x, target.scale.y, target.scale.z],
    });
  };

  const exportGlb = () => {
    if (!group.current) return;
    setMessage("بنجهّز الملف…");
    const exporter = new GLTFExporter();
    exporter.parse(
      group.current,
      (result) => {
        saveBlob(new Blob([result as ArrayBuffer], { type: "model/gltf-binary" }), "mujassam-model.glb");
        setMessage("تم التحميل — mujassam-model.glb");
      },
      () => setMessage("التصدير فشل. جرّب تقلّل الأشكال."),
      { binary: true }
    );
  };

  const active = shapes.find((shape) => shape.id === selected) ?? null;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6">
      <h1 className="text-2xl font-semibold text-sand sm:text-3xl">اصنع مجسمك</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
        ضيف أشكال أساسية، حرّكها وكبّرها ولوّنها، ونزّل النتيجة GLB جاهزة. كله في المتصفح، بلا حساب وبلا سيرفر.
      </p>

      <div className="mt-6 grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">وضع الجودة</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPro(false)}
                className={`mj-focus rounded-xl border px-3 py-2 text-sm transition-colors ${
                  pro ? "border-line text-muted hover:text-sand" : "border-olive/60 bg-olive/15 text-sand"
                }`}
              >
                عادي
              </button>
              <button
                type="button"
                onClick={() => setPro(true)}
                className={`mj-focus rounded-xl border px-3 py-2 text-sm transition-colors ${
                  pro ? "border-olive/60 bg-olive/15 text-sand" : "border-line text-muted hover:text-sand"
                }`}
              >
                احترافي
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-muted">
              {pro
                ? "خامات PBR (معدن ولمعان)، حواف ناعمة، بيئة استوديو، وظل تحت المجسم — وكل ده بينزل مع الـGLB."
                : "خامات بسيطة وإضاءة عادية. بدّل لـ«احترافي» تشوف الفرق."}
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">أضف شكل</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {SHAPES.map((shape) => (
                <button
                  key={shape.type}
                  type="button"
                  onClick={() => addShape(shape.type)}
                  className="mj-focus rounded-xl border border-line bg-surface2 px-3 py-2 text-sm text-sand/90 transition-colors hover:border-olive/50"
                >
                  {shape.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">الشكل المحدد</h2>
            {active ? (
              <div className="mt-3 space-y-3">
                <div>
                  <span className="text-[11px] text-muted">اللون</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PALETTE.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => updateSelected({ color })}
                        aria-label={color}
                        className={`mj-focus h-7 w-7 rounded-lg border ${
                          active.color === color ? "border-sand" : "border-line"
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                    <input
                      type="color"
                      value={active.color}
                      onChange={(event) => updateSelected({ color: event.target.value })}
                      className="h-7 w-10 cursor-pointer rounded-lg border border-line bg-surface2"
                      aria-label="لون مخصص"
                    />
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-muted">أداة التحكم</span>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[
                      { key: "translate", label: "تحريك" },
                      { key: "rotate", label: "تدوير" },
                      { key: "scale", label: "تكبير" },
                    ].map((tool) => (
                      <button
                        key={tool.key}
                        type="button"
                        onClick={() => setMode(tool.key as typeof mode)}
                        className={`mj-focus rounded-lg border px-2 py-1.5 text-xs ${
                          mode === tool.key
                            ? "border-olive/60 bg-olive/15 text-sand"
                            : "border-line bg-surface2 text-muted hover:text-sand"
                        }`}
                      >
                        {tool.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] text-muted">
                    الارتفاع <span className="tabular-nums text-sand/70">{active.position[1].toFixed(1)}</span>
                    <input
                      type="range"
                      min={0}
                      max={4}
                      step={0.1}
                      value={active.position[1]}
                      onChange={(event) =>
                        updateSelected({ position: [active.position[0], Number(event.target.value), active.position[2]] })
                      }
                      className="mt-1 w-full accent-[#7C8F5A]"
                    />
                  </label>
                  <label className="block text-[11px] text-muted">
                    الحجم <span className="tabular-nums text-sand/70">{active.scale[0].toFixed(1)}×</span>
                    <input
                      type="range"
                      min={0.2}
                      max={3}
                      step={0.1}
                      value={active.scale[0]}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        updateSelected({ scale: [value, value, value] });
                      }}
                      className="mt-1 w-full accent-[#7C8F5A]"
                    />
                  </label>
                  <label className="block text-[11px] text-muted">
                    الدوران <span className="tabular-nums text-sand/70">{Math.round((active.rotation[1] * 180) / Math.PI)}°</span>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={5}
                      value={Math.round((active.rotation[1] * 180) / Math.PI)}
                      onChange={(event) =>
                        updateSelected({
                          rotation: [active.rotation[0], (Number(event.target.value) * Math.PI) / 180, active.rotation[2]],
                        })
                      }
                      className="mt-1 w-full accent-[#7C8F5A]"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={removeSelected}
                  className="mj-focus w-full rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200/90 hover:bg-red-500/20"
                >
                  احذف الشكل
                </button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted">اختار شكل من المشهد أو ضيف شكل جديد.</p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-sm font-medium text-sand">التصدير</h2>
            <p className="mt-1 text-[11px] text-muted">{shapes.length} شكل في المشهد</p>
            <button
              type="button"
              onClick={exportGlb}
              className="mj-focus mt-3 w-full rounded-xl bg-olive px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-oliveSoft"
            >
              نزّل GLB
            </button>
            {message && <p className="mt-2 text-[11px] text-oliveSoft">{message}</p>}
          </div>
        </div>

        <div className="relative min-h-[420px] overflow-hidden rounded-3xl border border-line mj-studio">
          <Canvas
            camera={{ position: [3, 2.4, 3.6], fov: 45 }}
            gl={{ antialias: true }}
            shadows={pro}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping;
              gl.toneMappingExposure = pro ? 1.05 : 1;
            }}
          >
            {pro ? (
              <>
                <ambientLight intensity={0.25} />
                <Environment resolution={256} frames={1}>
                  <Lightformer form="rect" intensity={2.4} position={[0, 5, -6]} scale={[10, 6, 1]} />
                  <Lightformer form="rect" intensity={1.1} position={[-6, 2, 4]} scale={[6, 4, 1]} color="#e8dcc8" />
                  <Lightformer form="circle" intensity={1.6} position={[6, 4, 2]} scale={[4, 4, 1]} color="#9bae78" />
                </Environment>
                <ContactShadows position={[0, 0.002, 0]} opacity={0.6} scale={14} blur={2.2} far={5} resolution={1024} color="#000000" />
              </>
            ) : (
              <>
                <ambientLight intensity={0.6} />
                <hemisphereLight args={["#dfe6d5", "#191c15", 0.6]} />
                <directionalLight position={[4, 7, 5]} intensity={1.8} />
                <directionalLight position={[-5, 3, -4]} intensity={0.6} />
              </>
            )}
            <Grid args={[20, 20]} cellColor="#22262d" sectionColor="#2f3540" infiniteGrid fadeDistance={26} position={[0, 0, 0]} />
            <group ref={group}>
              {/* the pro light rig lives inside the exported group so the GLB ships
                  with real lights (KHR_lights_punctual), not just the shapes */}
              {pro && (
                <>
                  <directionalLight name="key" position={[4, 7, 5]} intensity={2.4} castShadow shadow-mapSize={[2048, 2048]} />
                  <directionalLight name="fill" position={[-5, 3, -4]} intensity={0.7} />
                  <directionalLight name="rim" position={[0, 2, -6]} intensity={0.5} color="#cfd8c0" />
                </>
              )}
              {shapes.map((shape) => (
                <ShapeMesh
                  key={shape.id}
                  shape={shape}
                  pro={pro}
                  onSelect={setSelected}
                  register={(id, node) => {
                    meshes.current[id] = node;
                  }}
                />
              ))}
            </group>
            <TransformControls ref={gizmo} mode={mode} onMouseUp={syncFromObject} />
            <OrbitControls makeDefault enablePan={false} minDistance={2} maxDistance={14} />
          </Canvas>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent px-3 py-2 text-[11px] text-muted">
            اضغط على أي شكل لتحديده، واستخدم المقابض للتحريك والتدوير والتكبير.
          </div>
        </div>
      </div>
    </div>
  );
}
