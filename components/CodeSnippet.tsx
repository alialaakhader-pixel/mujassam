"use client";

import { useState } from "react";

type Props = { filename: string };

export default function CodeSnippet({ filename }: Props) {
  const [copied, setCopied] = useState(false);

  const code = `<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/"
  }
}
</script>

<script type="module">
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
camera.position.set(2, 1.4, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2));
const key = new THREE.DirectionalLight(0xffffff, 2.2);
key.position.set(3, 5, 2);
scene.add(key);

new GLTFLoader().load("./${filename}", (gltf) => scene.add(gltf.scene));

renderer.setAnimationLoop(() => renderer.render(scene, camera));
</script>`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-3xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-sand">كود جاهز للمبرمجين</h2>
        <button
          type="button"
          onClick={copy}
          className="mj-focus rounded-lg border border-line bg-surface2 px-3 py-1.5 text-xs text-sand/90 transition-colors hover:border-olive/50"
        >
          {copied ? "اتنسخ ✓" : "انسخ الكود"}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-muted">
        حطّ الملف <span dir="ltr" className="text-sand/80">{filename}</span> جنب صفحتك، وانسخ ده في ملف HTML. شغّال
        من غير أي مكتبة تُثبَّت ومن غير مفتاح.
      </p>
      <pre
        dir="ltr"
        className="mt-3 max-h-64 overflow-auto rounded-xl border border-line/70 bg-ink/70 p-3 text-left text-[11px] leading-5 text-sand/80"
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}
