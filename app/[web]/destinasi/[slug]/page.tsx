import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  MapPin,
  Clock,
  Ticket,
  ArrowLeft,
  CheckCircle2,
  Landmark,
} from "lucide-react";
import { isWebSlug, resolveCurrentTenant } from "@/lib/tenant/resolver";
import { db } from "@/lib/db";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { ContactSocialLinks } from "@/components/shared/contact-social-links";
import { ImageSlider } from "@/components/shared/image-slider";
import { canOptimizeImage } from "@/lib/destination-images";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  formatRupiah,
  formatIndonesianDate,
} from "@/lib/utils";
import { SiteFooter } from "../../site-footer";

export default async function ScopedDestinationDetailPage({
  params,
}: {
  params: Promise<{ web: string; slug: string }>;
}) {
  const { web, slug } = await params;
  if (!isWebSlug(web)) {
    notFound();
  }

  const tenant = await resolveCurrentTenant(web);
  if (!tenant) notFound();

  const destination = await db.getDestinationBySlug(tenant.id, slug);
  if (!destination) {
    notFound();
  }
  const attractions = await db.getAttractions(destination.id);

  // Uploader shown under the title, and on related cards
  const allUsers = await db.getUsers();
  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  const creator = userMap.get(destination.createdById);

  // Related destinations
  const allDestinations = await db.getDestinations({
    tenantId: tenant.id,
    status: "PUBLISHED",
  });
  const related = allDestinations
    .filter((d) => d.id !== destination.id)
    .slice(0, 3);

  return (
    <div className="min-h-screen bg-white text-[#0d253d] font-sans flex flex-col">
      {/* Detail Page Header (stays at the top while scrolling) */}
      <div className="sticky top-0 z-50 h-14 px-6 flex items-center bg-white/85 backdrop-blur-md border-b border-[#e3e8ee]">
        <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3">
          <Link
            href={`/${web}/destinasi`}
            className="inline-flex items-center gap-1.5 text-xs text-[#533afd] hover:underline font-medium min-w-0"
          >
            <ArrowLeft className="h-4 w-4 flex-shrink-0" />
            <span className="truncate">Kembali ke Destinasi {tenant.name}</span>
          </Link>

          <WhatsAppButton
            phone={destination.whatsappNumber}
            label="Tanya via WhatsApp"
            size="sm"
            className="flex-shrink-0"
            message={`Halo, saya ingin menanyakan tentang destinasi: ${destination.name}`}
          />
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-10 flex-1 space-y-10">
        {/* Title, Badges & Metadata */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="subdued">{destination.category}</Badge>
          </div>

          <h1 className="display-xl text-[#0d253d]">{destination.name}</h1>

          {/* Primary Metadata & Uploader Info */}
          <div className="flex flex-wrap items-center gap-y-2 gap-x-5 text-xs text-[#64748d] pt-1 border-b border-[#e3e8ee] pb-4">
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#533afd]" />
              <span>{destination.address}, {destination.city}, {destination.province}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#533afd]" />
              <span>{destination.openingHours}</span>
            </span>
            <span className="flex items-center gap-1.5 font-medium text-[#0d253d]">
              <Ticket className="h-3.5 w-3.5 text-[#533afd]" />
              <span>{formatRupiah(destination.ticketPrice)} per orang</span>
            </span>

            {/* Uploader Quick Attribution Bar */}
            <div className="flex items-center gap-2 pl-3 border-l border-[#e3e8ee]">
              <div className="relative w-6 h-6 rounded-full overflow-hidden bg-[#e3e8ee] border border-white shadow-xs flex items-center justify-center text-[10px] font-semibold text-[#1c1e54] flex-shrink-0">
                {creator?.avatarUrl ? (
                  <Image
                    src={creator.avatarUrl}
                    alt={creator.name}
                    fill
                    className="object-cover"
                    sizes="24px"
                  />
                ) : (
                  <span>{creator?.name ? creator.name.slice(0, 2).toUpperCase() : "ST"}</span>
                )}
              </div>
              <span className="text-[#0d253d] text-xs">
                Diunggah oleh <strong className="font-semibold text-[#533afd]">{creator?.name || "Staf Pengelola"}</strong>
              </span>
              <span className="text-[11px] text-[#64748d]">· {formatIndonesianDate(destination.createdAt)}</span>
            </div>
          </div>
        </div>

        {/* Main Photo Slider (main photo first, then the gallery) */}
        <ImageSlider
          images={[destination.mainImage, ...destination.gallery]}
          alt={destination.name}
          className="aspect-[16/9] md:aspect-[21/9] rounded-2xl shadow-[0_8px_24px_rgba(0,55,112,0.08)]"
        />

        {/* Content Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-8">
            <div className="prose prose-slate max-w-none text-sm text-[#273951] leading-relaxed space-y-4">
              <h2 className="text-lg font-medium text-[#0d253d] border-b border-[#e3e8ee] pb-2">
                Tentang Destinasi
              </h2>
              <p>{destination.description}</p>
            </div>

            {attractions.length > 0 && (
              <div id="dtw" className="space-y-4 scroll-mt-20">
                <div className="border-b border-[#e3e8ee] pb-2">
                  <h2 className="text-lg font-medium text-[#0d253d] flex items-center gap-2">
                    <Landmark className="h-5 w-5 text-[#533afd]" />
                    Daya Tarik Wisata (DTW)
                  </h2>
                  <p className="text-xs text-[#64748d] mt-0.5">
                    {attractions.length} DTW di {destination.name}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {attractions.map((a, index) => (
                    <Card key={a.id} id={`dtw-${a.id}`} variant="light" className="p-0 overflow-hidden flex flex-col scroll-mt-20">
                      <div className="relative aspect-[16/10] bg-[#e3e8ee] flex items-center justify-center">
                        {a.image ? (
                          <Image src={a.image} alt={a.name} fill unoptimized className="object-cover" />
                        ) : (
                          <Landmark className="h-8 w-8 text-[#64748d]" />
                        )}
                        <span className="absolute top-3 left-3 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm text-xs font-semibold text-[#533afd] flex items-center justify-center shadow-sm">
                          {index + 1}
                        </span>
                      </div>
                      <div className="p-4 flex-1 flex flex-col gap-2">
                        {a.category && (
                          <Badge variant="subdued" className="self-start">
                            {a.category}
                          </Badge>
                        )}
                        <h3 className="text-sm font-medium text-[#0d253d]">{a.name}</h3>
                        {a.description && (
                          <p className="text-xs text-[#64748d] leading-relaxed">{a.description}</p>
                        )}
                        <div className="mt-auto pt-3 border-t border-[#e3e8ee]/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="flex items-center gap-1.5 font-medium text-[#0d253d]">
                            <Ticket className="h-3.5 w-3.5 text-[#533afd]" />
                            {a.ticketPrice > 0 ? formatRupiah(a.ticketPrice) : "Gratis"}
                          </span>
                          {a.openingHours && (
                            <span className="flex items-center gap-1.5 text-[#64748d]">
                              <Clock className="h-3.5 w-3.5 text-[#533afd]" />
                              {a.openingHours}
                            </span>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Facilities */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0d253d] uppercase tracking-wider">
                Fasilitas Tersedia
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {destination.facilities.map((f, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2 p-2.5 rounded-lg bg-[#f6f9fc] border border-[#e3e8ee]"
                  >
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                    <span className="text-[#0d253d]">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sticky Ticket & WhatsApp CTA */}
          <div className="lg:col-span-4 space-y-4">
            <Card variant="light" className="p-6 sticky top-20 space-y-5 border-[#e3e8ee] shadow-md">
              <div>
                <span className="text-[10px] text-[#64748d] uppercase tracking-wider block">
                  Tiket Masuk Kawasan
                </span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-2xl font-light text-[#0d253d] tnum">
                    {destination.ticketPrice > 0 ? formatRupiah(destination.ticketPrice) : "Gratis"}
                  </span>
                  {destination.ticketPrice > 0 && <span className="text-xs text-[#64748d]">/ orang</span>}
                </div>
              </div>

              <dl className="space-y-2.5 text-xs pt-4 border-t border-[#e3e8ee]">
                <div className="flex items-start justify-between gap-4">
                  <dt className="flex items-center gap-1.5 text-[#64748d] whitespace-nowrap">
                    <Clock className="h-3.5 w-3.5 text-[#533afd]" />
                    Jam Buka
                  </dt>
                  <dd className="font-medium text-[#0d253d] text-right">{destination.openingHours}</dd>
                </div>
                <div className="flex items-start justify-between gap-4">
                  <dt className="flex items-center gap-1.5 text-[#64748d] whitespace-nowrap">
                    <MapPin className="h-3.5 w-3.5 text-[#533afd]" />
                    Lokasi
                  </dt>
                  <dd className="font-medium text-[#0d253d] text-right">{destination.city}</dd>
                </div>
                {attractions.length > 0 && (
                  <div className="flex items-start justify-between gap-4">
                    <dt className="flex items-center gap-1.5 text-[#64748d] whitespace-nowrap">
                      <Landmark className="h-3.5 w-3.5 text-[#533afd]" />
                      Daya Tarik Wisata
                    </dt>
                    <dd className="text-right">
                      <a href="#dtw" className="font-medium text-[#533afd] hover:underline">
                        {attractions.length} DTW
                      </a>
                    </dd>
                  </div>
                )}
              </dl>

              <WhatsAppButton
                phone={destination.whatsappNumber}
                size="md"
                className="w-full"
                label="Hubungi via WhatsApp"
                message={`Halo, saya ingin menanyakan informasi pemesanan tiket untuk: ${destination.name}`}
              />
              <ContactSocialLinks links={creator?.socialLinks} name={creator?.name} />
            </Card>
          </div>
        </div>

        {/* Related Destinations */}
        {related.length > 0 && (
          <div className="pt-8 border-t border-[#e3e8ee] space-y-6">
            <h2 className="display-md text-[#0d253d]">
              Rekomendasi Destinasi Terkait Lainnya
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((d) => {
                const relatedUploader = userMap.get(d.createdById);
                return (
                  <Card
                    key={d.id}
                    variant="light"
                    className="p-0 overflow-hidden flex flex-col justify-between group hover:shadow-[0_8px_24px_rgba(0,55,112,0.08)] transition-all"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-[#e3e8ee]">
                        <Image
                          src={d.mainImage}
                          alt={d.name}
                          fill
                          unoptimized={!canOptimizeImage(d.mainImage)}
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-4 space-y-1.5">
                        <h4 className="font-medium text-xs text-[#0d253d]">{d.name}</h4>
                        <span className="text-xs font-semibold text-[#533afd] tnum">
                          {formatRupiah(d.ticketPrice)}
                        </span>

                        {/* Uploader Attribution on Related Card */}
                        <div className="pt-2 mt-2 border-t border-[#e3e8ee]/70 flex items-center gap-2 text-xs">
                          <div className="relative w-5 h-5 rounded-full overflow-hidden bg-[#e3e8ee] flex-shrink-0 border border-white shadow-xs flex items-center justify-center text-[9px] font-semibold text-[#1c1e54]">
                            {relatedUploader?.avatarUrl ? (
                              <Image
                                src={relatedUploader.avatarUrl}
                                alt={relatedUploader.name}
                                fill
                                className="object-cover"
                                sizes="20px"
                              />
                            ) : (
                              <span>{relatedUploader?.name ? relatedUploader.name.slice(0, 2).toUpperCase() : "ST"}</span>
                            )}
                          </div>
                          <span className="text-[11px] text-[#64748d] truncate">
                            {relatedUploader?.name || "Staf Pengelola"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 pt-0">
                      <Link href={`/${web}/destinasi/${d.slug}`}>
                        <Button variant="secondary" size="sm" className="w-full">
                          Lihat Detail
                        </Button>
                      </Link>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </main>

      <SiteFooter tenant={tenant} linkBase={`/${web}`} />
    </div>
  );
}
