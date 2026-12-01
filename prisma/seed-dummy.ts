// Large, varied dummy dataset for manual/QA testing, layered on top of prisma/seed.ts (all five websites, one shared theme).
// Deterministic (seeded PRNG + fixed reference date) with stable "dmy-" ids, so re-running skips existing rows.
// Run: npm run db:seed:dummy            (insert)
//      npm run db:seed:dummy -- --reset (first delete dummy rows and anything authored by dummy users)
import { PrismaClient, type Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { INITIAL_TENANTS, INITIAL_USERS } from "../lib/db/mock-data";

const prisma = new PrismaClient();

const ITEMS_PER_MODULE = 50; // per tenant, for each of the 8 content modules
const NOW = new Date("2026-11-20T09:00:00Z");
const DUMMY_PASSWORD = "password123";

// -----------------------------------------------------------------------------
// Deterministic randomness
// -----------------------------------------------------------------------------
function createRandom(seed: number) {
  // mulberry32
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = createRandom(20261121);
const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
const chance = (probability: number) => random() < probability;
const pickOne = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];

function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const pickSome = <T>(items: readonly T[], min: number, max: number) => shuffled(items).slice(0, int(min, max));

function weighted<T>(entries: readonly [T, number][]): T {
  let roll = random();
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll < 0) return value;
  }
  return entries[entries.length - 1][0];
}

/** `count` distinct "x y" combinations, e.g. prefix + name. */
function uniqueNames(first: readonly string[], second: readonly string[], count: number, join = " ") {
  const all = first.flatMap((a) => second.map((b) => `${a}${join}${b}`));
  if (all.length < count) throw new Error(`Only ${all.length} name combinations for ${count} items`);
  return shuffled(all).slice(0, count);
}

const HOUR = 3_600_000;
const addHours = (date: Date, hours: number) => new Date(date.getTime() + hours * HOUR);
const capAtNow = (date: Date) => (date > NOW ? NOW : date);
const pad = (n: number) => String(n).padStart(2, "0");
const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const roundTo = (value: number, step: number) => Math.round(value / step) * step;

const phone = () =>
  `08${pickOne(["11", "12", "13", "21", "22", "52", "53", "57", "58", "77", "78", "81", "95", "96"])}${String(
    int(0, 99_999_999)
  ).padStart(8, "0")}`;

// -----------------------------------------------------------------------------
// Images: verified Unsplash photos + CC0 / public-domain photos in public/images/seed (sources.json there)
// -----------------------------------------------------------------------------
const unsplash = (id: string, width = 800) => `https://images.unsplash.com/${id}?w=${width}&auto=format&fit=crop&q=80`;
const local = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => `/images/seed/${name}-${i + 1}.webp`);

const IMAGES = {
  beach: ["photo-1507525428034-b723cf961d3e", "photo-1519046904884-53103b34b206", "photo-1473186578172-c141e6798cf4"].map(
    (id) => unsplash(id)
  ),
  island: local("pulau", 3),
  reef: [unsplash("photo-1544551763-46a013bb70d5"), ...local("taman-laut", 3)],
  waterfall: local("air-terjun", 3),
  lake: local("danau", 2),
  tea: local("kebun-teh", 2),
  hill: local("bukit", 3),
  pine: local("hutan-pinus", 3),
  temple: [unsplash("photo-1596402184320-417e7178b2cd"), ...local("candi", 2)],
  village: local("desa-wisata", 3),
  hotel: local("hotel", 3),
  resort: [unsplash("photo-1566073771259-6a8506099945"), ...local("resor", 2)],
  villa: local("villa", 2),
  homestay: local("homestay", 2),
  glamping: [unsplash("photo-1510312305653-8ed496efae75"), ...local("glamping", 2)],
  guestHouse: local("guest-house", 2),
  seafood: [unsplash("photo-1559847844-5315695dadae"), ...local("seafood", 2)],
  grilledFish: local("ikan-bakar", 3),
  coffee: [unsplash("photo-1501339847302-ac426a4a7cbb"), ...local("kopi", 2)],
  coconut: local("kelapa-muda", 1),
  padang: local("padang", 2),
  noodles: local("bakmi", 2),
  riceMeal: local("nasi-campur", 2),
  mpv: local("mpv", 2),
  minibus: local("minibus", 2),
  bus: local("bus", 2),
  scooter: local("motor", 2),
  jeep: [unsplash("photo-1533473359331-0135ef1b58bf"), ...local("jeep", 2)],
  speedboat: local("speedboat", 2),
  pinisi: local("pinisi", 1),
  boat: local("perahu", 1),
  batik: local("batik", 4),
  weaving: local("tenun", 3),
  tshirt: local("kaos", 3),
  hat: local("topi", 2),
  bag: local("tas", 2),
  culture: local("budaya", 3),
  grocery: [unsplash("photo-1542838132-92c53300491e"), unsplash("photo-1488459716781-31db52582fe9")],
};

// Faces must match the (gendered) first names.
const PORTRAITS = {
  female: [
    ...["photo-1438761681033-6461ffad8d80", "photo-1494790108377-be9c29b29330", "photo-1534528741775-53994a69daeb"].map(
      (id) => unsplash(id, 400)
    ),
    ...local("wanita", 3),
  ],
  male: [
    "photo-1472099645785-5658abf4ff4e",
    "photo-1500648767791-00dcc994a43e",
    "photo-1506794778202-cad84cf45f1d",
    "photo-1507003211169-0a1dd7228f2d",
    "photo-1519085360753-af0119f7cbe7",
    "photo-1535713875002-d1d0cf377fde",
  ].map((id) => unsplash(id, 400)),
};

// Image choices use their own stream, so changing the pools does not reshuffle the rest of the data.
const imageRandom = createRandom(20261129);
const pickImage = (pool: readonly string[]) => pool[Math.floor(imageRandom() * pool.length)];
function pickImages(pool: readonly string[], max = 3): string[] {
  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(imageRandom() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, 1 + Math.floor(imageRandom() * Math.min(max, copy.length)));
}

// -----------------------------------------------------------------------------
// Websites: all five share one template/theme; only these profile values differ
// -----------------------------------------------------------------------------
interface SiteProfile {
  tenantId: string;
  code: string;
  emailDomain: string;
  social: string;
  extraUsers: { total: number; inactive: number; suspended: number };
}

