"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function AccountSettings({ name, login }: { name: string; login: string }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setResult({ ok: false, message: "Konfirmasi kata sandi baru tidak sama." });
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengganti kata sandi.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setResult({ ok: true, message: "Kata sandi berhasil diganti. Gunakan kata sandi baru saat masuk berikutnya." });
    } catch (err: unknown) {
      setResult({ ok: false, message: err instanceof Error ? err.message : "Terjadi kesalahan." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div className="pb-4 border-b border-[#e3e8ee]">
        <h1 className="text-2xl font-light tracking-tight text-[#0d253d]">Akun Saya</h1>
        <p className="text-xs text-[#64748d]">
          Masuk sebagai <strong className="text-[#0d253d]">{name}</strong> ({login})
        </p>
      </div>

      <Card variant="light" className="border border-[#e3e8ee]">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <h2 className="text-sm font-medium text-[#0d253d] flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#533afd]" />
            Ganti Kata Sandi
          </h2>

          {result && (
            <div
              className={`p-3 rounded-lg border flex items-start gap-2 ${
                result.ok ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-rose-50 border-rose-200 text-rose-700"
              }`}
            >
              {result.ok ? (
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              )}
              <span>{result.message}</span>
            </div>
          )}

          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Kata Sandi Saat Ini</label>
            <Input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Kata Sandi Baru (min. 8 karakter)</label>
            <Input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[#0d253d] font-medium mb-1">Ulangi Kata Sandi Baru</label>
            <Input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div className="flex justify-end pt-2 border-t border-[#e3e8ee]">
            <Button type="submit" variant="primary" size="sm" isLoading={loading}>
              Simpan Kata Sandi
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
