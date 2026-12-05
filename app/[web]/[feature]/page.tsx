import { notFound } from "next/navigation";
import { PUBLIC_MODULES } from "@/lib/public-modules";
import PublicWebPage from "../public-page";

export default async function FeaturePage({ params, searchParams }: {
  params: Promise<{ web: string; feature: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { web, feature } = await params;
  const contentModule = PUBLIC_MODULES.find((item) => item.slug === feature);
  if (!contentModule) notFound();
  return <PublicWebPage params={Promise.resolve({ web })} searchParams={searchParams} section={contentModule.section} />;
}