const SITES: SiteProfile[] = [
  { tenantId: "tenant-a", code: "a", emailDomain: "wisata-a.com", social: "nusavista.id", extraUsers: { total: 25, inactive: 2, suspended: 1 } },
  { tenantId: "tenant-b", code: "b", emailDomain: "wisata-b.com", social: "3bspace.id", extraUsers: { total: 15, inactive: 1, suspended: 0 } },
  { tenantId: "tenant-c", code: "c", emailDomain: "wisata-c.com", social: "cexplorers.id", extraUsers: { total: 10, inactive: 0, suspended: 1 } },
  { tenantId: "tenant-d", code: "d", emailDomain: "wisata-d.com", social: "upwithurdream.id", extraUsers: { total: 12, inactive: 1, suspended: 0 } },
  { tenantId: "tenant-e", code: "e", emailDomain: "wisata-e.com", social: "navigaratours.id", extraUsers: { total: 8, inactive: 0, suspended: 1 } },
];

// Each kind carries its own category/blurbs/menu/images, so text and photos always match the item.
const THEME = {
  province: "Nusantara Raya",
  cities: ["Pesisir Barat", "Lembah Hijau", "Kota Pusaka", "Tanjung Harapan", "Puncak Halimun", "Sentra Kerajinan"],
  streets: ["Jl. Pariwisata", "Jl. Pantai Indah", "Jl. Raya Puncak", "Jl. Keraton", "Jl. Pasar Lama", "Jl. Merdeka"],
  coords: [-7.8, 110.4] as [number, number],
  destination: {
    // Destinations are tourism areas; `kinds` lists the DTW kinds found in each, the first one supplies the area photos.
    areas: [
      { prefix: "Kawasan Pesisir", category: "Wisata Bahari & Pesisir", kinds: ["Pantai", "Pulau", "Taman Laut", "Desa Wisata"], blurbs: [
        "Kawasan pesisir berpasir putih dengan laguna tenang, spot snorkeling, dan kampung nelayan yang ramah.",
        "Garis pantai panjang berderet pohon kelapa dengan pulau-pulau kecil di lepas pantai dan panorama matahari terbenam.",
      ] },
      { prefix: "Kepulauan", category: "Pulau & Taman Laut", kinds: ["Pulau", "Taman Laut", "Pantai"], blurbs: [
        "Gugusan pulau kecil berair toska yang dijangkau dengan perahu dari dermaga utama.",
        "Kawasan konservasi laut dengan terumbu karang sehat dan pulau-pulau berpasir putih.",
      ] },
      { prefix: "Dataran Tinggi", category: "Pegunungan & Agrowisata", kinds: ["Kebun Teh", "Bukit", "Hutan Pinus", "Air Terjun"], blurbs: [
        "Kawasan pegunungan berudara sejuk dengan kebun teh, hutan pinus, dan bukit pandang.",
        "Dataran tinggi berkabut tipis yang cocok untuk trekking, berkemah, dan menikmati matahari terbit.",
      ] },
      { prefix: "Kawasan Danau", category: "Danau & Alam Pegunungan", kinds: ["Danau", "Bukit", "Air Terjun", "Desa Wisata"], blurbs: [
        "Kawasan danau vulkanik yang dikelilingi perbukitan hijau dan desa-desa tradisional.",
        "Danau tenang berlatar pegunungan dengan dermaga kayu, air terjun, dan jalur sepeda di tepiannya.",
      ] },
      { prefix: "Taman Hutan Raya", category: "Hutan & Konservasi", kinds: ["Hutan Pinus", "Air Terjun", "Danau", "Bukit"], blurbs: [
        "Kawasan hutan lindung dengan jalur trekking, air terjun tersembunyi, dan area berkemah.",
        "Hutan konservasi yang rindang tempat wisatawan mengenal flora dan fauna khas daerah.",
      ] },
      { prefix: "Kawasan Cagar Budaya", category: "Budaya & Sejarah", kinds: ["Candi", "Sanggar Seni", "Desa Wisata"], blurbs: [
        "Kawasan bersejarah dengan situs purbakala, pertunjukan seni tradisional, dan desa yang masih menjaga adatnya.",
        "Kawasan warisan budaya yang menyimpan candi kuno, sanggar tari, dan sawah berundak di sekitarnya.",
      ] },
    ],
    names: ["Kencana", "Sekar Arum", "Mutiara", "Pelangi", "Banyu Biru", "Lembayung", "Arum Sari", "Giri Asih", "Watu Gede", "Cemara Sewu"],
    attractionKinds: [
      { prefix: "Pantai", category: "Pantai & Pesisir", images: IMAGES.beach, blurbs: [
        "Garis pantai landai berpasir putih dengan air jernih yang aman untuk berenang keluarga.",
        "Panorama matahari terbenam dari tepi pantai dengan deretan pohon kelapa yang teduh.",
      ] },
      { prefix: "Pulau", category: "Pulau Eksotis", images: IMAGES.island, blurbs: [
        "Pulau kecil berpasir putih yang dapat dicapai dengan perahu sekitar 30 menit dari dermaga.",
        "Pulau tropis berair laut toska yang tenang, cocok untuk berenang dan bersantai.",
      ] },
      { prefix: "Taman Laut", category: "Wisata Bahari & Snorkeling", images: IMAGES.reef, blurbs: [
        "Taman karang dangkal dengan ikan warna-warni dan penyu hijau, cocok untuk snorkeling pemula.",
        "Spot menyelam favorit dengan dinding karang dan jarak pandang hingga 20 meter.",
      ] },
      { prefix: "Air Terjun", category: "Air Terjun & Sungai", images: IMAGES.waterfall, blurbs: [
        "Air terjun bertingkat di tengah hutan tropis yang dicapai lewat jalur trekking ringan.",
        "Kolam alami berair jernih dan sejuk di kaki air terjun setinggi puluhan meter.",
      ] },
      { prefix: "Danau", category: "Danau & Telaga", images: IMAGES.lake, blurbs: [
        "Danau vulkanik berkabut tipis dengan dermaga kayu dan perahu dayung untuk disewa.",
        "Telaga tenang dikelilingi perbukitan hijau, indah saat matahari terbit dan terbenam.",
      ] },
      { prefix: "Kebun Teh", category: "Agrowisata", images: IMAGES.tea, blurbs: [
        "Hamparan kebun teh hijau di ketinggian 1.500 mdpl dengan udara sejuk sepanjang hari.",
        "Jalur tea walk di antara perdu teh dengan kesempatan memetik pucuk teh bersama petani.",
      ] },
      { prefix: "Bukit", category: "Pegunungan & Panorama", images: IMAGES.hill, blurbs: [
        "Puncak bukit dengan panorama matahari terbit di atas lautan awan.",
        "Gardu pandang di ketinggian dengan pemandangan lembah dan gunung di kejauhan.",
      ] },
      { prefix: "Hutan Pinus", category: "Hutan & Konservasi", images: IMAGES.pine, blurbs: [
        "Hutan pinus rindang yang cocok untuk berkemah, piknik keluarga, dan sesi foto.",
        "Jalur jalan kaki di bawah tegakan pinus yang sejuk dengan aliran sungai kecil.",
      ] },
      { prefix: "Candi", category: "Cagar Budaya & Sejarah", images: IMAGES.temple, blurbs: [
        "Kompleks candi abad ke-9 dengan relief kisah klasik yang masih terawat baik.",
        "Situs purbakala megah berlatar perbukitan dan sawah yang asri.",
      ] },
      { prefix: "Desa Wisata", category: "Desa Wisata", images: IMAGES.village, blurbs: [
        "Desa wisata dengan sawah berundak, rumah tradisional, dan keramahan warga setempat.",
        "Desa agrowisata tempat pengunjung belajar bertani, membatik, dan memasak masakan lokal.",
      ] },
      { prefix: "Sanggar Seni", category: "Seni Pertunjukan", images: IMAGES.culture, blurbs: [
        "Sanggar seni yang menggelar pertunjukan wayang orang dan tari tradisional setiap akhir pekan.",
        "Panggung seni tradisional tempat wisatawan bisa menonton pertunjukan lalu belajar menari dan menabuh gamelan.",
      ] },
    ],
    // Neutral names: any DTW kind can carry them (no "Pasir Putih" waterfalls).
    attractionNames: [
      "Watu Gede", "Cemara Sewu", "Banyu Biru", "Lembayung", "Sekar Arum", "Mutiara", "Pelangi", "Giri Asih", "Arum Sari", "Kencana",
      "Tirta Sari", "Pandan Wangi", "Sendang Sari", "Sari Asih", "Wana Asri", "Sumber Asri", "Kembang Arum", "Mekar Sari", "Sido Mulyo", "Jati Luhur",
    ],
    attractionPrices: [0, 0, 5_000, 10_000, 15_000, 20_000, 25_000, 35_000, 50_000],
    facilities: ["Area Parkir", "Toilet", "Mushola", "Warung Makan", "Spot Foto", "Gazebo", "Pemandu Lokal", "Toko Cenderamata", "Penyewaan Perlengkapan", "Akses Kursi Roda"],
    details: [
      "Waktu terbaik berkunjung adalah pagi hari sebelum kawasan ramai pengunjung.",
      "Kawasan ini dikelola kelompok sadar wisata setempat yang menjaga kebersihan lingkungan.",
      "Tersedia pemandu lokal yang siap menjelaskan sejarah dan keunikan kawasan.",
      "Akses jalan sudah beraspal dan dapat dilalui kendaraan roda empat hingga area parkir.",
    ],
  },
  accommodation: {
    kinds: [
      { kind: "Hotel", label: "Hotel Bintang 3", images: IMAGES.hotel },
      { kind: "Resort", label: "Resor", images: IMAGES.resort },
      { kind: "Villa", label: "Villa Privat", images: IMAGES.villa },
      { kind: "Homestay", label: "Homestay", images: IMAGES.homestay },
      { kind: "Glamping", label: "Glamping", images: IMAGES.glamping },
      { kind: "Guest House", label: "Guest House", images: IMAGES.guestHouse },
    ],
    names: ["Kencana", "Sekar Arum", "Puri Indah", "Griya Asri", "Nirwana", "Bintang", "Arum Sari", "Cemara", "Lembah Hijau", "Samudra"],
    facilities: ["Wi-Fi", "AC", "Sarapan", "Parkir", "Kolam Renang", "Restoran", "Antar Jemput", "Laundry", "Taman", "Resepsionis 24 Jam"],
  },
  culinary: {
    kinds: [
      { kind: "Resto Seafood", label: "Restoran Seafood", images: IMAGES.seafood, menu: ["Udang Saus Padang", "Kepiting Lada Hitam", "Cumi Goreng Tepung", "Kerang Hijau Saus Tiram", "Sup Ikan Kuah Kuning", "Ikan Bakar Rica"] },
      { kind: "Warung Ikan Bakar", label: "Warung Ikan Bakar", images: IMAGES.grilledFish, menu: ["Ikan Bakar Jimbaran", "Gurame Bakar Madu", "Nila Bakar Sambal Dabu-Dabu", "Kakap Bakar Kecap", "Plecing Kangkung", "Sambal Matah"] },
      { kind: "Kedai Kopi", label: "Kafe Kopi", images: IMAGES.coffee, menu: ["Kopi Arabika Manual Brew", "Kopi Tubruk", "Es Kopi Susu Gula Aren", "Cappuccino", "Pisang Goreng", "Roti Bakar Srikaya"] },
      { kind: "Kedai Kelapa Muda", label: "Kedai Minuman Segar", images: IMAGES.coconut, menu: ["Kelapa Muda Utuh", "Es Kelapa Jeruk", "Es Kelapa Gula Aren", "Es Campur", "Rujak Buah", "Pisang Goreng"] },
      { kind: "Rumah Makan Padang", label: "Rumah Makan Padang", images: IMAGES.padang, menu: ["Rendang Daging", "Ayam Pop", "Gulai Tunjang", "Dendeng Balado", "Gulai Nangka", "Sambal Ijo"] },
      { kind: "Warung Bakmi", label: "Warung Bakmi Jawa", images: IMAGES.noodles, menu: ["Bakmi Godhog", "Bakmi Goreng Jawa", "Nasi Goreng Magelangan", "Mi Ayam", "Capcay Kuah", "Wedang Jahe"] },
      { kind: "Warung Nasi Campur", label: "Warung Makan Tradisional", images: IMAGES.riceMeal, menu: ["Nasi Campur", "Nasi Rames", "Ayam Betutu", "Sate Lilit", "Sayur Urap", "Tempe Orek"] },
    ],
    names: ["Bu Ijah", "Pak Darto", "Mbok Sari", "Mang Ujang", "Pakde Harjo", "Simbah", "Sekar Arum", "Kencana", "Lereng", "Pesisir", "Nusantara"],
  },
  vehicle: {
    kinds: [
      { kind: "Mobil MPV", label: "Mobil MPV + Sopir", capacity: 7, minPrice: 550_000, maxPrice: 850_000, images: IMAGES.mpv },
      { kind: "Minibus", label: "Minibus 15 Kursi + Sopir", capacity: 15, minPrice: 1_100_000, maxPrice: 1_600_000, images: IMAGES.minibus },
      { kind: "Bus Pariwisata", label: "Bus Pariwisata", capacity: 35, minPrice: 2_500_000, maxPrice: 4_500_000, images: IMAGES.bus },
      { kind: "Motor Matic", label: "Sepeda Motor Matic", capacity: 2, minPrice: 75_000, maxPrice: 120_000, images: IMAGES.scooter },
      { kind: "Jeep 4x4", label: "Jeep 4x4 Offroad", capacity: 5, minPrice: 650_000, maxPrice: 1_200_000, images: IMAGES.jeep },
      { kind: "Speedboat", label: "Speedboat", capacity: 12, minPrice: 1_200_000, maxPrice: 2_500_000, images: IMAGES.speedboat },
      { kind: "Kapal Pinisi", label: "Kapal Pinisi", capacity: 20, minPrice: 3_500_000, maxPrice: 8_000_000, images: IMAGES.pinisi },
    ],
    operators: ["Nusantara Trans", "Kencana Rent", "Sekar Travel", "Bahari Trans", "Lereng Adventure", "Pusaka Tour", "Samudra Rent", "Arum Wisata", "Mandiri Trans", "Cemara Travel"],
  },
  fashion: {
    products: [
      { product: "Kain Batik", category: "Batik & Tenun", minPrice: 150_000, maxPrice: 1_200_000, images: IMAGES.batik },
      { product: "Selendang Tenun", category: "Batik & Tenun", minPrice: 125_000, maxPrice: 350_000, images: IMAGES.weaving },
      { product: "Kaos", category: "Kaos Oleh-Oleh", minPrice: 60_000, maxPrice: 120_000, images: IMAGES.tshirt },
      { product: "Topi Anyaman", category: "Aksesori", minPrice: 35_000, maxPrice: 85_000, images: IMAGES.hat },
      { product: "Tas Anyaman", category: "Tas & Dompet", minPrice: 85_000, maxPrice: 250_000, images: IMAGES.bag },
    ],
    motifs: ["Parang", "Kawung", "Mega Mendung", "Truntum", "Sekar Jagad", "Ombak", "Daun Kelapa", "Penyu", "Bunga Kamboja", "Gunungan"],
    sellers: ["Galeri Nusantara", "Sanggar Batik Pusaka", "Toko Oleh-Oleh Kencana", "Kriya Sekar Arum", "Butik Pesisir", "Tenun Lestari"],
    qualities: ["dibuat oleh pengrajin lokal", "berbahan nyaman dan tahan lama", "cocok untuk oleh-oleh khas daerah", "tersedia dalam berbagai ukuran dan warna"],
  },
  guide: {
    expertise: ["Wisata Alam & Trekking", "Sejarah & Budaya", "Snorkeling & Diving", "Kuliner Lokal", "Fotografi Wisata", "Agrowisata"],
    localLanguages: ["Bahasa Jawa", "Bahasa Sunda", "Bahasa Bali", "Bahasa Bugis"],
  },
  grocery: {
    products: ["Beras", "Minyak Goreng", "Air Mineral Galon", "Gula Pasir", "Telur", "Mi Instan", "Kopi Bubuk", "Teh", "Gas LPG 3 kg", "Bumbu Dapur", "Sayur Segar"],
  },
  documentation: {
    events: ["Festival", "Pameran", "Pekan", "Karnaval", "Parade"],
    subjects: [
      { subject: "Budaya Nusantara", images: IMAGES.culture },
      { subject: "Kuliner Nusantara", images: [...IMAGES.riceMeal, ...IMAGES.padang, ...IMAGES.seafood] },
      { subject: "Batik Nusantara", images: IMAGES.batik },
      { subject: "Bahari", images: [...IMAGES.boat, ...IMAGES.pinisi, ...IMAGES.island] },
      { subject: "Pesona Alam", images: [...IMAGES.hill, ...IMAGES.lake, ...IMAGES.village] },
    ],
  },
};

