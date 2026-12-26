import * as THREE from "three";

// Landmarks on a standing human body, taken from its own bounding box: a figure
// is about 7.5 heads tall, so the chin sits at 86% of the height and the
// hairline just under the crown. Every shader region below reads these, so a
// tall or short base still gets a shirt that ends at the hips and hair that
// starts at the hairline.
export type BodyMetrics = {
  bottomY: number;
  topY: number;
  height: number;
  chinY: number;
  hairlineY: number;
  shoulderY: number;
  hipY: number;
  kneeY: number;
  ankleY: number;
  centerX: number;
  centerZ: number;
  headR: number;
  torsoHalf: number;
};

export function measureBody(box: THREE.Box3): BodyMetrics {
  const size = box.getSize(new THREE.Vector3());
  const h = Math.max(size.y, 0.001);
  const bottomY = box.min.y;
  return {
    bottomY,
    topY: box.max.y,
    height: h,
    chinY: bottomY + h * 0.865,
    hairlineY: bottomY + h * 0.928,
    shoulderY: bottomY + h * 0.815,
    hipY: bottomY + h * 0.52,
    kneeY: bottomY + h * 0.285,
    ankleY: bottomY + h * 0.055,
    centerX: (box.min.x + box.max.x) / 2,
    centerZ: (box.min.z + box.max.z) / 2,
    headR: h * 0.052,
    torsoHalf: h * 0.085,
  };
}

export type HairStyle = "none" | "short" | "long" | "curly";
export type ShirtStyle = "tee" | "long" | "jacket" | "none";
export type PantsStyle = "shorts" | "pants" | "none";

export type Look = {
  hair: HairStyle;
  hairColor: string;
  shirt: ShirtStyle;
  shirtColor: string;
  pants: PantsStyle;
  pantsColor: string;
  shoes: boolean;
  shoeColor: string;
  skinOn: boolean;
  skinColor: string;
};

export const DEFAULT_LOOK: Look = {
  hair: "short",
  hairColor: "#241c16",
  shirt: "tee",
  shirtColor: "#8a94a3",
  pants: "pants",
  pantsColor: "#39424f",
  shoes: true,
  shoeColor: "#17191d",
  skinOn: false,
  skinColor: "#e8c9a8",
};

export type LookUniforms = Record<string, THREE.IUniform>;

const FRAG_HEAD = `
varying vec3 vMjPos;
uniform vec3 uHairColor;
uniform float uHairOn;
uniform float uHairlineY;
uniform float uLongHair;
uniform float uCurly;
uniform float uTopY;
uniform float uBottomY;
uniform vec2 uCenter;
uniform float uHeadR;
uniform vec3 uShirtColor;
uniform float uShirtOn;
uniform float uShoulderY;
uniform float uHipY;
uniform float uSleeveLen;
uniform float uTorsoHalf;
uniform vec3 uPantsColor;
uniform float uPantsOn;
uniform float uAnkleY;
uniform float uKneeY;
uniform float uShortsOn;
uniform vec3 uShoeColor;
uniform float uShoeOn;
uniform vec3 uSkinColor;
uniform float uSkinOn;

float mjHash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

float mjNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(mjHash(i), mjHash(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(mjHash(i + vec3(0.0, 1.0, 0.0)), mjHash(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(mjHash(i + vec3(0.0, 0.0, 1.0)), mjHash(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(mjHash(i + vec3(0.0, 1.0, 1.0)), mjHash(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
`;

