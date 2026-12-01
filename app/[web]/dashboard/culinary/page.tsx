import React from "react";
import Link from "next/link";
import { UtensilsCrossed } from "lucide-react";
import { resolveCurrentTenant } from "@/lib/tenant/resolver";
import { canEditContent } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { UploaderAvatar } from "@/components/shared/uploader-avatar";
import { DEFAULT_PAGE_SIZE, PaginationBar, pageHref, type PageSearchParams } from "@/components/ui/pagination";
import { formatIndonesianDate } from "@/lib/utils";
import {
  AddContentButton,
  ContentRowAction,
  UploadTabs,
  emptyUploadsText,
  uploadListRequest,
  uploadTabHref,
} from "../content-pages";

export default async function CMSCulinaryPage({
  params,
  searchParams,
}: {
  params: Promise<{ web: string }>;
  searchParams: PageSearchParams;
}) {
  const { web } = await params;
  const tenant = await resolveCurrentTenant(web);
  if (!tenant) return <div>Tenant tidak ditemukan.</div>;

  const isEnabled = await db.isFeatureEnabled(tenant.id, "culinary");
  if (!isEnabled) {
    return (
      <Card variant="light" className="p-8 text-center space-y-3">
        <UtensilsCrossed className="h-10 w-10 text-[#64748d] mx-auto opacity-50" />
        <h2 className="text-lg font-medium text-[#0d253d]">Modul Dinonaktifkan</h2>
        <p className="text-xs text-[#64748d] max-w-md mx-auto">
          Modul Kuliner sedang dinonaktifkan oleh Superadmin untuk website {tenant.name}.
        </p>
      </Card>
    );
  }

  const { session, tab, page, uploadFilter } = await uploadListRequest(web, searchParams);
  const [result, users, counts] = await Promise.all([
    db.getCulinariesPage({ tenantId: tenant.id, ...uploadFilter, page, pageSize: DEFAULT_PAGE_SIZE }),
    db.getUsers(tenant.id),
    db.countUploads("culinary", tenant.id, session.userId),
  ]);
  const items = result.items;
  const userMap = new Map(users.map((u) => [u.id, u]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e3e8ee]">
        <div>
          <h1 className="text-2xl font-light tracking-tight text-[#0d253d]">
            Kuliner & Gastronomi — {tenant.name}
          </h1>
          <p className="text-xs text-[#64748d]">
            Kelola resto seafood pesisir, kafe lereng, jajanan tradisional, dan menu khas daerah.
          </p>
        </div>

        <AddContentButton web={web} moduleKey="culinary" />
      </div>

      <Card variant="light" className="p-0 overflow-hidden">
        <UploadTabs basePath={`/${web}/dashboard/culinary`} active={tab} counts={counts} />
        <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#f6f9fc] text-[#64748d] font-semibold border-b border-[#e3e8ee]">
            <tr>
              <th className="py-3 px-4">Nama Usaha Kuliner</th>
              <th className="py-3 px-4">Jenis Kuliner</th>
              <th className="py-3 px-4">Rentang Harga</th>
              <th className="py-3 px-4">Diunggah Oleh</th>
              <th className="py-3 px-4">Terakhir Diperbarui</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e3e8ee]">
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#64748d]">
                  {emptyUploadsText(tab, "tempat kuliner")}
                </td>
              </tr>
            )}
            {items.map((i) => {
              const author = userMap.get(i.createdById);
              const href = `/${web}/dashboard/culinary/${i.id}`;
              return (
                <tr key={i.id} className="hover:bg-[#f6f9fc]/50">
                  <td className="py-3 px-4 font-medium text-[#0d253d]">
                    <Link href={href} className="block truncate max-w-xs hover:text-[#533afd]">
                      {i.name}
                    </Link>
                    <span className="text-[10px] text-[#64748d]">{i.location}</span>
                  </td>
                  <td className="py-3 px-4 text-[#64748d]">{i.culinaryType}</td>
                  <td className="py-3 px-4 font-medium text-[#0d253d] tnum">{i.priceRange}</td>
                  <td className="py-3 px-4">
                    <UploaderAvatar
                      name={author?.name || "Pengguna"}
                      avatarUrl={author?.avatarUrl}
                      timestamp={i.createdAt}
                      compact
                    />
                  </td>
                  <td className="py-3 px-4 text-[#0d253d] whitespace-nowrap">{formatIndonesianDate(i.updatedAt)}</td>
                  <td className="py-3 px-4 text-right">
                    <ContentRowAction
                      href={href}
                      canEdit={canEditContent(session, i)}
                      uploaderName={author?.name}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </Card>

      <PaginationBar
        page={result.page}
        pageSize={DEFAULT_PAGE_SIZE}
        total={result.total}
        noun="tempat kuliner"
        hrefForPage={pageHref(uploadTabHref(`/${web}/dashboard/culinary`, tab))}
      />
    </div>
  );
}