const FIRST_NAMES = ["Agus", "Budi", "Citra", "Dewi", "Eko", "Fitri", "Gilang", "Hendra", "Indah", "Joko", "Kartika", "Lestari", "Made", "Nyoman", "Oka", "Putri", "Rizky", "Sari", "Taufik", "Wayan", "Yudha", "Rina", "Bayu", "Ayu", "Dimas", "Nurul", "Fajar", "Maya", "Arif", "Wulan"];
const LAST_NAMES = ["Pratama", "Santoso", "Wijaya", "Saputra", "Lestari", "Nugroho", "Hidayat", "Kusuma", "Setiawan", "Permana", "Siregar", "Wibowo", "Rahayu", "Purnomo", "Utami", "Syahputra", "Maharani", "Firmansyah"];
const FEMALE_FIRST_NAMES = new Set(["Citra", "Dewi", "Fitri", "Indah", "Kartika", "Lestari", "Putri", "Sari", "Rina", "Ayu", "Nurul", "Maya", "Wulan"]);
const portraitFor = (fullName: string) =>
  pickImage(FEMALE_FIRST_NAMES.has(fullName.split(" ")[0]) ? PORTRAITS.female : PORTRAITS.male);
const FOREIGN_LANGUAGES = ["English", "Mandarin", "Jepang", "Belanda", "Jerman", "Prancis", "Korea", "Arab"];
const OPENING_HOURS = ["06:00 - 18:00 WIB", "07:00 - 17:00 WIB", "08:00 - 16:00 WIB", "08:00 - 21:00 WIB", "24 Jam"];
const ROOM_PRICES = ["Rp 250.000 - Rp 450.000 / malam", "Rp 400.000 - Rp 750.000 / malam", "Rp 650.000 - Rp 1.200.000 / malam", "Rp 1.000.000 - Rp 2.500.000 / malam", "Rp 1.500.000 - Rp 3.800.000 / malam"];
const MEAL_PRICES = ["Rp 10.000 - Rp 35.000", "Rp 15.000 - Rp 50.000", "Rp 25.000 - Rp 90.000", "Rp 35.000 - Rp 180.000"];
const MEAL_HOURS = ["07:00 - 21:00 WIB", "10:00 - 22:00 WIB", "16:00 - 24:00 WIB", "06:00 - 15:00 WIB", "11:00 - 23:00 WIB"];
const DOCUMENTATION_TYPES = ["Liputan Acara Tahunan", "Galeri Foto", "Video Dokumenter", "Dokumentasi Pagelaran Seni", "Rilis Media"];
const REJECTION_REASONS = [
  "Foto utama kurang tajam, mohon unggah ulang dengan resolusi lebih tinggi.",
  "Deskripsi terlalu singkat, tambahkan informasi fasilitas dan akses lokasi.",
  "Nomor WhatsApp pengelola belum terverifikasi.",
  "Harga belum sesuai dengan daftar tarif resmi terbaru.",
  "Mohon lengkapi jam operasional dan alamat lengkap.",
];

