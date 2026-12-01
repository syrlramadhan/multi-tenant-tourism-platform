// Form fields of the content modules other than destinations. The dashboard form and /api/content both use
// these definitions, so the browser and the server apply the same rules. Keep database imports out of here.
import { IMAGE_URL_PATTERN, parseImageLinks, toDirectImageUrl } from "@/lib/destination-images";

export const CONTENT_MODULE_KEYS = [
  "accommodations",
  "culinary",
  "vehicles",
  "fashion",
  "tour-guides",
  "groceries",
  "documentations",
] as const;

/** Also the folder name under /[web]/dashboard and the segment in /api/content/[module]. */
export type ContentModuleKey = (typeof CONTENT_MODULE_KEYS)[number];

export type ContentFieldType =
  | "text"
  | "textarea"
  /** Rupiah amount. */
  | "number"
  | "integer"
  /** Comma-separated in the form, string[] in the database. */
  | "list"
  /** List of photo links (string[]), edited like the destination photos. */
  | "images"
  /** A single photo link; Google Drive share links are converted. */
  | "image"
  /** Any https link (or a file on this site). */
  | "link"
  /** yyyy-mm-dd */
  | "date"
  | "phone";

export interface ContentField {
  key: string;
  label: string;
  type: ContentFieldType;
  section: "info" | "detail" | "media";
  required?: boolean;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  /** Prefilled value on the "add" form. */
  defaultValue?: string;
}

export interface ContentModule {
  key: ContentModuleKey;
  /** Key in the website's feature toggles. */
  feature: string;
  /** "Akomodasi" (page titles, buttons). */
  label: string;
  /** "akomodasi" (sentences). */
  noun: string;
  /** Activity log: entity type and the suffix of CREATE_/UPDATE_/DELETE_. */
  entityType: string;
  logAction: string;
  /** Field holding the item's name. */
  titleField: string;
  /** The table has a unique slug per website, generated from the name when the item is added. */
  hasSlug: boolean;
  fields: ContentField[];
}

const PHOTOS_HINT =
  'Foto pertama tampil di kartu halaman publik. Tekan tombol + untuk menambah link gambar lain (maksimal 10). Link Google Drive bisa dipakai jika aksesnya "Siapa saja yang memiliki link".';
const WHATSAPP: ContentField = {
  key: "whatsappNumber",
  label: "Nomor WhatsApp",
  type: "phone",
  section: "media",
  placeholder: "081234567890",
  hint: "Dipakai untuk tombol chat WhatsApp di halaman publik.",
};

