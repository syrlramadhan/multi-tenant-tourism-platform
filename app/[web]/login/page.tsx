import { notFound } from "next/navigation";
import { isWebSlug, resolveCurrentTenant } from "@/lib/tenant/resolver";
import { WebLoginClient } from "./login-client";

export default async function WebLoginPage({
  params,
}: {
  params: Promise<{ web: string }>;
}) {
  const { web } = await params;
  if (!isWebSlug(web)) {
    notFound();
  }

  const tenant = await resolveCurrentTenant(web);
  if (!tenant) {
    notFound();
  }

  return (
    <WebLoginClient
      web={web}
      tenant={tenant}
      showDemoAccounts={process.env.SHOW_DEMO_ACCOUNTS === "true"}
    />
  );
}
