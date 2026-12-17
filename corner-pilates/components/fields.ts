// Ölçüm çizelgesi alanları (ekran görüntüsündeki sırayla)
export const MEASURE_FIELDS = [
  { key: "weight_kg", label: "Kilo", unit: "kg" },
  { key: "chest_cm", label: "Göğüs", unit: "cm" },
  { key: "waist_cm", label: "Bel", unit: "cm" },
  { key: "hip_cm", label: "Kalça", unit: "cm" },
  { key: "basen_cm", label: "Basen", unit: "cm" },
  { key: "thigh_r_cm", label: "Sağ Bacak", unit: "cm" },
  { key: "thigh_l_cm", label: "Sol Bacak", unit: "cm" },
  { key: "arm_r_cm", label: "Sağ Kol", unit: "cm" },
  { key: "arm_l_cm", label: "Sol Kol", unit: "cm" },
] as const;
export type MeasureKey = (typeof MEASURE_FIELDS)[number]["key"];
export const CM_KEYS = MEASURE_FIELDS.filter((f) => f.unit === "cm").map((f) => f.key);