export const CONTENT_MODULES: Record<ContentModuleKey, ContentModule> = {
  accommodations: {
    key: "accommodations",
    feature: "accommodations",
    label: "Akomodasi",
    noun: "akomodasi",
    entityType: "Accommodation",
    logAction: "ACCOMMODATION",
    titleField: "name",
    hasSlug: true,
    fields: [
      { key: "name", label: "Nama Akomodasi", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Misal: Resor Pantai Karang Indah" },
      { key: "accommodationType", label: "Tipe Akomodasi", type: "text", section: "info", required: true, maxLength: 60, placeholder: "Hotel, Resor, Homestay, Glamping, Vila" },
      { key: "description", label: "Deskripsi", type: "textarea", section: "info", required: true, placeholder: "Suasana, keunggulan, dan tipe kamar yang tersedia..." },
      { key: "priceRange", label: "Rentang Harga", type: "text", section: "detail", maxLength: 100, placeholder: "Rp 450.000 - Rp 1.200.000 / malam" },
      { key: "location", label: "Lokasi (Kawasan / Kota)", type: "text", section: "detail", maxLength: 120, placeholder: "Kab. Pesisir Barat" },
      { key: "address", label: "Alamat Lengkap", type: "text", section: "detail", placeholder: "Jl. Bahari No. 12" },
      { key: "facilities", label: "Fasilitas (pisahkan dengan koma)", type: "list", section: "detail", placeholder: "Kolam Renang, Wi-Fi, Sarapan, Parkir" },
      { key: "images", label: "Foto Akomodasi", type: "images", section: "media", hint: PHOTOS_HINT },
      WHATSAPP,
    ],
  },
  culinary: {
    key: "culinary",
    feature: "culinary",
    label: "Kuliner",
    noun: "kuliner",
    entityType: "Culinary",
    logAction: "CULINARY",
    titleField: "name",
    hasSlug: true,
    fields: [
      { key: "name", label: "Nama Tempat Kuliner", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Misal: Warung Ikan Bakar Pesisir" },
      { key: "culinaryType", label: "Jenis Kuliner", type: "text", section: "info", required: true, maxLength: 60, placeholder: "Seafood, Kafe, Masakan Tradisional" },
      { key: "description", label: "Deskripsi", type: "textarea", section: "info", required: true, placeholder: "Cita rasa khas, suasana, dan keunggulan tempat ini..." },
      { key: "menu", label: "Menu Unggulan", type: "textarea", section: "detail", maxLength: 1000, placeholder: "Ikan Bakar Parape, Cumi Goreng Mentega, Es Kelapa Muda" },
      { key: "priceRange", label: "Kisaran Harga", type: "text", section: "detail", maxLength: 100, placeholder: "Rp 25.000 - Rp 150.000 / orang" },
      { key: "openingHours", label: "Jam Buka", type: "text", section: "detail", maxLength: 60, placeholder: "10:00 - 22:00 WIB" },
      { key: "location", label: "Lokasi (Kawasan / Kota)", type: "text", section: "detail", maxLength: 120, placeholder: "Kab. Pesisir Barat" },
      { key: "address", label: "Alamat Lengkap", type: "text", section: "detail", placeholder: "Jl. Pelabuhan No. 3" },
      { key: "images", label: "Foto Kuliner", type: "images", section: "media", hint: PHOTOS_HINT },
      WHATSAPP,
    ],
  },
  vehicles: {
    key: "vehicles",
    feature: "vehicles",
    label: "Sewa Kendaraan",
    noun: "layanan sewa",
    entityType: "Vehicle",
    logAction: "VEHICLE",
    titleField: "serviceName",
    hasSlug: false,
    fields: [
      { key: "serviceName", label: "Nama Layanan", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Misal: Sewa Avanza Lepas Kunci" },
      { key: "vehicleType", label: "Jenis Kendaraan", type: "text", section: "info", required: true, maxLength: 60, placeholder: "Mobil, Motor, Kapal, Speedboat" },
      { key: "description", label: "Deskripsi", type: "textarea", section: "info", required: true, placeholder: "Kondisi kendaraan, termasuk sopir/BBM atau tidak, syarat sewa..." },
      { key: "rentalPrice", label: "Harga Sewa per Hari (Rp)", type: "number", section: "detail", required: true, placeholder: "350000" },
      { key: "capacity", label: "Kapasitas Penumpang", type: "integer", section: "detail", required: true, min: 1, max: 1000, defaultValue: "4" },
      { key: "location", label: "Lokasi (Kawasan / Kota)", type: "text", section: "detail", maxLength: 120, placeholder: "Kab. Pesisir Barat" },
      { key: "images", label: "Foto Kendaraan", type: "images", section: "media", hint: PHOTOS_HINT },
      WHATSAPP,
    ],
  },
  fashion: {
    key: "fashion",
    feature: "fashion",
    label: "Fashion & Souvenir",
    noun: "produk",
    entityType: "Fashion",
    logAction: "FASHION",
    titleField: "name",
    hasSlug: true,
    fields: [
      { key: "name", label: "Nama Produk", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Misal: Kain Tenun Ikat Motif Ombak" },
      { key: "category", label: "Kategori", type: "text", section: "info", required: true, maxLength: 60, placeholder: "Kain Tradisional, Kerajinan, Aksesoris" },
      { key: "description", label: "Deskripsi", type: "textarea", section: "info", required: true, placeholder: "Bahan, ukuran, proses pembuatan, dan keunikan produk..." },
      { key: "price", label: "Harga (Rp)", type: "number", section: "detail", required: true, placeholder: "150000" },
      { key: "sellerName", label: "Nama Penjual / Pengrajin", type: "text", section: "detail", maxLength: 120, placeholder: "Sanggar Tenun Bunda" },
      { key: "location", label: "Lokasi (Kawasan / Kota)", type: "text", section: "detail", maxLength: 120, placeholder: "Kab. Pesisir Barat" },
      { key: "images", label: "Foto Produk", type: "images", section: "media", hint: PHOTOS_HINT },
      WHATSAPP,
    ],
  },
  "tour-guides": {
    key: "tour-guides",
    feature: "tour_guides",
    label: "Tour Guide",
    noun: "tour guide",
    entityType: "TourGuide",
    logAction: "TOUR_GUIDE",
    titleField: "name",
    hasSlug: false,
    fields: [
      { key: "name", label: "Nama Pemandu", type: "text", section: "info", required: true, maxLength: 120, placeholder: "Nama lengkap pemandu" },
      { key: "expertise", label: "Keahlian", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Diving & Snorkeling, Sejarah & Budaya" },
      { key: "description", label: "Profil Singkat", type: "textarea", section: "info", required: true, placeholder: "Pengalaman, gaya memandu, dan rute favorit..." },
      { key: "experienceYears", label: "Pengalaman (tahun)", type: "integer", section: "detail", required: true, min: 0, max: 80, defaultValue: "1" },
      { key: "languages", label: "Bahasa (pisahkan dengan koma)", type: "list", section: "detail", placeholder: "Bahasa Indonesia, English" },
      { key: "location", label: "Area Pemanduan", type: "text", section: "detail", maxLength: 120, placeholder: "Kab. Pesisir Barat" },
      { key: "portfolio", label: "Portofolio / Pencapaian", type: "textarea", section: "detail", maxLength: 1000, placeholder: "Misal: Telah memandu lebih dari 500 wisatawan mancanegara." },
      { key: "profileImage", label: "Link Foto Profil", type: "image", section: "media", placeholder: "https://...", hint: 'Link Google Drive bisa dipakai jika aksesnya "Siapa saja yang memiliki link".' },
      WHATSAPP,
    ],
  },
  groceries: {
    key: "groceries",
    feature: "groceries",
    label: "Sembako & Pasar",
    noun: "toko",
    entityType: "Grocery",
    logAction: "GROCERY",
    titleField: "storeName",
    hasSlug: false,
    fields: [
      { key: "storeName", label: "Nama Toko / Pasar", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Misal: Toko Sembako Bahari" },
      { key: "description", label: "Deskripsi", type: "textarea", section: "info", required: true, placeholder: "Jenis toko, jam buka, layanan antar, dan lain-lain..." },
      { key: "products", label: "Produk yang Dijual", type: "textarea", section: "detail", maxLength: 1000, placeholder: "Beras, Minyak Goreng, Air Mineral, Sayuran Segar" },
      { key: "address", label: "Alamat Lengkap", type: "text", section: "detail", placeholder: "Jl. Pasar Lama No. 8" },
      { key: "images", label: "Foto Toko", type: "images", section: "media", hint: PHOTOS_HINT },
      WHATSAPP,
    ],
  },
  documentations: {
    key: "documentations",
    feature: "documentations",
    label: "Dokumentasi & Media",
    noun: "dokumentasi",
    entityType: "Documentation",
    logAction: "DOCUMENTATION",
    titleField: "title",
    hasSlug: false,
    fields: [
      { key: "title", label: "Judul", type: "text", section: "info", required: true, maxLength: 150, placeholder: "Misal: Festival Perahu Hias 2026" },
      { key: "documentationType", label: "Jenis Dokumentasi", type: "text", section: "info", required: true, maxLength: 60, placeholder: "Foto Kegiatan, Video, Liputan Acara" },
      { key: "description", label: "Deskripsi", type: "textarea", section: "info", required: true, placeholder: "Cerita singkat kegiatan yang didokumentasikan..." },
      { key: "eventDate", label: "Tanggal Kegiatan", type: "date", section: "detail" },
      { key: "location", label: "Lokasi Kegiatan", type: "text", section: "detail", maxLength: 120, placeholder: "Pantai Tanjung Karang" },
      { key: "mediaUrl", label: "Link Media Utama (Foto / Video)", type: "link", section: "media", required: true, placeholder: "https://...", hint: "Link foto atau video utama, misalnya dari Google Drive atau YouTube." },
      { key: "gallery", label: "Galeri Foto", type: "images", section: "media", hint: 'Tekan tombol + untuk menambah link gambar lain (maksimal 10). Link Google Drive bisa dipakai jika aksesnya "Siapa saja yang memiliki link".' },
      { key: "socialMediaLink", label: "Link Media Sosial", type: "link", section: "media", placeholder: "https://instagram.com/..." },
    ],
  },
};

export function getContentModule(key: string): ContentModule | undefined {
  return (CONTENT_MODULE_KEYS as readonly string[]).includes(key) ? CONTENT_MODULES[key as ContentModuleKey] : undefined;
}

export const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "item";

const DEFAULT_MAX_LENGTH: Partial<Record<ContentFieldType, number>> = {
  text: 200,
  textarea: 5000,
  image: 500,
  link: 500,
  date: 10,
  phone: 30,
};

export const fieldMaxLength = (field: ContentField) => field.maxLength ?? DEFAULT_MAX_LENGTH[field.type] ?? 200;

/** Form state: string[] for photo lists, text for everything else. */
export type ContentFormValues = Record<string, string | string[]>;

/** A stored item as values for the dashboard form. */
export function toContentFormValues(contentModule: ContentModule, item: object): ContentFormValues {
  const record = item as Record<string, unknown>;
  return Object.fromEntries(
    contentModule.fields.map((field): [string, string | string[]] => {
      const value = record[field.key];
      if (field.type === "images") return [field.key, Array.isArray(value) ? value.map(String) : []];
      if (field.type === "list") return [field.key, Array.isArray(value) ? value.join(", ") : ""];
      // Stored as a timestamp; the date input wants yyyy-mm-dd.
      if (field.type === "date") return [field.key, typeof value === "string" ? value.slice(0, 10) : ""];
      return [field.key, value == null ? "" : String(value)];
    })
  );
}

// Prices are DECIMAL(12, 2).
const MAX_AMOUNT = 9_999_999_999;
const PHONE_PATTERN = /^[0-9+\-\s().]*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_LIST_ITEMS = 30;

/**
 * Validates a submitted form against the module's fields and returns the values to store
 * (every field; blank optional ones become "", 0 or []).
 */
export function parseContentInput(
  contentModule: ContentModule,
  body: Record<string, unknown>
): { data?: Record<string, unknown>; error?: string } {
  const data: Record<string, unknown> = {};

  for (const field of contentModule.fields) {
    const raw = body[field.key];

    if (field.type === "images") {
      const { links, error } = parseImageLinks(Array.isArray(raw) ? raw : []);
      if (!links) return { error: `${field.label}: ${error}` };
      data[field.key] = links;
      continue;
    }

    if (field.type === "list") {
      const items = (Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : [])
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean);
      if (field.required && items.length === 0) return { error: `${field.label} wajib diisi.` };
      if (items.length > MAX_LIST_ITEMS || items.some((item) => item.length > 100)) {
        return { error: `${field.label} terlalu panjang (maksimal ${MAX_LIST_ITEMS} item).` };
      }
      data[field.key] = items;
      continue;
    }

    if (raw != null && typeof raw !== "string" && typeof raw !== "number") {
      return { error: `${field.label} tidak valid.` };
    }
    const text = typeof raw === "string" ? raw.trim() : raw == null ? "" : String(raw);
    if (field.required && !text) return { error: `${field.label} wajib diisi.` };

    if (field.type === "number" || field.type === "integer") {
      const min = field.min ?? 0;
      const max = field.max ?? MAX_AMOUNT;
      const value = text ? Number(text) : min;
      if (!Number.isFinite(value) || value < min || value > max || (field.type === "integer" && !Number.isInteger(value))) {
        return { error: `${field.label} harus berupa ${field.type === "integer" ? "bilangan bulat" : "angka"} ${min} - ${max}.` };
      }
      data[field.key] = value;
      continue;
    }

    const maxLength = fieldMaxLength(field);
    if (text.length > maxLength) return { error: `${field.label} terlalu panjang (maksimal ${maxLength} karakter).` };

    let value = text;
    if (value && field.type === "image") value = toDirectImageUrl(value);
    if (value && (field.type === "image" || field.type === "link") && !IMAGE_URL_PATTERN.test(value)) {
      return { error: `${field.label} harus berupa link yang diawali https://` };
    }
    if (value && field.type === "date" && !(DATE_PATTERN.test(value) && !Number.isNaN(Date.parse(value)))) {
      return { error: `${field.label} tidak valid.` };
    }
    if (field.type === "phone" && !PHONE_PATTERN.test(value)) {
      return { error: `${field.label} hanya boleh berisi angka.` };
    }
    data[field.key] = value;
  }

  return { data };
}