// Hair is painted onto the scalp instead of built as a separate shell: the mask
// follows the hairline measured from the body, jitters its own edge so it never
// reads as a straight cut, and stops at the face. Clothes reuse the same idea
// with bands, and keep the base texture's shading so folds still show.
const FRAG_BODY = `
float mjY = vMjPos.y;
float mjH = max(uTopY - uBottomY, 0.0001);
float mjDx = vMjPos.x - uCenter.x;
float mjDz = vMjPos.z - uCenter.y;
float mjRadial = length(vec2(mjDx, mjDz));

float mjJitter = (mjNoise(vMjPos * 22.0) - 0.5) * 0.020 * mjH;
float mjLine = uHairlineY + mjJitter;
float mjAbove = smoothstep(mjLine, mjLine + 0.012 * mjH, mjY);
float mjFaceFront = smoothstep(0.0, 0.32 * uHeadR, mjDz);
float mjFaceBand = 1.0 - smoothstep(mjLine + 0.004 * mjH, mjLine + 0.030 * mjH, mjY);
float mjFace = mjFaceFront * mjFaceBand;
float mjHair = mjAbove * (1.0 - mjFace);

float mjLongBand = (1.0 - smoothstep(uHairlineY, uHairlineY + 0.02 * mjH, mjY))
                 * smoothstep(uShoulderY - 0.07 * mjH, uShoulderY, mjY);
float mjBack = 1.0 - smoothstep(-0.30 * uHeadR, 0.05 * uHeadR, mjDz);
float mjLateral = 1.0 - smoothstep(0.90 * uHeadR, 1.45 * uHeadR, mjRadial);
mjHair = max(mjHair, uLongHair * mjLongBand * mjBack * mjLateral);

float mjClump = mjNoise(vMjPos * 110.0);
mjHair *= mix(1.0, 0.55 + 1.00 * mjClump, uCurly);
mjHair = clamp(mjHair, 0.0, 1.0) * uHairOn;

float mjStrand = mjNoise(vec3(vMjPos.x * 240.0, vMjPos.y * 60.0, vMjPos.z * 240.0));
vec3 mjHairColor = uHairColor * (0.66 + 0.64 * mjStrand);

float mjBelowShoulder = 1.0 - smoothstep(uShoulderY - 0.01 * mjH, uShoulderY + 0.02 * mjH, mjY);
float mjAboveHip = smoothstep(uHipY - 0.015 * mjH, uHipY + 0.02 * mjH, mjY);
float mjShirt = mjBelowShoulder * mjAboveHip;
float mjArmZone = smoothstep(uTorsoHalf * 0.92, uTorsoHalf * 1.10, abs(mjDx));
float mjBelowSleeve = 1.0 - smoothstep(uShoulderY - uSleeveLen - 0.025 * mjH, uShoulderY - uSleeveLen, mjY);
mjShirt *= 1.0 - mjArmZone * mjBelowSleeve;
mjShirt = clamp(mjShirt, 0.0, 1.0) * uShirtOn;

float mjLowBound = mix(uAnkleY, uKneeY, uShortsOn);
float mjPants = (1.0 - smoothstep(uHipY - 0.02 * mjH, uHipY + 0.02 * mjH, mjY))
              * smoothstep(mjLowBound - 0.02 * mjH, mjLowBound + 0.01 * mjH, mjY);
// الحد الجانبي بيشتغل عند الحوض بس (عشان الإيدين)، والساق تحت مبقطوعةش عشان
// مايطلعش تدرّج غامق عند الركبة.
float mjUpperLegs = smoothstep(uHipY - 0.26 * mjH, uHipY - 0.20 * mjH, mjY);
float mjPantsSide = 1.0 - mjUpperLegs * smoothstep(uTorsoHalf * 1.05, uTorsoHalf * 1.40, abs(mjDx));
mjPants = clamp(mjPants, 0.0, 1.0) * uPantsOn * mjPantsSide;

float mjShoes = (1.0 - smoothstep(uAnkleY - 0.008 * mjH, uAnkleY + 0.010 * mjH, mjY)) * uShoeOn;

vec3 mjBase = diffuseColor.rgb;
float mjLum = dot(mjBase, vec3(0.299, 0.587, 0.114));
float mjCovered = clamp(max(max(mjShirt, mjPants), mjShoes), 0.0, 1.0);
float mjSkinMask = (1.0 - mjCovered) * (1.0 - mjHair);
mjBase = mix(mjBase, mjBase * uSkinColor * 1.7, uSkinOn * mjSkinMask * 0.85);
vec3 mjShirtCloth = uShirtColor * (0.30 + 1.55 * mjLum);
mjBase = mix(mjBase, mjShirtCloth, mjShirt * 0.96);
vec3 mjPantsCloth = uPantsColor * (0.30 + 1.55 * mjLum);
mjBase = mix(mjBase, mjPantsCloth, mjPants * 0.96);
vec3 mjShoeCloth = uShoeColor * (0.35 + 1.45 * mjLum);
mjBase = mix(mjBase, mjShoeCloth, mjShoes * 0.97);
mjBase = mix(mjBase, mjHairColor, mjHair);
diffuseColor.rgb = mjBase;
`;

