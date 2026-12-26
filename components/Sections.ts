export type Section = { key: string; label: string; categories: string[] };

export const SECTIONS: Section[] = [
  { key: "war", label: "حرب", categories: ["weapons", "firearms"] },
  {
    key: "openworld",
    label: "عالم مفتوح",
    categories: ["nature", "rocks", "trees", "plants", "buildings", "structures", "ground cover", "grass"],
  },
  { key: "interiors", label: "داخلي", categories: ["furniture", "seating", "table", "decorative", "lighting", "shelves", "bed", "vases"] },
];
