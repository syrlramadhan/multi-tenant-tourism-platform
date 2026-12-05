"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Trash2, Check, AlertCircle, Plus, Landmark, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ImageLinksInput, MAX_IMAGE_LINKS, toImageLinkRows } from "@/components/shared/image-links-input";
import { DEFAULT_DESTINATION_IMAGE } from "@/lib/destination-images";
import type { AttractionItem, DestinationItem } from "@/lib/db/mock-data";
import { useFormDraft } from "@/components/shared/use-form-draft";
import { authenticatedFetch } from "@/components/shared/session-guard";

type AttractionDraft = {
  key: string;
  name: string;
  category: string;
  description: string;
  image: string;
  ticketPrice: string;
  openingHours: string;
};

const newKey = () => crypto.randomUUID();
const toDraft = (a?: AttractionItem): AttractionDraft => ({
  key: a?.id ?? newKey(),
  name: a?.name ?? "",
  category: a?.category ?? "",
  description: a?.description ?? "",
  image: a?.image ?? "",
  ticketPrice: a ? String(a.ticketPrice) : "0",
  openingHours: a?.openingHours ?? "",
});

export function DestinationForm({
  web,
  initialData,
  initialAttractions = [],
  uploaderName,
  readOnly = false,
}: {
  web: string;
  initialData?: DestinationItem;
  initialAttractions?: AttractionItem[];
  uploaderName?: string;
  /** Content uploaded by someone else: shown, but cannot be changed (the API enforces the same rule). */
  readOnly?: boolean;
}) {
  const router = useRouter();
  const backHref = `/${web}/dashboard/destinations`;
  const isEdit = !!initialData;

  const [draft, setDraft, clearDraft] = useFormDraft(`${web}:destinations:${initialData?.id ?? "new"}`, () => ({
    name: initialData?.name || "",
    category: initialData?.category || "Wisata Alam & Pesisir",
    shortDescription: initialData?.shortDescription || "",
    description: initialData?.description || "",
    address: initialData?.address || "",
    city: initialData?.city || "",
    province: initialData?.province || "",
    ticketPrice: initialData?.ticketPrice?.toString() || "25000",
    openingHours: initialData?.openingHours || "08:00 - 17:00 WIB",
    facilities: initialData?.facilities?.join(", ") || "Parkir, Toilet, Gazebo, Warung",
    images: toImageLinkRows(initialData ? [initialData.mainImage, ...initialData.gallery] : [DEFAULT_DESTINATION_IMAGE]),
    whatsappNumber: initialData?.whatsappNumber || "081234567890",
    attractions: initialAttractions.map(toDraft),
  }), !readOnly);
  const { name, category, shortDescription, description, address, city, province, ticketPrice, openingHours, facilities, images, whatsappNumber, attractions } = draft;
  const setter = <Key extends keyof typeof draft>(key: Key) => (value: typeof draft[Key] | ((previous: typeof draft[Key]) => typeof draft[Key])) =>
    setDraft((previous) => ({ ...previous, [key]: typeof value === "function" ? value(previous[key]) : value }));
  const setName = setter("name");
  const setCategory = setter("category");
  const setShortDescription = setter("shortDescription");
  const setDescription = setter("description");
  const setAddress = setter("address");
  const setCity = setter("city");
  const setProvince = setter("province");
  const setTicketPrice = setter("ticketPrice");
  const setOpeningHours = setter("openingHours");
  const setFacilities = setter("facilities");
  const setImages = setter("images");
  const setWhatsappNumber = setter("whatsappNumber");
  const setAttractions = setter("attractions");

  const updateAttraction = (key: string, field: keyof Omit<AttractionDraft, "key">, value: string) =>
    setAttractions((prev) => prev.map((a) => (a.key === key ? { ...a, [field]: value } : a)));

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const imageLinks = images.map((image) => image.url.trim()).filter(Boolean);
      const payload = {
        web,
        name,
        category,
        shortDescription,
        description,
        address,
        city,
        province,
        ticketPrice: parseFloat(ticketPrice) || 0,
        openingHours,
        facilities: facilities.split(",").map((s) => s.trim()).filter(Boolean),
        mainImage: imageLinks[0] ?? "",
        gallery: imageLinks.slice(1),
        whatsappNumber,
        attractions: attractions.map((a) => ({
          name: a.name,
          category: a.category,
          description: a.description,
          image: a.image,
          ticketPrice: parseFloat(a.ticketPrice) || 0,
          openingHours: a.openingHours,
        })),
      };

      const url = isEdit ? `/api/destinations/${initialData.id}` : "/api/destinations";
      const method = isEdit ? "PUT" : "POST";

      const res = await authenticatedFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan destinasi.");
      }

      clearDraft();
      setSuccess("Destinasi berhasil disimpan!");
      setTimeout(() => {
        router.push(backHref);
        router.refresh();
      }, 500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!initialData || !confirm("Apakah Anda yakin ingin menghapus destinasi ini?")) return;
    setLoading(true);
    try {
      const res = await authenticatedFetch(`/api/destinations/${initialData.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus");
      clearDraft();
      router.push(backHref);
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Gagal menghapus");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-[#e3e8ee]">
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            className="text-[#64748d] hover:text-[#0d253d] p-1 rounded-full hover:bg-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-xl font-light tracking-tight text-[#0d253d]">
            {isEdit ? `${readOnly ? "Detail" : "Edit"} Destinasi — ${initialData.name}` : "Tambah Destinasi Baru"}
          </h1>
        </div>

        {isEdit && !readOnly && (
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={handleDelete}
            disabled={loading}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Hapus Destinasi
          </Button>
        )}
      </div>

      {readOnly && (
        <div className="p-3 bg-amber-50 text-amber-800 text-xs rounded-xl flex items-center gap-2">
          <Lock className="h-4 w-4 flex-shrink-0" />
          <span>
            Destinasi ini diunggah oleh <strong>{uploaderName ?? "pengguna lain"}</strong>. Anda hanya
            dapat melihatnya; perubahan dan penghapusan hanya bisa dilakukan oleh pengunggahnya.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
          <Check className="h-4 w-4 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="text-xs">
        <fieldset disabled={readOnly} className="space-y-6 min-w-0">
        <Card variant="light" className="p-6 space-y-4">
          <h2 className="text-sm font-medium text-[#0d253d] border-b border-[#e3e8ee] pb-2">
            Informasi Pokok
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Nama Destinasi *</label>
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Kawasan Pesisir Tanjung Karang"
              />
            </div>

            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Kategori Destinasi *</label>
              <Input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Misal: Pantai & Pesisir, Snorkeling, Cagar Budaya"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Deskripsi Singkat *</label>
            <Input
              required
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              placeholder="Ringkasan 1-2 kalimat untuk kartu destinasi..."
            />
          </div>

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Deskripsi Lengkap *</label>
            <Textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ceritakan sejarah, keistimewaan, daya tarik utama, dan informasi penting bagi wisatawan..."
            />
          </div>
        </Card>

        <Card variant="light" className="p-6 space-y-4">
          <h2 className="text-sm font-medium text-[#0d253d] border-b border-[#e3e8ee] pb-2">
            Lokasi, Akses & Tiket Masuk
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Alamat Lengkap</label>
              <Input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Jl. Bahari No. 12"
              />
            </div>

            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Kabupaten / Kota</label>
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Kab. Pesisir Barat"
              />
            </div>

            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Provinsi</label>
              <Input
                value={province}
                onChange={(e) => setProvince(e.target.value)}
                placeholder="Provinsi Nusantara"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Harga Tiket Masuk (Rp)</label>
              <Input
                type="number"
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                placeholder="25000"
              />
            </div>

            <div>
              <label className="block text-[#0d253d] font-medium mb-1">Jam Operasional</label>
              <Input
                value={openingHours}
                onChange={(e) => setOpeningHours(e.target.value)}
                placeholder="06:00 - 18:30 WIB"
              />
            </div>
          </div>

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">
              Fasilitas (Pisahkan dengan koma)
            </label>
            <Input
              value={facilities}
              onChange={(e) => setFacilities(e.target.value)}
              placeholder="Parkir Luas, Gazebo, Toilet Bersih, Snorkeling Gear, Warung Makan"
            />
          </div>
        </Card>

        <Card variant="light" className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-[#e3e8ee] pb-2">
            <div>
              <h2 className="text-sm font-medium text-[#0d253d] flex items-center gap-1.5">
                <Landmark className="h-4 w-4 text-[#533afd]" />
                Daya Tarik Wisata (DTW)
              </h2>
              <p className="text-[11px] text-[#64748d] mt-0.5">
                Objek wisata yang ada di destinasi ini, misalnya pantai, air terjun, atau situs budaya. Ditampilkan
                berurutan di halaman detail destinasi.
              </p>
            </div>
            <span className="text-[11px] text-[#64748d] whitespace-nowrap">{attractions.length} DTW</span>
          </div>

          {attractions.map((a, index) => (
            <div key={a.key} className="p-4 rounded-xl border border-[#e3e8ee] bg-[#f6f9fc]/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#0d253d]">DTW {index + 1}</span>
                <button
                  type="button"
                  onClick={() => setAttractions((prev) => prev.filter((item) => item.key !== a.key))}
                  className="flex items-center gap-1 text-rose-600 hover:text-rose-700 font-medium"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[#0d253d] font-medium mb-1">Nama DTW *</label>
                  <Input
                    required
                    maxLength={120}
                    value={a.name}
                    onChange={(e) => updateAttraction(a.key, "name", e.target.value)}
                    placeholder="Misal: Pantai Pasir Putih"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[#0d253d] font-medium mb-1">Kategori</label>
                  <Input
                    maxLength={60}
                    value={a.category}
                    onChange={(e) => updateAttraction(a.key, "category", e.target.value)}
                    placeholder="Misal: Pantai & Pesisir, Air Terjun, Cagar Budaya"
                  />
                </div>
                <div>
                  <label className="block text-[#0d253d] font-medium mb-1">Harga Tiket (Rp, 0 = gratis)</label>
                  <Input
                    type="number"
                    min={0}
                    value={a.ticketPrice}
                    onChange={(e) => updateAttraction(a.key, "ticketPrice", e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-[#0d253d] font-medium mb-1">Jam Buka</label>
                  <Input
                    maxLength={60}
                    value={a.openingHours}
                    onChange={(e) => updateAttraction(a.key, "openingHours", e.target.value)}
                    placeholder="08:00 - 17:00 WITA"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[#0d253d] font-medium mb-1">URL Foto</label>
                  <Input
                    maxLength={500}
                    value={a.image}
                    onChange={(e) => updateAttraction(a.key, "image", e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#0d253d] font-medium mb-1">Deskripsi</label>
                <Textarea
                  rows={2}
                  maxLength={1000}
                  value={a.description}
                  onChange={(e) => updateAttraction(a.key, "description", e.target.value)}
                  placeholder="Keunikan DTW ini dan aktivitas yang bisa dilakukan wisatawan..."
                />
              </div>
            </div>
          ))}

          {attractions.length === 0 && (
            <p className="text-[#64748d]">Belum ada DTW untuk destinasi ini.</p>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setAttractions((prev) => [...prev, toDraft()])}
          >
            <Plus className="h-3.5 w-3.5 mr-1" />
            Tambah DTW
          </Button>
        </Card>

        <Card variant="light" className="p-6 space-y-4">
          <h2 className="text-sm font-medium text-[#0d253d] border-b border-[#e3e8ee] pb-2">
            Media & Kontak WhatsApp
          </h2>

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Foto Destinasi (Slider)</label>
            <span className="text-[10px] text-[#64748d] mb-2 block">
              Foto pertama menjadi foto utama di kartu destinasi. Tekan tombol + untuk menambah link gambar lain
              (maksimal {MAX_IMAGE_LINKS}); semua foto tampil sebagai slider di halaman detail. Link Google Drive bisa
              dipakai jika akses filenya &quot;Siapa saja yang memiliki link&quot;.
            </span>

            <ImageLinksInput rows={images} onChange={setImages} firstRequired />
          </div>

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">
              Nomor WhatsApp Pengelola (Untuk Tombol Click-to-Chat)
            </label>
            <Input
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="081234567890"
              className="md:max-w-md"
            />
            <span className="text-[10px] text-[#64748d] mt-1 block">
              Secara otomatis dinormalisasi ke format internasional https://wa.me/62...
            </span>
          </div>
        </Card>
        </fieldset>

        {!readOnly && (
          <div className="flex items-center justify-end gap-3 pt-8">
            <Link href={backHref}>
              <Button type="button" variant="ghost" size="md">
                Batal
              </Button>
            </Link>
            <Button type="submit" variant="primary" size="md" isLoading={loading}>
              <Save className="h-4 w-4 mr-1.5" />
              {isEdit ? "Simpan Perubahan Destinasi" : "Terbitkan Destinasi"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
