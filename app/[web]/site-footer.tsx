import React from "react";
import { Mail, Phone } from "lucide-react";
import type { TenantData } from "@/lib/db/mock-data";
import { PUBLIC_MODULES } from "@/lib/public-modules";

export function SiteFooter({ tenant, linkBase = "" }: { tenant: TenantData; linkBase?: string }) {
  const { settings, features } = tenant;
  const modules = PUBLIC_MODULES.filter((item) => !item.feature || features[item.feature] !== false);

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
            {modules.map((item) => <li key={item.slug}><a href={`${linkBase}/${item.slug}`} className="hover:text-[#533afd]">{item.label}</a></li>)}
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
