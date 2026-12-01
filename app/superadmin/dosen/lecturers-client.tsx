"use client";

import React, { useState } from "react";
import { GraduationCap, Plus, Pencil, Trash2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { LecturerPhoto } from "@/components/shared/lecturer-photo";
import type { LecturerItem } from "@/lib/db/mock-data";

type FormKey = "name" | "nidn" | "position" | "expertise" | "email" | "photoUrl";
type LecturerForm = Record<FormKey, string>;

const FIELDS: { key: FormKey; label: string; placeholder: string; maxLength: number; type?: string }[] = [
  { key: "name", label: "Nama Lengkap & Gelar", placeholder: "Misal: Dr. Budi Santoso, M.Kom.", maxLength: 120 },
  { key: "nidn", label: "NIDN / NIP (opsional)", placeholder: "Misal: 0912345678", maxLength: 30 },
  { key: "position", label: "Jabatan (opsional)", placeholder: "Misal: Dosen Pengampu", maxLength: 120 },
  { key: "expertise", label: "Bidang Keahlian (opsional)", placeholder: "Misal: Pemrograman Web", maxLength: 200 },
  { key: "email", label: "Email (opsional)", placeholder: "nama@kampus.ac.id", maxLength: 120, type: "email" },
  { key: "photoUrl", label: "URL Foto (opsional)", placeholder: "https://...", maxLength: 500 },
];

const toForm = (lecturer: LecturerItem | null) =>
  Object.fromEntries(FIELDS.map(({ key }) => [key, lecturer?.[key] ?? ""])) as LecturerForm;

export function LecturersClient({ initialLecturers }: { initialLecturers: LecturerItem[] }) {
  const [lecturers, setLecturers] = useState(initialLecturers);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<LecturerItem | null>(null);
  const [form, setForm] = useState<LecturerForm>(() => toForm(null));
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openForm = (lecturer: LecturerItem | null) => {
    setEditing(lecturer);
    setForm(toForm(lecturer));
    setError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch(editing ? `/api/lecturers/${editing.id}` : "/api/lecturers", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan data dosen.");
      }

      setLecturers((prev) =>
        editing ? prev.map((l) => (l.id === editing.id ? data.lecturer : l)) : [...prev, data.lecturer]
      );
      setShowModal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (lecturer: LecturerItem) => {
    if (!window.confirm(`Hapus data dosen "${lecturer.name}"?`)) return;
    setError(null);
    setDeletingId(lecturer.id);

    try {
      const res = await fetch(`/api/lecturers/${lecturer.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menghapus data dosen.");
      }
      setLecturers((prev) => prev.filter((l) => l.id !== lecturer.id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setDeletingId(null);
    }
  };

  const errorBox = error && (
    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg flex items-center gap-2">
      <AlertCircle className="h-4 w-4 flex-shrink-0" />
      <span>{error}</span>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-[#64748d]">{lecturers.length} dosen terdaftar</span>
        <Button variant="primary" size="sm" onClick={() => openForm(null)} className="whitespace-nowrap">
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Tambah Dosen
        </Button>
      </div>

      {!showModal && errorBox}

      <Card variant="light" className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f6f9fc] text-[#64748d] font-semibold border-b border-[#e3e8ee]">
              <tr>
                <th className="py-3 px-4">Dosen</th>
                <th className="py-3 px-4">NIDN / NIP</th>
                <th className="py-3 px-4">Jabatan & Keahlian</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {lecturers.map((l) => (
                <tr key={l.id} className="hover:bg-[#f6f9fc]/50 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <LecturerPhoto name={l.name} photoUrl={l.photoUrl} className="w-8 h-8 text-[10px]" />
                      <span className="font-medium text-[#0d253d]">{l.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#0d253d] tnum">{l.nidn || "-"}</td>
                  <td className="py-3 px-4">
                    <div className="text-[#0d253d]">{l.position || "-"}</div>
                    {l.expertise && <div className="text-[10px] text-[#64748d]">{l.expertise}</div>}
                  </td>
                  <td className="py-3 px-4 text-[#0d253d]">{l.email || "-"}</td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => openForm(l)} aria-label={`Ubah ${l.name}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(l)}
                        isLoading={deletingId === l.id}
                        aria-label={`Hapus ${l.name}`}
                        className="text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {lecturers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 px-4 text-center text-[#64748d]">
                    Belum ada data dosen. Klik &quot;Tambah Dosen&quot; untuk menambahkan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#e3e8ee] space-y-4 max-h-[90dvh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-[#e3e8ee]">
              <h3 className="font-medium text-sm text-[#0d253d] flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[#533afd]" />
                <span>{editing ? "Ubah Data Dosen" : "Tambah Dosen"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[#64748d] hover:text-[#0d253d] text-lg font-bold"
              >
                ×
              </button>
            </div>

            {errorBox}

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {FIELDS.map((field) => (
                <div key={field.key}>
                  <label htmlFor={`lecturer-${field.key}`} className="block text-[#0d253d] font-medium mb-1">
                    {field.label}
                  </label>
                  <Input
                    id={`lecturer-${field.key}`}
                    type={field.type ?? "text"}
                    required={field.key === "name"}
                    maxLength={field.maxLength}
                    placeholder={field.placeholder}
                    value={form[field.key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  />
                </div>
              ))}

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-[#e3e8ee]">
                <Button type="button" variant="ghost" size="sm" onClick={() => setShowModal(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={loading}>
                  Simpan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
