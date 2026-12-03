import React from "react";
import { Mail, Phone } from "lucide-react";
import type { TenantData } from "@/lib/db/mock-data";

/**
 * Footer of every public page. Section links point at the homepage sections:
 * pass `linkBase` = "" on the homepage itself and the homepage path on other pages.
 */
export function SiteFooter({ tenant, linkBase = "" }: { tenant: TenantData; linkBase?: string }) {
  const { settings, features } = tenant;
  const section = (id: string) => `${linkBase}#${id}`;

  return (
    <footer className="border-t border-[#e3e8ee] bg-[#f6f9fc] py-16 px-6 text-xs text-[#64748d]">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: tenant.brandColor }} />
            <span className="text-sm font-medium text-[#0d253d]">{settings.siteName}</span>
          </div>
          <p className="text-xs text-[#64748d] leading-relaxed">{tenant.description}</p>
          <span className="text-[11px] text-[#64748d] block">Didukung oleh Multi-Tenant Tourism CMS Platform</span>
        </div>

        <div>
          <h4 className="font-semibold text-[#0d253d] mb-3 uppercase tracking-wider text-[11px]">Navigasi Modul</h4>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
            {features.destinations !== false && <li><a href={section("destinasi")} className="hover:text-[#533afd]">Destinasi</a></li>}
            {features.accommodations !== false && <li><a href={section("akomodasi")} className="hover:text-[#533afd]">Akomodasi</a></li>}
            {features.fashion !== false && <li><a href={section("fashion")} className="hover:text-[#533afd]">Fashion</a></li>}
            {features.vehicles !== false && <li><a href={section("kendaraan")} className="hover:text-[#533afd]">Transportasi</a></li>}
            {features.culinary !== false && <li><a href={section("kuliner")} className="hover:text-[#533afd]">Kuliner</a></li>}
            {features.tour_guides !== false && <li><a href={section("tour-guides")} className="hover:text-[#533afd]">Tour Guide</a></li>}
            {features.groceries !== false && <li><a href={section("umkm")} className="hover:text-[#533afd]">UMKM</a></li>}
            {features.documentations !== false && <li><a href={section("dokumentasi")} className="hover:text-[#533afd]">Dokumentasi</a></li>}
            <li><a href={section("dosen")} className="hover:text-[#533afd]">Dosen</a></li>
          </ul>
        </div>

        <div>
          <h4 className="font-semibold text-[#0d253d] mb-3 uppercase tracking-wider text-[11px]">Kontak Resmi</h4>
          <div className="space-y-2">
            <p className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 text-[#533afd]" />
              <span>{settings.contactPhone}</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-[#533afd]" />
              <span>{settings.contactEmail}</span>
            </p>
            <p className="text-[11px] text-[#64748d]">{settings.contactAddress}</p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-8 mt-8 border-t border-[#e3e8ee] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
        <span>© 2026 {settings.siteName}. All rights reserved.</span>
      </div>
    </footer>
  );
}
