import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail } from "lucide-react";
import { isWebSlug, resolveCurrentTenant } from "@/lib/tenant/resolver";
import { db } from "@/lib/db";
import { LecturerPhoto } from "@/components/shared/lecturer-photo";

// Lecturers are one global list (managed by superadmins), identical on every website.
export default async function LecturersPage({ params }: { params: Promise<{ web: string }> }) {
  const { web } = await params;
  if (!isWebSlug(web)) {
    notFound();
  }

  const tenant = await resolveCurrentTenant(web);
  if (!tenant) notFound();

  const lecturers = await db.getLecturers();

  return (
    <div className="min-h-screen bg-white text-[#0d253d] font-sans flex flex-col">
      <div className="bg-[#f6f9fc] border-b border-[#e3e8ee] py-5 px-6">
        <div className="max-w-6xl mx-auto">
          <Link
            href={`/${web}`}
            className="inline-flex items-center gap-1.5 text-xs text-[#533afd] hover:underline font-medium"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Beranda {tenant.settings.siteName}</span>
          </Link>
        </div>
      </div>

      <main className="max-w-6xl mx-auto w-full px-6 py-10 flex-1 space-y-6">
        <div className="space-y-2">
          <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block">Dosen</span>
          <h1 className="display-xl text-[#0d253d]">Daftar Dosen</h1>
          {lecturers.length > 0 && <p className="text-xs text-[#64748d]">{lecturers.length} dosen</p>}
        </div>

        {lecturers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {lecturers.map((lecturer) => (
              <div
                key={lecturer.id}
                className="p-4 rounded-xl border border-[#e3e8ee] bg-white flex items-start gap-4"
              >
                <LecturerPhoto
                  name={lecturer.name}
                  photoUrl={lecturer.photoUrl}
                  className="w-16 h-16 text-base border-2 border-white shadow-sm"
                />
                <div className="min-w-0 space-y-1">
                  <h2 className="text-sm font-medium text-[#0d253d]">{lecturer.name}</h2>
                  {lecturer.position && <p className="text-[11px] text-[#64748d]">{lecturer.position}</p>}
                  {lecturer.expertise && (
                    <p className="text-[11px] text-[#533afd] font-medium">{lecturer.expertise}</p>
                  )}
                  {lecturer.nidn && <p className="text-[11px] text-[#64748d]">NIDN/NIP: {lecturer.nidn}</p>}
                  {lecturer.email && (
                    <a
                      href={`mailto:${lecturer.email}`}
                      className="inline-flex items-center gap-1 text-[11px] text-[#533afd] hover:underline max-w-full"
                    >
                      <Mail className="h-3 w-3 flex-shrink-0" />
                      <span className="truncate">{lecturer.email}</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-10 rounded-xl border border-dashed border-[#e3e8ee] text-center text-xs text-[#64748d]">
            Belum ada data dosen.
          </div>
        )}
      </main>

      <footer className="border-t border-[#e3e8ee] bg-[#f6f9fc] py-6 px-6 text-[11px] text-[#64748d]">
        <div className="max-w-6xl mx-auto">© 2026 {tenant.settings.siteName}. All rights reserved.</div>
      </footer>
    </div>
  );
}
