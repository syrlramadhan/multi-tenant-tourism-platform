import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, MapPin } from "lucide-react";
import { db } from "@/lib/db";
import { CONTENT_STORES } from "@/lib/content-module-db";
import { getContentModule, type ContentField } from "@/lib/content-modules";
import { PUBLIC_MODULES, getSpreadsheetGuideUsers } from "@/lib/public-modules";
import { isWebSlug, resolveCurrentTenant } from "@/lib/tenant/resolver";
import { canOptimizeImage } from "@/lib/destination-images";
import { formatIndonesianDate, formatRupiah } from "@/lib/utils";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS } from "@/lib/social-links";
import { ImageSlider } from "@/components/shared/image-slider";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { SocialIcon } from "@/components/shared/social-icon";
import { Badge } from "@/components/ui/badge";
import { SiteFooter } from "../../site-footer";

export default async function PublicFeatureDetailPage({ params, searchParams }: {
  params: Promise<{ web: string; feature: string; id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { web, feature, id } = await params;
  const query = await searchParams;
  if (!isWebSlug(web)) notFound();
  const tenant = await resolveCurrentTenant(web);
  const publicModule = PUBLIC_MODULES.find((module) => module.slug === feature);
  if (!tenant || !publicModule || publicModule.section === "destinasi") notFound();
  if (publicModule.feature && tenant.features[publicModule.feature] === false) notFound();

  const contentModule = publicModule.feature
    ? getContentModule(publicModule.feature === "tour_guides" ? "tour-guides" : publicModule.feature)
    : undefined;
  let record: Record<string, unknown>;
  let fields: ContentField[];
  let titleField = "name";
  let portrait = false;
  let member: Awaited<ReturnType<typeof db.getUsers>>[number] | undefined;

  if (publicModule.section === "dosen") {
    const lecturer = (await db.getLecturers()).find((item) => item.id === id);
    if (!lecturer) notFound();
    record = { ...lecturer };
    fields = [
      { key: "nidn", label: "NIDN", type: "text", section: "detail" },
      { key: "position", label: "Jabatan", type: "text", section: "info" },
      { key: "expertise", label: "Bidang Keahlian", type: "text", section: "detail" },
      { key: "email", label: "Email", type: "text", section: "detail" },
      { key: "photoUrl", label: "Foto", type: "image", section: "media" },
    ];
    portrait = true;
  } else {
    if (!contentModule) notFound();
    const item = await CONTENT_STORES[contentModule.key].getById(id);
    if (!item && contentModule.key === "tour-guides") {
      member = getSpreadsheetGuideUsers(await db.getUsers(), tenant.id).find((user) => user.id === id);
      if (!member) notFound();
      record = { name: member.name, username: member.username, phone: member.phone, avatarUrl: member.avatarUrl };
      fields = [
        { key: "username", label: "NIM", type: "text", section: "detail" },
        { key: "phone", label: "WhatsApp", type: "phone", section: "detail" },
        { key: "avatarUrl", label: "Foto", type: "image", section: "media" },
      ];
    } else {
      if (!item || item.tenantId !== tenant.id) notFound();
      record = { ...item };
      if (record.status !== "PUBLISHED") notFound();
      fields = contentModule.fields;
      titleField = contentModule.titleField;
    }
    portrait = contentModule.key === "tour-guides";
  }

  const text = (key: string) => typeof record[key] === "string" ? String(record[key]) : "";
  const title = text(titleField) || publicModule.label;
  const description = text("description");
  const phone = text("whatsappNumber") || text("phone");
  const photos = [...new Set(fields.flatMap((field) => {
    const value = record[field.key];
    if (field.type === "image" && typeof value === "string" && value) return [value];
    if (field.type === "images" && Array.isArray(value)) {
      return value.filter((image): image is string => typeof image === "string" && !!image);
    }
    return [];
  }))];
  const category = ["accommodationType", "culinaryType", "vehicleType", "category", "documentationType", "position"]
    .map(text).find(Boolean) || publicModule.label;
  const location = text("location") || text("address");
  const creator = text("createdById") ? await db.getUserById(text("createdById")) : null;
  const details = fields.filter((field) => {
    const value = record[field.key];
    return field.key !== titleField && field.key !== "description" && field.type !== "image" && field.type !== "images"
      && field.type !== "link" && value !== undefined && value !== null && value !== ""
      && (!Array.isArray(value) || value.length > 0);
  });
  const mediaLinks = fields.filter((field) => field.type === "link" && /^https?:\/\//.test(text(field.key)));
  const pageQuery = new URLSearchParams();
  for (const key of publicModule.section === "tour-guides" ? ["halaman", "anggota"] : ["halaman"]) {
    const page = Number(query[key]);
    if (Number.isInteger(page) && page > 1) pageQuery.set(key, String(page));
  }
  const listHref = `/${web}/${publicModule.slug}${pageQuery.size ? `?${pageQuery}` : ""}${member ? "#anggota-tim" : ""}`;

  return (
    <div className="min-h-screen bg-white text-[#0d253d] font-sans flex flex-col">
      <header className="sticky top-0 z-50 border-b border-[#e3e8ee] bg-white/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto min-h-14 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link href={listHref} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#533afd] hover:underline min-w-0">
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="break-words">Kembali ke {publicModule.label} {tenant.name}</span>
          </Link>
          <WhatsAppButton phone={phone} label="Tanya via WhatsApp" size="sm" message={`Halo, saya ingin menanyakan tentang ${publicModule.label.toLowerCase()}: ${title}`} />
        </div>
      </header>

      <main className="w-full max-w-6xl mx-auto px-6 py-10 flex-1 min-w-0 space-y-8">
        <div className="space-y-3.5">
          <Badge variant="subdued">{category}</Badge>
          <h1 className="text-3xl md:text-4xl font-light leading-tight break-words">{title}</h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#64748d] border-b border-[#e3e8ee] pb-4">
            {location && <span className="flex items-start gap-1.5 min-w-0"><MapPin className="h-3.5 w-3.5 shrink-0 text-[#533afd]" /><span className="break-words">{location}</span></span>}
            {creator && <span>Diunggah oleh <strong className="font-medium text-[#533afd]">{creator.name}</strong>{text("createdAt") && ` · ${formatIndonesianDate(text("createdAt"))}`}</span>}
          </div>
        </div>

        {photos.length > 0 && (portrait ? (
          <div className="relative aspect-[4/3] max-w-2xl mx-auto bg-[#f6f9fc] overflow-hidden rounded-lg">
            <Image src={photos[0]} alt={title} fill preload unoptimized={!canOptimizeImage(photos[0])} sizes="(max-width: 768px) 100vw, 672px" className="object-contain" />
          </div>
        ) : (
          <ImageSlider images={photos} alt={title} className="aspect-[16/9] md:aspect-[21/9] rounded-lg" />
        ))}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 min-w-0 space-y-8">
            {description && <section className="space-y-4">
              <h2 className="text-lg font-medium border-b border-[#e3e8ee] pb-2">Tentang {publicModule.label}</h2>
              <p className="text-sm text-[#273951] whitespace-pre-wrap break-words leading-relaxed">{description}</p>
            </section>}
            {details.length > 0 && <section className="space-y-4">
              <h2 className="text-lg font-medium border-b border-[#e3e8ee] pb-2">Informasi {publicModule.label}</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                {details.map((field) => {
                  const value = record[field.key];
                  const formatted = field.type === "number" && typeof value === "number" ? formatRupiah(value)
                    : field.type === "date" && typeof value === "string" ? formatIndonesianDate(value)
                    : Array.isArray(value) ? value.join(", ") : String(value);
                  return <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2" : "min-w-0"}>
                    <dt className="text-xs text-[#64748d] mb-1">{field.label.replace(" (pisahkan dengan koma)", "")}</dt>
                    <dd className="text-[#273951] whitespace-pre-wrap break-words leading-relaxed">{field.key === "email" ? <a href={`mailto:${formatted}`} className="text-[#533afd] hover:underline">{formatted}</a> : formatted}</dd>
                  </div>;
                })}
              </dl>
            </section>}
            {mediaLinks.length > 0 && <div className="flex flex-wrap gap-4">
              {mediaLinks.map((field) => <a key={field.key} href={text(field.key)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm text-[#533afd] hover:underline">
                <ExternalLink className="h-4 w-4" />{field.key === "mediaUrl" ? "Buka Media" : "Media Sosial"}
              </a>)}
            </div>}
            {member && <div className="flex flex-wrap gap-3">
              {SOCIAL_PLATFORMS.map((platform) => member.socialLinks?.[platform] ? <a key={platform} href={member.socialLinks[platform]} target="_blank" rel="noopener noreferrer" aria-label={SOCIAL_LABELS[platform]} title={SOCIAL_LABELS[platform]} className="text-[#533afd]">
                <SocialIcon platform={platform} className="h-5 w-5" />
              </a> : null)}
            </div>}
          </div>
          {phone && <aside className="lg:col-span-4 min-w-0 border-t lg:border-t-0 lg:border-l border-[#e3e8ee] pt-5 lg:pt-0 lg:pl-6">
            <div className="lg:sticky lg:top-24 space-y-4">
              <h2 className="text-lg font-medium">Kontak</h2>
              <p className="text-sm text-[#64748d] break-words">{title}</p>
              <WhatsAppButton phone={phone} label="Hubungi via WhatsApp" className="w-full" message={`Halo, saya ingin menanyakan tentang ${publicModule.label.toLowerCase()}: ${title}`} />
            </div>
          </aside>}
        </div>
      </main>
      <SiteFooter tenant={tenant} linkBase={`/${web}`} />
    </div>
  );
}