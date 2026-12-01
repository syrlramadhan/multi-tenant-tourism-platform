import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Ban, Edit, Eye, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { canEditContent, getCurrentUser } from "@/lib/auth";
import { resolveCurrentTenant } from "@/lib/tenant/resolver";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requestedPage, type PageSearchParams } from "@/components/ui/pagination";
import { CONTENT_MODULES, toContentFormValues, type ContentModuleKey } from "@/lib/content-modules";
import { CONTENT_STORES } from "@/lib/content-module-db";
import { ContentForm } from "./content-form";

export type UploadTab = "mine" | "others";

/** Signed-in user, tab (?unggahan=lainnya = uploads by others, default = own uploads) and page of a list. */
export async function uploadListRequest(web: string, searchParams: PageSearchParams) {
  const session = await getCurrentUser();
  if (!session) redirect(`/${web}/login`);
  const tab: UploadTab = (await searchParams).unggahan === "lainnya" ? "others" : "mine";
  return {
    session,
    tab,
    page: await requestedPage(searchParams),
    uploadFilter: tab === "mine" ? { createdBy: session.userId } : { notCreatedBy: session.userId },
  };
}

/** First page of a list tab (pagination adds &halaman=N). */
export const uploadTabHref = (basePath: string, tab: UploadTab) =>
  tab === "others" ? `${basePath}?unggahan=lainnya` : basePath;

export const emptyUploadsText = (tab: UploadTab, noun: string) =>
  tab === "mine" ? `Anda belum mengunggah ${noun}.` : `Belum ada ${noun} yang diunggah pengguna lain.`;

/** Tabs at the top of a list table: the user's own uploads and uploads by others. */
export function UploadTabs({
  basePath,
  active,
  counts,
}: {
  basePath: string;
  active: UploadTab;
  counts: Record<UploadTab, number>;
}) {
  const tabs = [
    { id: "mine", label: "Unggahan Saya" },
    { id: "others", label: "Unggahan Orang Lain" },
  ] as const;

  return (
    <nav aria-label="Pengunggah" className="flex gap-4 px-4 shadow-[inset_0_-1px_0_#e3e8ee]">
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        return (
          <Link
            key={tab.id}
            href={uploadTabHref(basePath, tab.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 px-1 py-3 text-xs font-medium transition-colors",
              // Underline via shadow: globals.css overrides border-color utilities.
              isActive ? "text-[#533afd] shadow-[inset_0_-2px_0_#533afd]" : "text-[#64748d] hover:text-[#0d253d]"
            )}
          >
            {tab.label}
            <span
              className={cn(
                "min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] font-semibold tnum",
                isActive ? "bg-[#e3e3fd] text-[#4434d4]" : "bg-[#f6f9fc] text-[#64748d]"
              )}
            >
              {counts[tab.id]}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

function ModuleDisabled({ label, websiteName }: { label: string; websiteName: string }) {
  return (
    <Card variant="light" className="p-8 text-center space-y-3">
      <Ban className="h-10 w-10 text-[#64748d] mx-auto opacity-50" />
      <h2 className="text-lg font-medium text-[#0d253d]">Modul Dinonaktifkan</h2>
      <p className="text-xs text-[#64748d] max-w-md mx-auto">
        Modul {label} sedang dinonaktifkan oleh Superadmin untuk website {websiteName}.
      </p>
    </Card>
  );
}

/** Header button of a module's list page. */
export function AddContentButton({ web, moduleKey }: { web: string; moduleKey: ContentModuleKey }) {
  return (
    <Link href={`/${web}/dashboard/${moduleKey}/new`} className="flex-shrink-0">
      <Button variant="primary" size="sm">
        <Plus className="h-3.5 w-3.5 mr-1.5" />
        Tambah {CONTENT_MODULES[moduleKey].label}
      </Button>
    </Link>
  );
}

/** List row action: Edit for the uploader's own items, otherwise a read-only view. */
export function ContentRowAction({ href, canEdit, uploaderName }: { href: string; canEdit: boolean; uploaderName?: string }) {
  return canEdit ? (
    <Link href={href} className="inline-flex p-1.5 rounded hover:bg-white text-[#533afd] transition-colors" title="Edit">
      <Edit className="h-3.5 w-3.5" />
    </Link>
  ) : (
    <Link
      href={href}
      className="inline-flex p-1.5 rounded hover:bg-white text-[#64748d] hover:text-[#0d253d] transition-colors"
      title={`Lihat Detail (hanya ${uploaderName ?? "pengunggah"} yang dapat mengedit)`}
    >
      <Eye className="h-3.5 w-3.5" />
    </Link>
  );
}

/** /[web]/dashboard/<module>/new */
export async function NewContentPage({ web, moduleKey }: { web: string; moduleKey: ContentModuleKey }) {
  const contentModule = CONTENT_MODULES[moduleKey];
  const tenant = await resolveCurrentTenant(web);
  if (!tenant) notFound();
  if (!(await db.isFeatureEnabled(tenant.id, contentModule.feature))) {
    return <ModuleDisabled label={contentModule.label} websiteName={tenant.name} />;
  }
  return <ContentForm web={web} moduleKey={moduleKey} />;
}

/** /[web]/dashboard/<module>/[id]: editable for the uploader, read-only for everyone else. */
export async function EditContentPage({ web, id, moduleKey }: { web: string; id: string; moduleKey: ContentModuleKey }) {
  const contentModule = CONTENT_MODULES[moduleKey];
  const [tenant, item] = await Promise.all([resolveCurrentTenant(web), CONTENT_STORES[moduleKey].getById(id)]);
  if (!tenant || !item || item.tenantId !== tenant.id) notFound();
  if (!(await db.isFeatureEnabled(tenant.id, contentModule.feature))) {
    return <ModuleDisabled label={contentModule.label} websiteName={tenant.name} />;
  }

  const [creator, session] = await Promise.all([db.getUserById(item.createdById), getCurrentUser()]);
  return (
    <ContentForm
      web={web}
      moduleKey={moduleKey}
      itemId={item.id}
      initialValues={toContentFormValues(contentModule, item)}
      uploaderName={creator?.name}
      readOnly={!session || !canEditContent(session, item)}
    />
  );
}
