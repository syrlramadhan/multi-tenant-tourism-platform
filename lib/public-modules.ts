import type { UserData } from "./db/mock-data";

export const PUBLIC_MODULES = [
  { section: "destinasi", slug: "destinasi", label: "Destinasi", feature: "destinations", image: "/images/seed/pulau-1.webp", heroDescription: "Kawasan wisata, panorama alam, dan daya tarik yang membuat setiap perjalanan berkesan." },
  { section: "akomodasi", slug: "akomodasi", label: "Akomodasi", feature: "accommodations", image: "/images/seed/hotel-1.webp", heroDescription: "Pilihan penginapan, resor, dan tempat beristirahat di sepanjang perjalanan Anda." },
  { section: "fashion", slug: "fashion", label: "Fashion", feature: "fashion", image: "/images/seed/batik-1.webp", heroDescription: "Busana, kain tradisional, dan cenderamata dengan karakter khas daerah." },
  { section: "kendaraan", slug: "transportasi", label: "Transportasi", feature: "vehicles", image: "/images/seed/mpv-1.webp", heroDescription: "Kendaraan dan transportasi wisata untuk menjangkau tujuan berikutnya." },
  { section: "kuliner", slug: "kuliner", label: "Kuliner", feature: "culinary", image: "/images/seed/seafood-1.webp", heroDescription: "Cita rasa lokal, sajian khas, dan tempat makan yang melengkapi perjalanan." },
  { section: "tour-guides", slug: "tour-guides", label: "Tour Guide", feature: "tour_guides", image: "/images/seed/wanita-1.webp", heroImage: "/images/seed/bukit-1.webp", heroDescription: "Pemandu dan tim lokal dengan pengetahuan, pengalaman, dan cerita dari setiap destinasi." },
  { section: "umkm", slug: "umkm", label: "UMKM", feature: "groceries", image: "/images/seed/tas-1.webp", heroDescription: "Usaha lokal, kerajinan, dan produk pilihan dari masyarakat di sekitar destinasi." },
  { section: "dokumentasi", slug: "dokumentasi", label: "Dokumentasi", feature: "documentations", image: "/images/seed/budaya-1.webp", heroDescription: "Momen perjalanan, kegiatan, dan cerita wisata yang tersimpan dalam foto dan media." },
  { section: "dosen", slug: "dosen", label: "Dosen", feature: null, image: "/images/seed/wanita-2.webp", heroImage: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1600&q=80", heroDescription: "Dosen pendamping, bidang keahlian, dan jejaring akademik di balik perjalanan wisata." },
] as const;

export type PublicSection = (typeof PUBLIC_MODULES)[number]["section"];

export function getSpreadsheetGuideUsers(users: readonly UserData[], tenantId: string): UserData[] {
  return users.filter((user) =>
    /^user-\d{5,20}$/.test(user.id) &&
    !user.isSuperadmin &&
    user.status === "ACTIVE" &&
    user.tenantMemberships.some((membership) => membership.tenantId === tenantId)
  );
}