const MODULES = {
  destinations: { prefix: "dest", label: "destinasi", entity: "Destination" },
  accommodations: { prefix: "accom", label: "akomodasi", entity: "Accommodation" },
  culinary: { prefix: "cul", label: "kuliner", entity: "Culinary" },
  vehicles: { prefix: "veh", label: "layanan kendaraan", entity: "Vehicle" },
  fashion: { prefix: "fash", label: "produk fashion", entity: "Fashion" },
  tour_guides: { prefix: "guide", label: "profil pemandu", entity: "TourGuide" },
  groceries: { prefix: "groc", label: "toko sembako", entity: "Grocery" },
  documentations: { prefix: "doc", label: "dokumentasi", entity: "Documentation" },
} as const;
type ModuleKey = keyof typeof MODULES;

type ContentStatus = "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED";
type Role = "WEBSITE_ADMIN" | "CONTENT_MANAGER";
type Member = { id: string; role: Role };

// Tenants without approval workflow publish directly, so they get no PENDING_REVIEW content.
const STATUS_WITH_APPROVAL: [ContentStatus, number][] = [["PUBLISHED", 0.6], ["DRAFT", 0.15], ["PENDING_REVIEW", 0.15], ["ARCHIVED", 0.1]];
const STATUS_DIRECT: [ContentStatus, number][] = [["PUBLISHED", 0.65], ["DRAFT", 0.25], ["ARCHIVED", 0.1]];