export function patchMaterial(material: THREE.Material, metrics: BodyMetrics): LookUniforms {
  const uniforms: LookUniforms = {
    uHairColor: { value: new THREE.Color(DEFAULT_LOOK.hairColor) },
    uHairOn: { value: 1 },
    uHairlineY: { value: metrics.hairlineY },
    uLongHair: { value: 0 },
    uCurly: { value: 0 },
    uTopY: { value: metrics.topY },
    uBottomY: { value: metrics.bottomY },
    uCenter: { value: new THREE.Vector2(metrics.centerX, metrics.centerZ) },
    uHeadR: { value: metrics.headR },
    uShirtColor: { value: new THREE.Color(DEFAULT_LOOK.shirtColor) },
    uShirtOn: { value: 1 },
    uShoulderY: { value: metrics.shoulderY },
    uHipY: { value: metrics.hipY },
    uSleeveLen: { value: metrics.height * 0.115 },
    uTorsoHalf: { value: metrics.torsoHalf },
    uPantsColor: { value: new THREE.Color(DEFAULT_LOOK.pantsColor) },
    uPantsOn: { value: 1 },
    uAnkleY: { value: metrics.ankleY },
    uKneeY: { value: metrics.kneeY },
    uShortsOn: { value: 0 },
    uShoeColor: { value: new THREE.Color(DEFAULT_LOOK.shoeColor) },
    uShoeOn: { value: 1 },
    uSkinColor: { value: new THREE.Color(DEFAULT_LOOK.skinColor) },
    uSkinOn: { value: 0 },
  };

  const standard = material as THREE.MeshStandardMaterial;
  standard.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vMjPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvMjPos = transformed;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + FRAG_HEAD)
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + FRAG_BODY);
  };
  standard.customProgramCacheKey = () => "mj-studio-look";
  standard.needsUpdate = true;
  return uniforms;
}

export function applyLook(uniforms: LookUniforms, look: Look) {
  (uniforms.uHairColor.value as THREE.Color).set(look.hairColor);
  uniforms.uHairOn.value = look.hair === "none" ? 0 : 1;
  uniforms.uLongHair.value = look.hair === "long" ? 1 : 0;
  uniforms.uCurly.value = look.hair === "curly" ? 1 : 0;
  (uniforms.uShirtColor.value as THREE.Color).set(look.shirtColor);
  uniforms.uShirtOn.value = look.shirt === "none" ? 0 : 1;
  (uniforms.uPantsColor.value as THREE.Color).set(look.pantsColor);
  uniforms.uPantsOn.value = look.pants === "none" ? 0 : 1;
  uniforms.uShortsOn.value = look.pants === "shorts" ? 1 : 0;
  uniforms.uShoeOn.value = look.shoes ? 1 : 0;
  (uniforms.uShoeColor.value as THREE.Color).set(look.shoeColor);
  (uniforms.uSkinColor.value as THREE.Color).set(look.skinColor);
  uniforms.uSkinOn.value = look.skinOn ? 1 : 0;
}

export function sleeveFor(style: ShirtStyle, metrics: BodyMetrics) {
  if (style === "tee") return metrics.height * 0.10;
  if (style === "long") return metrics.height * 0.30;
  return metrics.height * 0.32;
}
