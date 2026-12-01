"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SocialIcon } from "@/components/shared/social-icon";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS, type SocialLinks, type SocialPlatform } from "@/lib/social-links";

type Result = { ok: boolean; message: string };

function ResultBox({ ok, message }: Result) {
  return (
    <div
      className={`p-3 rounded-lg border flex items-start gap-2 ${
        ok ? "bg-emerald-50 border-emerald-200 text-emerald-700" : "bg-rose-50 border-rose-200 text-rose-700"
      }`}
    >
      {ok ? <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" /> : <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />}
      <span>{message}</span>
    </div>
  );
}

const toLinkFields = (links: SocialLinks) =>
  Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p, links[p] ?? ""])) as Record<SocialPlatform, string>;

function PublicProfileForm({ phone: initialPhone, socialLinks }: { phone: string; socialLinks: SocialLinks }) {
  const [phone, setPhone] = useState(initialPhone);
  const [links, setLinks] = useState(() => toLinkFields(socialLinks));
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, socialLinks: links }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan profil.");
      setLinks(toLinkFields(data.socialLinks));
      setResult({ ok: true, message: "Profil berhasil disimpan dan sudah tampil di halaman website." });
    } catch (err: unknown) {
      setResult({ ok: false, message: err instanceof Error ? err.message : "Terjadi kesalahan." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card variant="light" className="border border-[#e3e8ee]">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <h2 className="text-sm font-medium text-[#0d253d] flex items-center gap-2">
            <UserRound className="h-4 w-4 text-[#533afd]" />
            Profil Publik & Media Sosial
          </h2>
          <p className="text-[#64748d] mt-1">
            Ditampilkan pada kartu Anda di bagian Pemandu Wisata halaman utama website. Kosongkan yang tidak ingin
            ditampilkan.
          </p>
        </div>

        {result && <ResultBox {...result} />}

        <div>
          <label htmlFor="profile-phone" className="flex items-center gap-1.5 text-[#0d253d] font-medium mb-1">
            <Phone className="h-3.5 w-3.5 text-[#533afd]" />
            Nomor WhatsApp
          </label>
          <Input
            id="profile-phone"
            type="tel"
            maxLength={20}
            placeholder="081234567890"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SOCIAL_PLATFORMS.map((platform) => (
            <div key={platform}>
              <label
                htmlFor={`profile-${platform}`}
                className="flex items-center gap-1.5 text-[#0d253d] font-medium mb-1"
              >
                <SocialIcon platform={platform} className="h-3.5 w-3.5 text-[#533afd]" />
                {SOCIAL_LABELS[platform]}
              </label>
              <Input
                id={`profile-${platform}`}
                maxLength={300}
                placeholder="Username atau link profil"
                value={links[platform]}
                onChange={(e) => setLinks((prev) => ({ ...prev, [platform]: e.target.value }))}
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2 border-t border-[#e3e8ee]">
          <Button type="submit" variant="primary" size="sm" isLoading={loading}>
            Simpan Profil
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function AccountSettings({
  name,
  login,
  profile,
}: {
  name: string;
  login: string;
  /** Website members only: their public card on the landing page. */
  profile?: { phone: string; socialLinks: SocialLinks };
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [result, setResult] = useState<Result | null>(null);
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

      {profile && <PublicProfileForm {...profile} />}

      <Card variant="light" className="border border-[#e3e8ee]">
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <h2 className="text-sm font-medium text-[#0d253d] flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#533afd]" />
            Ganti Kata Sandi
          </h2>

          {result && <ResultBox {...result} />}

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