// -----------------------------------------------------------------------------
// Generation
// -----------------------------------------------------------------------------
const rows = {
  users: [] as Prisma.UserCreateManyInput[],
  memberships: [] as { userId: string; tenantId: string; role: Role; createdAt: Date }[],
  destinations: [] as Prisma.DestinationCreateManyInput[],
  attractions: [] as Prisma.AttractionCreateManyInput[],
  accommodations: [] as Prisma.AccommodationCreateManyInput[],
  culinary: [] as Prisma.CulinaryCreateManyInput[],
  vehicles: [] as Prisma.VehicleCreateManyInput[],
  fashion: [] as Prisma.FashionCreateManyInput[],
  tourGuides: [] as Prisma.TourGuideCreateManyInput[],
  groceries: [] as Prisma.GroceryCreateManyInput[],
  documentations: [] as Prisma.DocumentationCreateManyInput[],
  approvals: [] as Prisma.ContentApprovalCreateManyInput[],
  logs: [] as Omit<Prisma.ActivityLogCreateManyInput, "id">[],
};

function generateUsers(site: SiteProfile, passwordHash: string): Member[] {
  const baseMembers: Member[] = INITIAL_USERS.flatMap((u) =>
    u.tenantMemberships
      .filter((m) => m.tenantId === site.tenantId)
      .map((m) => ({ id: u.id, role: m.role as Role }))
  );
  const baseAdmin = baseMembers.find((m) => m.role === "WEBSITE_ADMIN")!;
  const { total, inactive, suspended } = site.extraUsers;
  const names = uniqueNames(FIRST_NAMES, LAST_NAMES, total);
  const active: Member[] = [...baseMembers];

  names.forEach((name, i) => {
    const id = `dmy-user-${site.code}-${pad(i + 1)}`;
    const role: Role = i === 0 ? "WEBSITE_ADMIN" : "CONTENT_MANAGER";
    const status = i >= total - inactive - suspended ? (i >= total - suspended ? "SUSPENDED" : "INACTIVE") : "ACTIVE";
    const createdAt = new Date(NOW.getTime() - int(30, 200) * 24 * HOUR);
    const email = `${slugify(name).replace("-", ".")}@${site.emailDomain}`;

    rows.users.push({
      id,
      name,
      email,
      passwordHash,
      avatarUrl: chance(0.7) ? portraitFor(name) : null,
      phone: phone(),
      status,
      createdAt,
    });
    rows.memberships.push({ userId: id, tenantId: site.tenantId, role, createdAt });
    rows.logs.push({
      tenantId: site.tenantId,
      actorUserId: baseAdmin.id,
      action: "CREATE_USER",
      entityType: "User",
      entityId: id,
      description: `Menambahkan pengguna baru: ${name} (${email}) dengan peran ${role}`,
      createdAt,
    });
    if (status === "ACTIVE") active.push({ id, role });
  });

  return active;
}

type Attribution = {
  status: ContentStatus;
  createdById: string;
  updatedById: string;
  publishedById: string | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
};

function attribution(members: Member[], approvalActive: boolean): Attribution & { creator: Member; admin: Member } {
  const admins = members.filter((m) => m.role === "WEBSITE_ADMIN");
  const creator = pickOne(members);
  const admin = creator.role === "WEBSITE_ADMIN" ? creator : pickOne(admins);
  const status = weighted(approvalActive ? STATUS_WITH_APPROVAL : STATUS_DIRECT);
  const createdAt = new Date(NOW.getTime() - int(3, 180) * 24 * HOUR - int(0, 12) * HOUR);
  const wasPublished = status === "PUBLISHED" || status === "ARCHIVED";
  const publishedAt = wasPublished ? capAtNow(addHours(createdAt, int(1, 72))) : null;
  const updatedAt = capAtNow(addHours(publishedAt ?? createdAt, int(0, 240)));
  const updater = status === "ARCHIVED" || !chance(0.7) ? admin : creator;

  return {
    status,
    createdById: creator.id,
    updatedById: updater.id,
    publishedById: wasPublished ? admin.id : null,
    createdAt,
    updatedAt,
    publishedAt,
    creator,
    admin,
  };
}

