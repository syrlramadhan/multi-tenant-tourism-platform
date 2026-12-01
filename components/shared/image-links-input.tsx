"use client";

import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";

export const MAX_IMAGE_LINKS = 10;

export type ImageLinkRow = { key: string; url: string };

let rowCounter = 0;
const newRow = (url = ""): ImageLinkRow => ({ key: `image-link-${++rowCounter}`, url });

/** Rows for the editor; there is always at least one (empty) row. */
export const toImageLinkRows = (urls: string[]): ImageLinkRow[] => (urls.length > 0 ? urls : [""]).map(newRow);

/** A list of photo links: a square "+" adds a row, a trash button removes one. */
export function ImageLinksInput({
  rows,
  onChange,
  firstRequired = false,
}: {
  rows: ImageLinkRow[];
  onChange: (rows: ImageLinkRow[]) => void;
  firstRequired?: boolean;
}) {
  return (
    <div className="space-y-2">
      {rows.map((row, index) => (
        <div key={row.key} className="flex items-center gap-2">
          <span className="w-5 text-center text-[#64748d] tnum flex-shrink-0">{index + 1}</span>
          <Input
            required={firstRequired && index === 0}
            maxLength={500}
            value={row.url}
            onChange={(e) => onChange(rows.map((item) => (item.key === row.key ? { ...item, url: e.target.value } : item)))}
            placeholder="https://..."
            aria-label={`Link foto ${index + 1}`}
          />
          {/* Every row has the same buttons (or spacer), so all link inputs keep the same width. */}
          <div className="flex-shrink-0 flex items-center gap-2">
            {rows.length > 1 && (
              <button
                type="button"
                onClick={() => onChange(rows.filter((item) => item.key !== row.key))}
                aria-label={`Hapus foto ${index + 1}`}
                title="Hapus link gambar"
                className="h-[38px] w-[38px] rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors flex items-center justify-center"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            {index === rows.length - 1 ? (
              <button
                type="button"
                onClick={() => onChange([...rows, newRow()])}
                disabled={rows.length >= MAX_IMAGE_LINKS}
                aria-label="Tambah link gambar"
                title="Tambah link gambar"
                className="h-[38px] w-[38px] rounded-md bg-[#533afd] text-white hover:bg-[#4434d4] transition-colors flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Plus className="h-4 w-4" />
              </button>
            ) : (
              <span className="w-[38px]" aria-hidden="true" />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
