import type { AttractionInput } from "@/lib/db";

const MAX_ATTRACTIONS = 30;
const LIMITS = { name: 120, category: 60, description: 1000, image: 500, openingHours: 60 } as const;
type TextField = keyof typeof LIMITS;

/** Validates the DTW list sent with a destination form; keeps the given order. */
export function parseAttractions(input: unknown): { data?: AttractionInput[]; error?: string } {
  if (!Array.isArray(input)) return { error: "Format daftar DTW tidak valid." };
  if (input.length > MAX_ATTRACTIONS) return { error: `Maksimal ${MAX_ATTRACTIONS} DTW untuk satu destinasi.` };

  const data: AttractionInput[] = [];
  for (const [index, raw] of input.entries()) {
    const item = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const text = (key: TextField) => (typeof item[key] === "string" ? (item[key] as string).trim() : "");
    const row = {
      name: text("name"),
      category: text("category"),
      description: text("description"),
      image: text("image"),
      openingHours: text("openingHours"),
      ticketPrice: Number(item.ticketPrice ?? 0),
    };
    const label = `DTW ke-${index + 1}`;

    if (!row.name) return { error: `${label}: nama DTW wajib diisi.` };
    for (const [key, max] of Object.entries(LIMITS) as [TextField, number][]) {
      if (row[key].length > max) return { error: `${label}: isian terlalu panjang (maksimal ${max} karakter).` };
    }
    // https URL or a path on this site (e.g. /images/...), never protocol-relative.
    if (row.image && !/^(https:\/\/\S+|\/(?!\/)\S*)$/.test(row.image)) {
      return { error: `${label}: URL foto harus diawali https:// atau / (file di website ini).` };
    }
    if (!Number.isFinite(row.ticketPrice) || row.ticketPrice < 0 || row.ticketPrice > 100_000_000) {
      return { error: `${label}: harga tiket tidak valid.` };
    }
    data.push(row);
  }
  return { data };
}