/** Audit trail (and approval requests for tenants with the approval workflow) for one content item. */
function recordHistory(
  site: SiteProfile,
  approvalActive: boolean,
  moduleKey: ModuleKey,
  id: string,
  title: string,
  meta: ReturnType<typeof attribution>
) {
  const { label, entity } = MODULES[moduleKey];
  const tenantId = site.tenantId;
  const log = (actorUserId: string, action: string, description: string, createdAt: Date, entityType: string = entity) =>
    rows.logs.push({ tenantId, actorUserId, action, entityType, entityId: id, description, createdAt });

  log(meta.creator.id, "CREATE_CONTENT", `Membuat ${label} baru: ${title}`, meta.createdAt);
  if (meta.publishedAt) log(meta.admin.id, "PUBLISH_CONTENT", `Mempublikasikan ${label}: ${title}`, meta.publishedAt);
  if (meta.status === "ARCHIVED") log(meta.admin.id, "ARCHIVE_CONTENT", `Mengarsipkan ${label}: ${title}`, meta.updatedAt);

  if (!approvalActive || meta.creator.role !== "CONTENT_MANAGER") return;

  const requestedAt = addHours(meta.createdAt, 1);
  const approval = (status: "PENDING" | "APPROVED" | "REJECTED", updatedAt: Date, rejectionReason?: string) => {
    rows.approvals.push({
      id: `dmy-appr-${id.slice(4)}`,
      tenantId,
      entityType: moduleKey,
      entityId: id,
      requestedById: meta.creator.id,
      reviewedById: status === "PENDING" ? null : meta.admin.id,
      status,
      rejectionReason: rejectionReason ?? null,
      createdAt: requestedAt,
      updatedAt,
    });
    log(meta.creator.id, "REQUEST_APPROVAL", `Mengajukan persetujuan ${label}: ${title}`, requestedAt, moduleKey);
    if (status === "APPROVED") log(meta.admin.id, "APPROVE_CONTENT", `Menyetujui konten ${title}`, updatedAt, moduleKey);
    if (status === "REJECTED") {
      log(meta.admin.id, "REJECT_CONTENT", `Menolak konten ${title} (Alasan: ${rejectionReason})`, updatedAt, moduleKey);
    }
  };

  if (meta.status === "PENDING_REVIEW") approval("PENDING", requestedAt);
  else if (meta.status === "PUBLISHED" && meta.publishedAt && chance(0.6)) approval("APPROVED", meta.publishedAt);
  else if (meta.status === "DRAFT" && chance(0.4)) approval("REJECTED", meta.updatedAt, pickOne(REJECTION_REASONS));
}

