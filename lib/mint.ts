// Open CC0 library (mint.gg catalog snapshot): 8,529 models with direct GLB files
// on a CORS-open CDN, plus triangle counts and dimensions per model.
// The index is served as a static JSON file and loaded once per session.

// عدد مجسمات فهرس المكتبة المفتوحة (سنابشوت catalog.json).
export const MINT_TOTAL = 8529;

export type MintModel = {
  s: string; // slug
  n: string; // english name
  c: string; // category key
  u: string; // glb url
  t: number; // triangles
  b: number; // bytes
  d: number[]; // dimensions in meters
};

export const MINT_CATEGORIES: Record<string, string> = {
  characters: "شخصيات",
  buildings: "مباني",
  cars: "عربيات",
  "medical-science": "طب وعلم",
  "wild-animals": "حيوانات برية",
  sports: "رياضة",
  clothing: "هدوم",
  plants: "نبات",
  dinosaurs: "ديناصورات",
  "fruits-vegetables": "فواكه وخضار",
  "sea-life": "كائنات بحرية",
  christmas: "كريسماس",
  trees: "شجر",
  aircraft: "طيارات",
  furniture: "أثاث",
  pets: "حيوانات أليفة",
  music: "آلات موسيقية",
  "garden-outdoor": "حدائق وخارجي",
  food: "أكل",
  "office-school": "مكتب ومدرسة",
  boats: "مراكب",
  electronics: "إلكترونيات",
  "farm-animals": "حيوانات مزرعة",
  toys: "ألعاب",
  "street-props": "عناصر شارع",
  birds: "طيور",
  "medieval-fantasy": "عصور وسطى وخيال",
  "trains-transit": "قطر ومواصلات",
  construction: "بناء",
  "halloween-seasonal": "هالوين",
  space: "فضاء",
  tools: "عدد وأدوات",
  kitchen: "مطبخ",
  "rocks-nature": "صخر وطبيعة",
  "bathroom-home": "حمام",
  "sci-fi": "خيال علمي",
  insects: "حشرات",
  camping: "تخييم",
};

export function mintCategoryName(key: string) {
  return MINT_CATEGORIES[key] ?? key;
}

export function mintThumb(slug: string) {
  return `https://mint.gg/free-3d-models/${slug}.webp`;
}

export function mintId(model: MintModel) {
  return `mint-${model.s}`;
}

export function mintMb(bytes: number) {
  if (!bytes) return "—";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} م.ب` : `${Math.round(bytes / 1024)} ك.ب`;
}

let cache: MintModel[] | null = null;
let pending: Promise<MintModel[]> | null = null;

export function loadMint(): Promise<MintModel[]> {
  if (cache) return Promise.resolve(cache);
  if (pending) return pending;
  pending = fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/data/mint.json`)
    .then((response) => {
      if (!response.ok) throw new Error("mint index " + response.status);
      return response.json() as Promise<MintModel[]>;
    })
    .then((rows) => {
      cache = rows;
      pending = null;
      return rows;
    })
    .catch((error) => {
      pending = null;
      throw error;
    });
  return pending;
}

// Arabic query words that should hit a category even when the english name
// never contains them.
const CATEGORY_QUERY: Record<string, string> = {
  كرسي: "furniture",
  كنبة: "furniture",
  سرير: "furniture",
  طاولة: "furniture",
  دولاب: "furniture",
  بيت: "buildings",
  مبنى: "buildings",
  عمارة: "buildings",
  عربية: "cars",
  سيارة: "cars",
  طيارة: "aircraft",
  مركب: "boats",
  قطر: "trains-transit",
  شجرة: "trees",
  نبات: "plants",
  وردة: "plants",
  صخر: "rocks-nature",
  حجر: "rocks-nature",
  كلب: "pets",
  قط: "pets",
  حصان: "farm-animals",
  سمكة: "sea-life",
  طير: "birds",
  ديناصور: "dinosaurs",
  روبوت: "characters",
  شخصية: "characters",
  سلاح: "medieval-fantasy",
  سيف: "medieval-fantasy",
  مركبة: "space",
  صاروخ: "space",
  موبايل: "electronics",
  لابتوب: "electronics",
  تليفزيون: "electronics",
  مطبخ: "kitchen",
  أكل: "food",
  فاكهة: "fruits-vegetables",
  خضار: "fruits-vegetables",
  أداة: "tools",
  شاكوش: "tools",
  لعبة: "toys",
};

export function searchMint(list: MintModel[], query: string): MintModel[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  const category = CATEGORY_QUERY[q];
  const direct = list.filter(
    (model) => model.n.toLowerCase().includes(q) || model.s.includes(q) || model.c === q
  );
  if (category) {
    const extra = list.filter((model) => model.c === category);
    const seen = new Set(direct.map((model) => model.s));
    return [...direct, ...extra.filter((model) => !seen.has(model.s))];
  }
  return direct;
}
