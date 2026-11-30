import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { WEB_SLUGS, resolveTenantFromWebParam } from "@/lib/tenant/resolver";

export default async function LegacyDestinationRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  for (const web of WEB_SLUGS.slice(1)) {
    if (await db.getDestinationBySlug(resolveTenantFromWebParam(web), slug)) {
      redirect(`/${web}/destinasi/${slug}`);
    }
  }
  redirect(`/web-a/destinasi/${slug}`);
}
