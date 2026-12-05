export const PUBLIC_MODULES = [
  { section: "destinasi", slug: "destinasi", label: "Destinasi", feature: "destinations", image: "/images/seed/pulau-1.webp" },
  { section: "akomodasi", slug: "akomodasi", label: "Akomodasi", feature: "accommodations", image: "/images/seed/hotel-1.webp" },
  { section: "fashion", slug: "fashion", label: "Fashion", feature: "fashion", image: "/images/seed/batik-1.webp" },
  { section: "kendaraan", slug: "transportasi", label: "Transportasi", feature: "vehicles", image: "/images/seed/mpv-1.webp" },
  { section: "kuliner", slug: "kuliner", label: "Kuliner", feature: "culinary", image: "/images/seed/seafood-1.webp" },
  { section: "tour-guides", slug: "tour-guides", label: "Tour Guide", feature: "tour_guides", image: "/images/seed/wanita-1.webp" },
  { section: "umkm", slug: "umkm", label: "UMKM", feature: "groceries", image: "/images/seed/tas-1.webp" },
  { section: "dokumentasi", slug: "dokumentasi", label: "Dokumentasi", feature: "documentations", image: "/images/seed/budaya-1.webp" },
  { section: "dosen", slug: "dosen", label: "Dosen", feature: null, image: "/images/seed/wanita-2.webp" },
] as const;

export type PublicSection = (typeof PUBLIC_MODULES)[number]["section"];