function generateContent(site: SiteProfile, members: Member[], approvalActive: boolean) {
  const t = THEME;
  const city = () => pickOne(t.cities);
  const street = () => `${pickOne(t.streets)} No. ${int(1, 150)}`;
  const byPrefix = <K extends string, T extends Record<K, string>>(list: readonly T[], key: K, name: string) =>
    list.find((entry) => name.startsWith(`${entry[key]} `))!;
  const audit = (meta: Attribution) => ({
    status: meta.status,
    createdById: meta.createdById,
    updatedById: meta.updatedById,
    publishedById: meta.publishedById,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    publishedAt: meta.publishedAt,
  });
  const item = (moduleKey: ModuleKey, i: number, title: string) => {
    const id = `dmy-${MODULES[moduleKey].prefix}-${site.code}-${pad(i + 1)}`;
    const meta = attribution(members, approvalActive);
    recordHistory(site, approvalActive, moduleKey, id, title, meta);
    return { id, tenantId: site.tenantId, ...audit(meta) };
  };

  uniqueNames(t.destination.areas.map((a) => a.prefix), t.destination.names, ITEMS_PER_MODULE).forEach((name, i) => {
    const base = item("destinations", i, name);
    const area = byPrefix(t.destination.areas, "prefix", name);
    const areaName = name.slice(area.prefix.length + 1);
    const kinds = area.kinds.map((prefix) => t.destination.attractionKinds.find((k) => k.prefix === prefix)!);

    // The first DTW carries the area's name (e.g. "Pantai Kencana" in "Kawasan Pesisir Kencana"); the rest get distinct names.
    const dtwNames = [areaName, ...shuffled(t.destination.attractionNames.filter((n) => n !== areaName))];
    const imageOffset = new Map<string, number>();
    const mix = shuffled(kinds); // later DTW rotate through every kind of the area before repeating one
    const attractions = Array.from({ length: int(3, 6) }, (_, j) => {
      const kind = j === 0 ? kinds[0] : mix[(j - 1) % mix.length];
      // Same-kind DTW in one area cycle through the kind's photos instead of repeating one.
      const n = imageOffset.get(kind.prefix) ?? Math.floor(imageRandom() * kind.images.length);
      imageOffset.set(kind.prefix, n + 1);
      return { kind, name: `${kind.prefix} ${dtwNames[j]}`, image: kind.images[n % kind.images.length] };
    });

    const blurb = pickOne(area.blurbs);
    const [mainImage, ...gallery] = pickImages(kinds[0].images, kinds[0].images.length);
    const hasCoordinates = chance(0.8);
    rows.destinations.push({
      ...base,
      name,
      slug: slugify(name),
      category: area.category,
      shortDescription: blurb,
      description: `${name} — ${blurb} Kawasan ini memiliki ${attractions.length} daya tarik wisata, di antaranya ${attractions[0].name} dan ${attractions[1].name}. ${pickOne(t.destination.details)}`,
      address: street(),
      city: city(),
      province: t.province,
      latitude: hasCoordinates ? Number((t.coords[0] + (random() - 0.5) * 0.6).toFixed(5)) : null,
      longitude: hasCoordinates ? Number((t.coords[1] + (random() - 0.5) * 0.6).toFixed(5)) : null,
      ticketPrice: pickOne([0, 5_000, 10_000, 15_000, 20_000, 25_000]),
      openingHours: pickOne(OPENING_HOURS),
      facilities: pickSome(t.destination.facilities, 3, 6),
      mainImage,
      gallery: gallery.slice(0, int(0, gallery.length)),
      whatsappNumber: phone(),
      isFeatured: base.status === "PUBLISHED" && chance(0.2),
      seoTitle: chance(0.5) ? `${name} — Daya Tarik Wisata, Tiket & Fasilitas` : null,
      seoDescription: chance(0.5) ? blurb : null,
    });

    attractions.forEach(({ kind, name: attractionName, image }, j) => {
      rows.attractions.push({
        id: `${base.id.replace("dmy-dest-", "dmy-dtw-")}-${j + 1}`,
        destinationId: base.id,
        name: attractionName,
        category: kind.category,
        description: pickOne(kind.blurbs),
        image,
        ticketPrice: pickOne(t.destination.attractionPrices),
        openingHours: pickOne(OPENING_HOURS),
        sortOrder: j,
        createdAt: base.createdAt,
        updatedAt: base.updatedAt,
      });
    });
  });

  uniqueNames(
    t.accommodation.kinds.map((k) => k.kind),
    t.accommodation.names,
    ITEMS_PER_MODULE
  ).forEach((name, i) => {
    const base = item("accommodations", i, name);
    const kind = byPrefix(t.accommodation.kinds, "kind", name);
    const typeLabel = kind.label;
    const facilities = pickSome(t.accommodation.facilities, 3, 6);
    const location = city();
    rows.accommodations.push({
      ...base,
      name,
      slug: slugify(name),
      accommodationType: typeLabel,
      description: `${typeLabel} di ${location} dengan fasilitas ${facilities.slice(0, 3).join(", ")}. Cocok untuk keluarga maupun rombongan.`,
      address: street(),
      location,
      priceRange: pickOne(ROOM_PRICES),
      facilities,
      images: pickImages(kind.images),
      whatsappNumber: phone(),
      isFeatured: base.status === "PUBLISHED" && chance(0.15),
    });
  });

  uniqueNames(
    t.culinary.kinds.map((k) => k.kind),
    t.culinary.names,
    ITEMS_PER_MODULE
  ).forEach((name, i) => {
    const base = item("culinary", i, name);
    const kind = byPrefix(t.culinary.kinds, "kind", name);
    const typeLabel = kind.label;
    const menu = pickSome(kind.menu, 3, 5);
    const location = city();
    rows.culinary.push({
      ...base,
      name,
      slug: slugify(name),
      culinaryType: typeLabel,
      description: `${typeLabel} di ${location} dengan menu andalan ${menu[0]} dan ${menu[1]}.`,
      address: street(),
      location,
      menu: menu.join(", "),
      priceRange: pickOne(MEAL_PRICES),
      openingHours: pickOne(MEAL_HOURS),
      images: pickImages(kind.images),
      whatsappNumber: phone(),
      isFeatured: base.status === "PUBLISHED" && chance(0.15),
    });
  });

  uniqueNames(
    t.vehicle.kinds.map((k) => k.kind),
    t.vehicle.operators,
    ITEMS_PER_MODULE
  ).forEach((combo, i) => {
    const serviceName = `Sewa ${combo}`;
    const base = item("vehicles", i, serviceName);
    const { kind, label: typeLabel, capacity, minPrice, maxPrice, images } = byPrefix(t.vehicle.kinds, "kind", combo);
    const operator = combo.slice(kind.length + 1);
    const location = city();
    rows.vehicles.push({
      ...base,
      serviceName,
      vehicleType: typeLabel,
      description: `${typeLabel} berkapasitas ${capacity} orang dari ${operator}, siap mengantar ke berbagai destinasi di sekitar ${location}.`,
      rentalPrice: roundTo(int(minPrice, maxPrice), 25_000) || minPrice,
      capacity,
      images: pickImages(images),
      location,
      whatsappNumber: phone(),
    });
  });

  uniqueNames(
    t.fashion.products.map((p) => p.product),
    t.fashion.motifs,
    ITEMS_PER_MODULE,
    " Motif "
  ).forEach((name, i) => {
    const base = item("fashion", i, name);
    const { product, category, minPrice, maxPrice, images } = byPrefix(t.fashion.products, "product", name);
    const seller = pickOne(t.fashion.sellers);
    rows.fashion.push({
      ...base,
      name,
      slug: slugify(name),
      description: `${product} ${name.slice(product.length + 1).toLowerCase()} dari ${seller}, ${pickOne(t.fashion.qualities)}.`,
      category,
      price: roundTo(int(minPrice, maxPrice), 5_000),
      images: pickImages(images),
      sellerName: seller,
      location: city(),
      whatsappNumber: phone(),
    });
  });

  uniqueNames(FIRST_NAMES, LAST_NAMES, ITEMS_PER_MODULE).forEach((name, i) => {
    const base = item("tour_guides", i, name);
    const expertise = pickSome(t.guide.expertise, 1, 2);
    const years = int(1, 20);
    rows.tourGuides.push({
      ...base,
      name,
      profileImage: chance(0.8) ? portraitFor(name) : null,
      description: `Pemandu ${expertise[0].toLowerCase()} berpengalaman ${years} tahun di kawasan ${city()}.`,
      experienceYears: years,
      languages: ["Bahasa Indonesia", pickOne(t.guide.localLanguages), ...pickSome(FOREIGN_LANGUAGES, 0, 2)],
      expertise: expertise.join(", "),
      portfolio: chance(0.8)
        ? `Telah memandu lebih dari ${int(5, 120) * 10} wisatawan domestik dan mancanegara.${chance(0.5) ? " Bersertifikat HPI." : ""}`
        : null,
      location: city(),
      whatsappNumber: phone(),
    });
  });

  uniqueNames(
    ["Toko Sembako", "Warung", "Toko Kelontong", "Minimarket", "Kios Tani"],
    ["Berkah", "Sumber Rejeki", "Barokah", "Makmur Jaya", "Sinar Abadi", "Bu Sri", "Pak Harjo", "Sejahtera", "Rizki", "Amanah", "Maju Bersama"],
    ITEMS_PER_MODULE
  ).forEach((storeName, i) => {
    const base = item("groceries", i, storeName);
    const location = city();
    rows.groceries.push({
      ...base,
      storeName,
      description: `${storeName} di ${location} menyediakan kebutuhan harian wisatawan dan warga sekitar, buka setiap hari.`,
      products: pickSome(t.grocery.products, 4, 7).join(", "),
      address: `${street()}, ${location}`,
      images: pickImages(IMAGES.grocery),
      whatsappNumber: phone(),
    });
  });

  uniqueNames(
    t.documentation.events.flatMap((event) => t.documentation.subjects.map(({ subject }) => `${event} ${subject}`)),
    ["2024", "2025", "2026"],
    ITEMS_PER_MODULE
  ).forEach((title, i) => {
    const base = item("documentations", i, title);
    const year = Number(title.slice(-4));
    const eventDate = capAtNow(new Date(Date.UTC(year, int(0, 11), int(1, 28), int(1, 12))));
    const location = city();
    const { images } = t.documentation.subjects.find(({ subject }) => title.includes(` ${subject} `))!;
    const [mediaUrl, ...gallery] = pickImages(images, images.length);
    rows.documentations.push({
      ...base,
      title,
      description: `Dokumentasi ${title} yang berlangsung di ${location}, dihadiri warga dan wisatawan dari berbagai daerah.`,
      documentationType: pickOne(DOCUMENTATION_TYPES),
      mediaUrl,
      gallery,
      eventDate,
      location,
      socialMediaLink: chance(0.7)
        ? pickOne([`https://instagram.com/${site.social}`, `https://youtube.com/@${site.social}`, `https://tiktok.com/@${site.social}`])
        : null,
    });
  });
}

