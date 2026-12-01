import type { LecturerInput } from "@/lib/db";

const LIMITS: Record<keyof LecturerInput, number> = {
  name: 120,
  nidn: 30,
  position: 120,
  expertise: 200,
  email: 120,
  photoUrl: 500,
};

/** Validates the lecturer form body sent to /api/lecturers. */
export function parseLecturerInput(body: unknown): { data?: LecturerInput; error?: string } {
  const raw = (body ?? {}) as Record<string, unknown>;
  const data = Object.fromEntries(
    Object.keys(LIMITS).map((key) => [key, typeof raw[key] === "string" ? (raw[key] as string).trim() : ""])
  ) as Required<LecturerInput>;

  if (!data.name) return { error: "Nama dosen wajib diisi." };
  for (const [key, max] of Object.entries(LIMITS)) {
    if (data[key as keyof LecturerInput].length > max) return { error: `Isian terlalu panjang (maksimal ${max} karakter).` };
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    return { error: "Format email tidak valid." };
  }
  // https URL or a path on this site (e.g. /images/...), never protocol-relative.
  if (data.photoUrl && !/^(https:\/\/\S+|\/(?!\/)\S*)$/.test(data.photoUrl)) {
    return { error: "URL foto harus diawali https:// atau / (file di website ini)." };
  }
  return { data };
}
