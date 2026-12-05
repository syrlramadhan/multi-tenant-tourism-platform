import { Compass, Lock } from "lucide-react";
import type { TenantData } from "@/lib/db/mock-data";
import { PUBLIC_MODULES, type PublicSection } from "@/lib/public-modules";
import { Button } from "@/components/ui/button";
import { ScrollHeader } from "./scroll-header";

export function PublicHeader({ tenant, web, activeSection }: { tenant: TenantData; web: string; activeSection?: PublicSection }) {
  const modules = PUBLIC_MODULES.filter((item) => !item.feature || tenant.features[item.feature] !== false);
  return (
    <ScrollHeader>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
        <a href={`/${web}`} className="flex items-center gap-2 min-w-0 shrink-0">
          <span className="w-8 h-8 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: tenant.brandColor }}><Compass className="h-4 w-4" /></span>
          <span className="text-sm font-medium max-w-40 truncate">{tenant.settings.siteName}</span>
        </a>
        <nav aria-label="Menu utama" className="hidden lg:flex items-center gap-3 text-xs font-medium">
          {modules.map((item) => <a key={item.slug} href={`/${web}/${item.slug}`} aria-current={activeSection === item.section ? "page" : undefined} className={activeSection === item.section ? "text-[#533afd] underline underline-offset-4" : "hover:text-[#533afd]"}>{item.label}</a>)}
        </nav>
        <a href={`/${web}/login`} className="shrink-0"><Button variant="secondary" size="sm"><Lock className="h-3 w-3 mr-1.5" />Login CMS</Button></a>
      </div>
      <nav aria-label="Menu utama mobile" className="lg:hidden h-11 flex items-center overflow-x-auto gap-5 px-4 bg-white/95 text-xs border-t [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {modules.map((item) => <a key={item.slug} href={`/${web}/${item.slug}`} aria-current={activeSection === item.section ? "page" : undefined} className={`shrink-0 ${activeSection === item.section ? "text-[#533afd] font-semibold" : ""}`}>{item.label}</a>)}
      </nav>
    </ScrollHeader>
  );
}