// -----------------------------------------------------------------------------
// Insert
// -----------------------------------------------------------------------------
async function resetDummyData() {
  const dummy = { startsWith: "dmy-" };
  // Rows the app wrote on behalf of dummy users reference them too, so they go as well.
  const content = { OR: [{ id: dummy }, { createdById: dummy }, { updatedById: dummy }] };
  const deleted = {
    activityLogs: (await prisma.activityLog.deleteMany({ where: { OR: [{ id: dummy }, { actorUserId: dummy }] } })).count,
    approvals: (
      await prisma.contentApproval.deleteMany({
        where: { OR: [{ id: dummy }, { requestedById: dummy }, { entityId: dummy }] },
      })
    ).count,
    attractions: (await prisma.attraction.deleteMany({ where: { destination: content } })).count,
    destinations: (await prisma.destination.deleteMany({ where: content })).count,
    accommodations: (await prisma.accommodation.deleteMany({ where: content })).count,
    culinary: (await prisma.culinary.deleteMany({ where: content })).count,
    vehicles: (await prisma.vehicle.deleteMany({ where: content })).count,
    fashion: (await prisma.fashion.deleteMany({ where: content })).count,
    tourGuides: (await prisma.tourGuide.deleteMany({ where: content })).count,
    groceries: (await prisma.grocery.deleteMany({ where: content })).count,
    documentations: (await prisma.documentation.deleteMany({ where: content })).count,
    media: (await prisma.media.deleteMany({ where: { uploadedById: dummy } })).count,
    users: (await prisma.user.deleteMany({ where: { id: dummy } })).count,
  };
  console.log("Data dummy lama dihapus:");
  console.table(deleted);
}

async function main() {
  const tenantIds = SITES.map((s) => s.tenantId);
  const [tenantCount, roles, baseUserCount] = await Promise.all([
    prisma.tenant.count({ where: { id: { in: tenantIds } } }),
    prisma.role.findMany({ select: { id: true, name: true } }),
    prisma.user.count({ where: { id: { in: INITIAL_USERS.map((u) => u.id) } } }),
  ]);
  if (tenantCount !== tenantIds.length || baseUserCount !== INITIAL_USERS.length || roles.length === 0) {
    console.error("Data dasar belum ada. Jalankan `npx prisma db seed` terlebih dahulu.");
    process.exitCode = 1;
    return;
  }
  const roleIds = new Map(roles.map((r) => [r.name, r.id]));

  if (process.argv.includes("--reset")) await resetDummyData();

  const passwordHash = bcrypt.hashSync(DUMMY_PASSWORD, 10);
  for (const site of SITES) {
    const approvalActive = INITIAL_TENANTS.find((t) => t.id === site.tenantId)!.settings.approvalActive;
    const members = generateUsers(site, passwordHash);
    generateContent(site, members, approvalActive);
  }

  // Logs get ids in chronological order so re-runs reproduce the same ids.
  const logs = rows.logs
    .map((log, i) => ({ log, i }))
    .sort((a, b) => (a.log.createdAt as Date).getTime() - (b.log.createdAt as Date).getTime() || a.i - b.i)
    .map(({ log }, i) => ({ ...log, id: `dmy-log-${String(i + 1).padStart(5, "0")}` }));

  const skip = { skipDuplicates: true } as const;
  const inserted = {
    users: (await prisma.user.createMany({ data: rows.users, ...skip })).count,
    memberships: (
      await prisma.userTenant.createMany({
        data: rows.memberships.map(({ role, ...m }) => ({ ...m, roleId: roleIds.get(role)! })),
        ...skip,
      })
    ).count,
    destinations: (await prisma.destination.createMany({ data: rows.destinations, ...skip })).count,
    attractions: (await prisma.attraction.createMany({ data: rows.attractions, ...skip })).count,
    accommodations: (await prisma.accommodation.createMany({ data: rows.accommodations, ...skip })).count,
    culinary: (await prisma.culinary.createMany({ data: rows.culinary, ...skip })).count,
    vehicles: (await prisma.vehicle.createMany({ data: rows.vehicles, ...skip })).count,
    fashion: (await prisma.fashion.createMany({ data: rows.fashion, ...skip })).count,
    tourGuides: (await prisma.tourGuide.createMany({ data: rows.tourGuides, ...skip })).count,
    groceries: (await prisma.grocery.createMany({ data: rows.groceries, ...skip })).count,
    documentations: (await prisma.documentation.createMany({ data: rows.documentations, ...skip })).count,
    approvals: (await prisma.contentApproval.createMany({ data: rows.approvals, ...skip })).count,
    activityLogs: (await prisma.activityLog.createMany({ data: logs, ...skip })).count,
  };

  console.log(`Data dummy dibuat (baris baru; yang sudah ada dilewati). Password semua user dummy: ${DUMMY_PASSWORD}`);
  console.table(
    Object.entries(inserted).map(([table, count]) => ({
      table,
      inserted: count,
      generated: table === "activityLogs" ? logs.length : rows[table as keyof typeof rows].length,
    }))
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
