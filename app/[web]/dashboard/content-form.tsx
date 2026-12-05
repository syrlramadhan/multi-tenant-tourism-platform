"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Check, Lock, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { ImageLinksInput, toImageLinkRows, type ImageLinkRow } from "@/components/shared/image-links-input";
import { useFormDraft } from "@/components/shared/use-form-draft";
import { authenticatedFetch } from "@/components/shared/session-guard";
import {
  CONTENT_MODULES,
  fieldMaxLength,
  type ContentField,
  type ContentFormValues,
  type ContentModuleKey,
} from "@/lib/content-modules";

const SECTIONS = [
  { id: "info", title: "Informasi Pokok" },
  { id: "detail", title: "Detail & Lokasi" },
  { id: "media", title: "Media & Kontak" },
] as const;

// These fields take the full width of the form; the others sit two per row.
const WIDE_TYPES = new Set<ContentField["type"]>(["textarea", "list", "images", "image", "link"]);

/** Add / edit form for every content module except destinations (fields come from lib/content-modules.ts). */
export function ContentForm({
  web,
  moduleKey,
  itemId,
  initialValues,
  uploaderName,
  readOnly = false,
}: {
  web: string;
  moduleKey: ContentModuleKey;
  /** Set when editing an existing item. */
  itemId?: string;
  initialValues?: ContentFormValues;
  uploaderName?: string;
  /** Content uploaded by someone else: shown, but cannot be changed (the API enforces the same rule). */
  readOnly?: boolean;
}) {
  const contentModule = CONTENT_MODULES[moduleKey];
  const router = useRouter();
  const backHref = `/${web}/dashboard/${moduleKey}`;
  const isEdit = !!itemId;
  const itemTitle = String(initialValues?.[contentModule.titleField] ?? "");

  const [draft, setDraft, clearDraft] = useFormDraft(`${web}:${moduleKey}:${itemId ?? "new"}`, () => ({
    values: Object.fromEntries(
      contentModule.fields
        .filter((field) => field.type !== "images")
        .map((field) => {
          const initial = initialValues?.[field.key];
          return [field.key, typeof initial === "string" ? initial : (field.defaultValue ?? "")];
        })
    ) as Record<string, string>,
    imageLists: Object.fromEntries(
      contentModule.fields
        .filter((field) => field.type === "images")
        .map((field) => {
          const initial = initialValues?.[field.key];
          return [field.key, toImageLinkRows(Array.isArray(initial) ? initial : [])];
        })
    ) as Record<string, ImageLinkRow[]>,
  }), !readOnly);
  const { values, imageLists } = draft;
  const setValues = (update: (previous: typeof values) => typeof values) => setDraft((previous) => ({ ...previous, values: update(previous.values) }));
  const setImageLists = (update: (previous: typeof imageLists) => typeof imageLists) => setDraft((previous) => ({ ...previous, imageLists: update(previous.imageLists) }));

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
        ...values,
        ...Object.fromEntries(
          Object.entries(imageLists).map(([key, rows]) => [key, rows.map((row) => row.url.trim()).filter(Boolean)])
        ),
      };
      const res = await authenticatedFetch(isEdit ? `/api/content/${moduleKey}/${itemId}` : `/api/content/${moduleKey}`, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan data.");

      clearDraft();
      setSuccess("Data berhasil disimpan!");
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
    if (!itemId || !confirm(`Apakah Anda yakin ingin menghapus ${contentModule.noun} ini?`)) return;
    setLoading(true);
    try {
      const res = await authenticatedFetch(`/api/content/${moduleKey}/${itemId}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Gagal menghapus");
      }
      clearDraft();
      router.push(backHref);
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Gagal menghapus");
      setLoading(false);
    }
  };

  const renderInput = (field: ContentField, id: string) => {
    if (field.type === "images") {
      return (
        <ImageLinksInput
          rows={imageLists[field.key]}
          onChange={(rows) => setImageLists((prev) => ({ ...prev, [field.key]: rows }))}
        />
      );
    }

    const common = {
      id,
      required: field.required,
      placeholder: field.placeholder,
      value: values[field.key] ?? "",
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setValues((prev) => ({ ...prev, [field.key]: e.target.value })),
    };
    switch (field.type) {
      case "textarea":
        return <Textarea rows={field.key === "description" ? 4 : 3} maxLength={fieldMaxLength(field)} {...common} />;
      case "number":
      case "integer":
        return (
          <Input
            type="number"
            min={field.min ?? 0}
            max={field.max}
            step={field.type === "integer" ? 1 : "any"}
            {...common}
          />
        );
      case "date":
        return <Input type="date" {...common} />;
      case "phone":
        return <Input type="tel" maxLength={fieldMaxLength(field)} {...common} />;
      default:
        return <Input maxLength={fieldMaxLength(field)} {...common} />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#e3e8ee]">
        <div className="flex items-center gap-2 min-w-0">
          <Link href={backHref} className="text-[#64748d] hover:text-[#0d253d] p-1 rounded-full hover:bg-white">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <h1 className="text-xl font-light tracking-tight text-[#0d253d] truncate">
            {isEdit
              ? `${readOnly ? "Detail" : "Edit"} ${contentModule.label} — ${itemTitle}`
              : `Tambah ${contentModule.label}`}
          </h1>
        </div>

        {isEdit && !readOnly && (
          <Button type="button" variant="danger" size="sm" onClick={handleDelete} disabled={loading}>
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Hapus
          </Button>
        )}
      </div>

      {readOnly && (
        <div className="p-3 bg-amber-50 text-amber-800 text-xs rounded-xl flex items-center gap-2">
          <Lock className="h-4 w-4 flex-shrink-0" />
          <span>
            Data ini diunggah oleh <strong>{uploaderName ?? "pengguna lain"}</strong>. Anda hanya dapat melihatnya;
            perubahan dan penghapusan hanya bisa dilakukan oleh pengunggahnya.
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
          {SECTIONS.map((section) => {
            const fields = contentModule.fields.filter((field) => field.section === section.id);
            if (fields.length === 0) return null;
            return (
              <Card key={section.id} variant="light" className="p-6 space-y-4">
                <h2 className="text-sm font-medium text-[#0d253d] border-b border-[#e3e8ee] pb-2">{section.title}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {fields.map((field) => {
                    const id = `field-${field.key}`;
                    const isGroup = field.type === "images";
                    const label = `${field.label}${field.required ? " *" : ""}`;
                    return (
                      <div key={field.key} className={WIDE_TYPES.has(field.type) ? "md:col-span-2" : undefined}>
                        {isGroup ? (
                          <span className="block text-[#0d253d] font-medium mb-1">{label}</span>
                        ) : (
                          <label htmlFor={id} className="block text-[#0d253d] font-medium mb-1">
                            {label}
                          </label>
                        )}
                        {field.hint && isGroup && (
                          <span className="text-[10px] text-[#64748d] mb-2 block">{field.hint}</span>
                        )}
                        {renderInput(field, id)}
                        {field.hint && !isGroup && (
                          <span className="text-[10px] text-[#64748d] mt-1 block">{field.hint}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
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
              {isEdit ? "Simpan Perubahan" : "Terbitkan"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
