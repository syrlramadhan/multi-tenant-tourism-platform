"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Trash2, Check, AlertCircle, Plus, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ContentAttributionBox } from "@/components/shared/uploader-avatar";
import type { AttractionItem, DestinationItem } from "@/lib/db/mock-data";

type AttractionDraft = {
  key: string;
  name: string;
  category: string;
  description: string;
  image: string;
  ticketPrice: string;
  openingHours: string;
};

let draftCounter = 0;
const toDraft = (a?: AttractionItem): AttractionDraft => ({
  key: a?.id ?? `new-${++draftCounter}`,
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
  attribution,
}: {
  web: string;
  initialData?: DestinationItem;
  initialAttractions?: AttractionItem[];
  attribution?: {
    createdByName: string;
    createdByAvatar?: string | null;
    createdAt: string;
    updatedByName: string;
    updatedByAvatar?: string | null;
    updatedAt: string;
    publishedByName?: string | null;
    publishedByAvatar?: string | null;
    publishedAt?: string | null;
  };
}) {
  const router = useRouter();
  const backHref = `/${web}/dashboard/destinations`;
  const isEdit = !!initialData;

  const [name, setName] = useState(initialData?.name || "");
  const [category, setCategory] = useState(initialData?.category || "Wisata Alam & Pesisir");
  const [shortDescription, setShortDescription] = useState(initialData?.shortDescription || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [address, setAddress] = useState(initialData?.address || "");
  const [city, setCity] = useState(initialData?.city || "");
  const [province, setProvince] = useState(initialData?.province || "");
  const [ticketPrice, setTicketPrice] = useState(initialData?.ticketPrice?.toString() || "25000");
  const [openingHours, setOpeningHours] = useState(initialData?.openingHours || "08:00 - 17:00 WIB");
  const [facilities, setFacilities] = useState(initialData?.facilities?.join(", ") || "Parkir, Toilet, Gazebo, Warung");
  const [mainImage, setMainImage] = useState(
    initialData?.mainImage || "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800"
  );
  const [whatsappNumber, setWhatsappNumber] = useState(initialData?.whatsappNumber || "081234567890");
  const [status, setStatus] = useState<DestinationItem["status"]>(initialData?.status || "PUBLISHED");
  const [attractions, setAttractions] = useState<AttractionDraft[]>(() => initialAttractions.map(toDraft));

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
        mainImage,
        whatsappNumber,
        status,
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

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan destinasi.");
      }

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
      const res = await fetch(`/api/destinations/${initialData.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus");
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
            {isEdit ? `Edit Destinasi — ${initialData.name}` : "Tambah Destinasi Baru"}
          </h1>
        </div>

        {isEdit && (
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

      {/* Attribution Box in Edit Mode */}
      {isEdit && attribution && (
        <ContentAttributionBox
          createdByName={attribution.createdByName}
          createdByAvatar={attribution.createdByAvatar}
          createdAt={attribution.createdAt}
          updatedByName={attribution.updatedByName}
          updatedByAvatar={attribution.updatedByAvatar}
          updatedAt={attribution.updatedAt}
          publishedByName={attribution.publishedByName}
          publishedByAvatar={attribution.publishedByAvatar}
          publishedAt={attribution.publishedAt}
        />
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

      <form onSubmit={handleSubmit} className="space-y-6 text-xs">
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
            Media, Kontak WhatsApp & Status Publikasi
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-[#0d253d] font-medium mb-1">URL Foto Utama</label>
              <Input
                value={mainImage}
                onChange={(e) => setMainImage(e.target.value)}
                placeholder="https://..."
              />
              <span className="text-[10px] text-[#64748d] mt-1 block">
                Gambar resolusi tinggi berorientasi lanskap.
              </span>
            </div>

            <div>
              <label className="block text-[#0d253d] font-medium mb-1">
                Nomor WhatsApp Pengelola (Untuk Tombol Click-to-Chat)
              </label>
              <Input
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                placeholder="081234567890"
              />
              <span className="text-[10px] text-[#64748d] mt-1 block">
                Secara otomatis dinormalisasi ke format internasional https://wa.me/62...
              </span>
            </div>
          </div>

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Status Publikasi</label>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as DestinationItem["status"])}
            >
              <option value="PUBLISHED">Published (Langsung tayang di website publik)</option>
              <option value="PENDING_REVIEW">Pending Review (Kirim untuk persetujuan admin)</option>
              <option value="DRAFT">Draft (Disimpan sebagai draf)</option>
              <option value="ARCHIVED">Archived (Diarsipkan / Tidak ditampilkan)</option>
            </Select>
          </div>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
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
      </form>
    </div>
  );
}
