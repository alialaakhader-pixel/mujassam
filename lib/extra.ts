// Extra free models from sources outside Poly Haven.
// Every entry lists the licence read from the source repository's LICENSE file.
// CC0 = public domain. CC-BY 4.0 = free for commercial use with credit.

const KH = "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models";
const THREE = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf";

export type ClipInfo = { name: string; label: string };

export type ExtraModel = {
  id: string;
  name: string;
  arName: string;
  category: string;
  categoryKey: string;
  tags: string[];
  thumb?: string;
  glb: string;
  license: "CC0" | "CC-BY 4.0";
  author: string;
  source: string;
  sourceUrl: string;
  clips?: ClipInfo[];
  sizeMB: number;
  description: string;
};

export const EXTRA_MODELS: ExtraModel[] = [
  {
    id: "Fox",
    name: "Fox",
    arName: "ثعلب متحرك",
    category: "مخلوقات",
    categoryKey: "creatures",
    tags: ["fox", "animal", "creature", "rigged", "animated", "ثعلب", "حيوان", "متحرك"],
    thumb: "/extra/Fox.jpg",
    glb: `${KH}/Fox/glTF-Binary/Fox.glb`,
    license: "CC0",
    author: "PixelMash",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox",
    clips: [
      { name: "Survey", label: "وقوف" },
      { name: "Walk", label: "مشي" },
      { name: "Run", label: "جري" },
    ],
    sizeMB: 0.2,
    description: "ثعلب مجهّز بهيكل عظمي وثلاث حركات جاهزة: وقوف، مشي، جري.",
  },
  {
    id: "RobotExpressive",
    name: "Robot Expressive",
    arName: "روبوت متحرك",
    category: "شخصيات",
    categoryKey: "characters",
    tags: ["robot", "character", "rigged", "animated", "روبوت", "شخصية", "متحرك"],
    glb: `${THREE}/RobotExpressive/RobotExpressive.glb`,
    license: "CC0",
    author: "Tomás Laulhé — تعديل Don McCurdy",
    source: "three.js",
    sourceUrl: "https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive",
    clips: [
      { name: "Idle", label: "وقوف" },
      { name: "Walking", label: "مشي" },
      { name: "Running", label: "جري" },
    ],
    sizeMB: 0.4,
    description: "روبوت تعبيري بأربعتاشر حركة، منها الوقوف والمشي والجري.",
  },
  {
    id: "CesiumMan",
    name: "Cesium Man",
    arName: "رجل يمشي",
    category: "شخصيات",
    categoryKey: "characters",
    tags: ["man", "human", "walk", "rigged", "animated", "رجل", "إنسان", "مشي", "متحرك"],
    glb: `${KH}/CesiumMan/glTF-Binary/CesiumMan.glb`,
    license: "CC-BY 4.0",
    author: "Cesium",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan",
    clips: [{ name: "__first", label: "مشي" }],
    sizeMB: 0.4,
    description: "شخصية رجل بهيكل عظمي وحركة مشي، مناسبة كأساس لشخصيات الألعاب.",
  },
  {
    id: "RiggedFigure",
    name: "Rigged Figure",
    arName: "مجسم آدمي متحرك",
    category: "شخصيات",
    categoryKey: "characters",
    tags: ["figure", "human", "rigged", "animated", "آدمي", "شخصية", "متحرك"],
    glb: `${KH}/RiggedFigure/glTF-Binary/RiggedFigure.glb`,
    license: "CC-BY 4.0",
    author: "Cesium",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/RiggedFigure",
    clips: [{ name: "__first", label: "حركة" }],
    sizeMB: 0.05,
    description: "هيكل آدمي بسيط بحركة واحدة، خفيف جدًا ومناسب للتجارب.",
  },
  {
    id: "ToyCar",
    name: "Toy Car",
    arName: "عربية لعبة",
    category: "مركبات",
    categoryKey: "vehicles",
    tags: ["car", "toy", "vehicle", "عربية", "سيارة", "مركبة"],
    thumb: "/extra/ToyCar.jpg",
    glb: `${KH}/ToyCar/glTF-Binary/ToyCar.glb`,
    license: "CC0",
    author: "Khronos Group",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ToyCar",
    sizeMB: 5.2,
    description: "عربية لعبة بخامات PBR كاملة، جاهزة للعرض في اللعبة.",
  },
  {
    id: "BoomBox",
    name: "Boom Box",
    arName: "راديو محمول",
    category: "إلكترونيات",
    categoryKey: "electronics",
    tags: ["radio", "boombox", "audio", "electronics", "راديو", "إلكترونيات"],
    thumb: "/extra/BoomBox.jpg",
    glb: `${KH}/BoomBox/glTF-Binary/BoomBox.glb`,
    license: "CC0",
    author: "Microsoft",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/BoomBox",
    sizeMB: 10.1,
    description: "راديو محمول بخامات واقعية، مناسب لديكور مشهد أو غرفة.",
  },
  {
    id: "Lantern",
    name: "Lantern",
    arName: "فانوس معدني",
    category: "إضاءة",
    categoryKey: "lighting",
    tags: ["lantern", "lamp", "light", "فانوس", "إضاءة", "مصباح"],
    thumb: "/extra/Lantern.jpg",
    glb: `${KH}/Lantern/glTF-Binary/Lantern.glb`,
    license: "CC0",
    author: "Microsoft",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Lantern",
    sizeMB: 9.1,
    description: "فانوس معدني بخامات كاملة، ينفع لمشاهد الرعب والليل.",
  },
  {
    id: "AntiqueCamera",
    name: "Antique Camera",
    arName: "كاميرا قديمة",
    category: "مقتنيات",
    categoryKey: "props",
    tags: ["camera", "antique", "vintage", "كاميرا", "قديمة", "مقتنيات"],
    thumb: "/extra/AntiqueCamera.jpg",
    glb: `${KH}/AntiqueCamera/glTF-Binary/AntiqueCamera.glb`,
    license: "CC0",
    author: "UX3D",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/AntiqueCamera",
    sizeMB: 16.7,
    description: "كاميرا قديمة بتفاصيل دقيقة، قطعة ديكور جاهزة.",
  },
  {
    id: "WaterBottle",
    name: "Water Bottle",
    arName: "زجاجة مياه",
    category: "مقتنيات",
    categoryKey: "props",
    tags: ["bottle", "water", "زجاجة", "مياه", "مقتنيات"],
    thumb: "/extra/WaterBottle.jpg",
    glb: `${KH}/WaterBottle/glTF-Binary/WaterBottle.glb`,
    license: "CC0",
    author: "Microsoft",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/WaterBottle",
    sizeMB: 8.5,
    description: "زجاجة مياه بخامة زجاج واقعية.",
  },
  {
    id: "Avocado",
    name: "Avocado",
    arName: "أفوكادو",
    category: "طعام",
    categoryKey: "food",
    tags: ["avocado", "food", "fruit", "أفوكادو", "طعام", "فاكهة"],
    thumb: "/extra/Avocado.jpg",
    glb: `${KH}/Avocado/glTF-Binary/Avocado.glb`,
    license: "CC0",
    author: "Microsoft",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Avocado",
    sizeMB: 7.7,
    description: "أفوكادو بخامات واقعية، مناسب لمشهد مطبخ أو سوق.",
  },
  {
    id: "Corset",
    name: "Corset",
    arName: "كورسيه",
    category: "ملابس",
    categoryKey: "clothing",
    tags: ["corset", "clothes", "كورسيه", "ملابس"],
    thumb: "/extra/Corset.jpg",
    glb: `${KH}/Corset/glTF-Binary/Corset.glb`,
    license: "CC0",
    author: "Microsoft",
    source: "Khronos glTF",
    sourceUrl: "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Corset",
    sizeMB: 12.9,
    description: "كورسيه بخامة قماش دقيقة، قطعة ملابس جاهزة.",
  },
];

export const EXTRA_BY_ID: Record<string, ExtraModel> = Object.fromEntries(
  EXTRA_MODELS.map((model) => [model.id, model])
);

export const ANIMATED = EXTRA_MODELS.filter((model) => model.clips && model.clips.length > 0);

export const EXTRA_CATEGORIES: { key: string; label: string }[] = [
  { key: "creatures", label: "مخلوقات" },
  { key: "characters", label: "شخصيات" },
  { key: "vehicles", label: "مركبات" },
  { key: "electronics", label: "إلكترونيات" },
  { key: "lighting", label: "إضاءة" },
  { key: "food", label: "طعام" },
  { key: "clothing", label: "ملابس" },
  { key: "props", label: "مقتنيات" },
];

export function matchesExtra(model: ExtraModel, englishQuery: string): boolean {
  const tokens = englishQuery.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const haystack = [model.id, model.name, model.arName, model.category, ...model.tags]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}
