export const INDONESIAN_PROVINCES = [
  "Aceh",
  "Bali",
  "Banten",
  "Bengkulu",
  "DI Yogyakarta",
  "DKI Jakarta",
  "Gorontalo",
  "Jambi",
  "Jawa Barat",
  "Jawa Tengah",
  "Jawa Timur",
  "Kalimantan Barat",
  "Kalimantan Selatan",
  "Kalimantan Tengah",
  "Kalimantan Timur",
  "Kalimantan Utara",
  "Kepulauan Bangka Belitung",
  "Kepulauan Riau",
  "Lampung",
  "Maluku",
  "Maluku Utara",
  "Nusa Tenggara Barat",
  "Nusa Tenggara Timur",
  "Papua",
  "Papua Barat",
  "Papua Barat Daya",
  "Papua Pegunungan",
  "Papua Selatan",
  "Papua Tengah",
  "Riau",
  "Sulawesi Barat",
  "Sulawesi Selatan",
  "Sulawesi Tengah",
  "Sulawesi Tenggara",
  "Sulawesi Utara",
  "Sumatera Barat",
  "Sumatera Selatan",
  "Sumatera Utara",
] as const;

type IndonesianProvince = (typeof INDONESIAN_PROVINCES)[number];

const provinceNames = new Map<string, IndonesianProvince>(INDONESIAN_PROVINCES.map((province) => [province.toLowerCase(), province]));
const aliases: Record<string, IndonesianProvince> = {
  "nanggroe aceh darussalam": "Aceh",
  "daerah istimewa aceh": "Aceh",
  "jakarta": "DKI Jakarta",
  "dk jakarta": "DKI Jakarta",
  "daerah khusus jakarta": "DKI Jakarta",
  "daerah khusus ibukota jakarta": "DKI Jakarta",
  "yogyakarta": "DI Yogyakarta",
  "diy": "DI Yogyakarta",
  "daerah istimewa yogyakarta": "DI Yogyakarta",
  "kep. bangka belitung": "Kepulauan Bangka Belitung",
  "bangka belitung": "Kepulauan Bangka Belitung",
  "kep. riau": "Kepulauan Riau",
  "kepri": "Kepulauan Riau",
  "ntb": "Nusa Tenggara Barat",
  "ntt": "Nusa Tenggara Timur",
};

export function normalizeIndonesianProvince(value: string): IndonesianProvince | undefined {
  const normalized = value.trim().toLowerCase()
    .replace(/^prov(?:insi)?\.?\s+/, "")
    .replace(/\s+/g, " ")
    .replace(/\bsumatra\b/g, "sumatera");
  return provinceNames.get(normalized) ?? (Object.hasOwn(aliases, normalized) ? aliases[normalized] : undefined);
}