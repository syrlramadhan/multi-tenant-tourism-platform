import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  MapPin,
  Languages,
  Award,
  Sparkles,
  ArrowRight,
  Phone,
  Mail,
  IdCard,
  CalendarDays,
  Landmark,
  ShoppingBag,
  Camera,
  Search,
  RotateCcw,
} from "lucide-react";
import { isWebSlug, resolveCurrentTenant } from "@/lib/tenant/resolver";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { LecturerPhoto } from "@/components/shared/lecturer-photo";
import { SocialIcon } from "@/components/shared/social-icon";
import { PaginationBar } from "@/components/ui/pagination";
import { formatRupiah, formatIndonesianDate } from "@/lib/utils";
import { canOptimizeImage } from "@/lib/destination-images";
import { normalizeIndonesianProvince } from "@/lib/indonesia-provinces";
import { SOCIAL_LABELS, SOCIAL_PLATFORMS } from "@/lib/social-links";
import { PUBLIC_MODULES, getSpreadsheetGuideUsers, type PublicSection } from "@/lib/public-modules";
import { PublicHeader } from "./public-header";
import { SiteFooter } from "./site-footer";

// Each feature page paginates through ?halaman=2.
const SECTION_PAGE_SIZE = {
  destinasi: 6,
  akomodasi: 4,
  fashion: 6,
  kendaraan: 4,
  kuliner: 4,
  "tour-guides": 6,
  umkm: 6,
  dokumentasi: 6,
} as const;
type SectionId = keyof typeof SECTION_PAGE_SIZE;
const GUIDE_TEAM_PAGE_SIZE = 12;
const TOURISM_SEARCH_PAGE_SIZE = 6;

const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

export default async function PublicWebPage({
  params,
  searchParams,
  section,
}: {
  params: Promise<{ web: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
  section?: PublicSection;
}) {
  const { web } = await params;
  const query = await searchParams;
  if (!isWebSlug(web)) {
    notFound();
  }

  const tenant = await resolveCurrentTenant(web);
  if (!tenant) {
    notFound();
  }

  const { settings, features } = tenant;
  const currentModule = PUBLIC_MODULES.find((item) => item.section === section);
  if (currentModule?.feature && features[currentModule.feature] === false) notFound();
  const visibleModules = PUBLIC_MODULES.filter((item) => !item.feature || features[item.feature] !== false);
  const tourismEnabled = !section && features.destinations !== false;
  const searchValue = (key: string) => typeof query[key] === "string" ? query[key].trim().slice(0, 120) : "";
  const tourismQuery = searchValue("q");
  const tourismCategory = searchValue("kategori");
  const tourismProvince = normalizeIndonesianProvince(searchValue("provinsi")) ?? searchValue("provinsi");
  const tourismType = searchValue("jenis") === "dtw" ? "attractions" : searchValue("jenis") === "destinasi" ? "destinations" : "all";
  const hasTourismSearch = typeof query.q === "string" || !!(tourismCategory || tourismProvince || tourismType !== "all");
  const emptyPage = { items: [], total: 0, page: 1 };
  const publishedPage = (section: SectionId) => ({
    tenantId: tenant.id,
    status: "PUBLISHED" as const,
    page: Number(query.halaman),
    pageSize: SECTION_PAGE_SIZE[section],
  });

  // Retrieve published content for this tenant (lecturers are one global list, the same on every website)
  const [
    allUsers,
    destinationPage,
    accommodationPage,
    fashionPage,
    vehiclePage,
    culinaryPage,
    tourGuidePage,
    groceryPage,
    documentationPage,
    lecturers,
    tourismFilters,
    tourismPage,
  ] =
    await Promise.all([
      section === "destinasi" || section === "tour-guides" ? db.getUsers() : [],
      section === "destinasi" ? db.getDestinationsPage(publishedPage("destinasi")) : emptyPage,
      section === "akomodasi" ? db.getAccommodationsPage(publishedPage("akomodasi")) : emptyPage,
      section === "fashion" ? db.getFashionPage(publishedPage("fashion")) : emptyPage,
      section === "kendaraan" ? db.getVehiclesPage(publishedPage("kendaraan")) : emptyPage,
      section === "kuliner" ? db.getCulinariesPage(publishedPage("kuliner")) : emptyPage,
      section === "tour-guides" ? db.getTourGuidesPage(publishedPage("tour-guides")) : emptyPage,
      section === "umkm" ? db.getGroceriesPage(publishedPage("umkm")) : emptyPage,
      section === "dokumentasi" ? db.getDocumentationsPage(publishedPage("dokumentasi")) : emptyPage,
      section === "dosen" ? db.getLecturers() : [],
      tourismEnabled ? db.getPublicTourismFilters(tenant.id) : { categories: [], provinces: [] },
      tourismEnabled && hasTourismSearch ? db.getPublicTourismPage({
        tenantId: tenant.id, search: tourismQuery, type: tourismType, category: tourismCategory,
        province: tourismProvince, page: Number(query.halaman), pageSize: TOURISM_SEARCH_PAGE_SIZE,
      }) : emptyPage,
    ]);
  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  const destinations = destinationPage.items;
  const accommodations = accommodationPage.items;
  const culinaries = culinaryPage.items;
  const vehicles = vehiclePage.items;
  const fashionItems = fashionPage.items;
  const tourGuides = tourGuidePage.items;
  const groceries = groceryPage.items;
  const documentations = documentationPage.items;
  const heroFallback = currentModule && ("heroImage" in currentModule ? currentModule.heroImage : currentModule.image);
  const heroImage = section ? ({
    destinasi: destinations[0]?.mainImage,
    akomodasi: accommodations[0]?.images[0],
    fashion: fashionItems[0]?.images[0],
    kendaraan: vehicles[0]?.images[0],
    kuliner: culinaries[0]?.images[0],
    "tour-guides": undefined,
    umkm: groceries[0]?.images[0],
    dokumentasi: documentations[0]?.gallery[0],
    dosen: undefined,
  }[section] || heroFallback) : undefined;
  const guideTeam = getSpreadsheetGuideUsers(allUsers, tenant.id)
    .map((u) => ({
      ...u,
      isCoordinator: u.tenantMemberships.some((m) => m.tenantId === tenant.id && m.role === "WEBSITE_ADMIN"),
      socials: SOCIAL_PLATFORMS.flatMap((platform) => {
        const url = u.socialLinks?.[platform];
        return url ? [{ platform, url }] : [];
      }),
    }))
    .sort((a, b) => Number(b.isCoordinator) - Number(a.isCoordinator) || a.name.localeCompare(b.name, "id"));
  const requestedTeamPage = Number(query.anggota);
  const teamTotalPages = Math.max(1, Math.ceil(guideTeam.length / GUIDE_TEAM_PAGE_SIZE));
  const teamPage = Number.isInteger(requestedTeamPage) && requestedTeamPage > 0
    ? Math.min(requestedTeamPage, teamTotalPages)
    : 1;
  const visibleTeam = guideTeam.slice((teamPage - 1) * GUIDE_TEAM_PAGE_SIZE, teamPage * GUIDE_TEAM_PAGE_SIZE);

  const sectionPageHref = (section: SectionId) => (page: number) => {
    const slug = PUBLIC_MODULES.find((item) => item.section === section)!.slug;
    const pageQuery = new URLSearchParams();
    if (page > 1) pageQuery.set("halaman", String(page));
    if (section === "tour-guides" && teamPage > 1) pageQuery.set("anggota", String(teamPage));
    return `/${web}/${slug}${pageQuery.size ? `?${pageQuery}` : ""}`;
  };
  const teamPageHref = (page: number) => {
    const pageQuery = new URLSearchParams();
    if (tourGuidePage.page > 1) pageQuery.set("halaman", String(tourGuidePage.page));
    if (page > 1) pageQuery.set("anggota", String(page));
    return `/${web}/tour-guides${pageQuery.size ? `?${pageQuery}` : ""}#anggota-tim`;
  };
  const sectionPagination = (
    section: SectionId,
    result: { page: number; total: number },
    noun: string,
    className?: string
  ) => (
    <PaginationBar
      className={className}
      page={result.page}
      pageSize={SECTION_PAGE_SIZE[section]}
      total={result.total}
      noun={noun}
      showSinglePage={section === "tour-guides"}
      hrefForPage={sectionPageHref(section)}
    />
  );
  const detailHref = (id: string) => {
    const pageQuery = new URLSearchParams();
    const contentPage = Number(query.halaman);
    if (Number.isInteger(contentPage) && contentPage > 1) pageQuery.set("halaman", String(contentPage));
    if (section === "tour-guides" && teamPage > 1) pageQuery.set("anggota", String(teamPage));
    return `/${web}/${currentModule!.slug}/${encodeURIComponent(id)}${pageQuery.size ? `?${pageQuery}` : ""}`;
  };
  const detailLink = (id: string) => (
    <Link href={detailHref(id)} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#533afd] hover:underline">
      Detail <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
  const tourismPageHref = (page: number) => {
    const pageQuery = new URLSearchParams();
    if (tourismQuery) pageQuery.set("q", tourismQuery);
    if (tourismType !== "all") pageQuery.set("jenis", tourismType === "attractions" ? "dtw" : "destinasi");
    if (tourismCategory) pageQuery.set("kategori", tourismCategory);
    if (tourismProvince) pageQuery.set("provinsi", tourismProvince);
    if (page > 1) pageQuery.set("halaman", String(page));
    return `/${web}${pageQuery.size ? `?${pageQuery}` : ""}#jelajah`;
  };

  return (
    <div className="min-h-screen bg-white text-[#0d253d] font-sans selection:bg-[#533afd] selection:text-white flex flex-col">
      <PublicHeader tenant={tenant} web={web} activeSection={section} />

      {/* Hero header; pt-14 matches the fixed navbar's h-14 so the gradient runs under it */}
      {!section && <header className="relative stripe-hero-mesh border-b border-[#e3e8ee] overflow-hidden pt-24 lg:pt-14">
        {/* Hero Section */}
        <div className="max-w-7xl mx-auto px-6 pt-12 pb-24 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/70 backdrop-blur-sm border border-white text-xs font-medium text-[#533afd] shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Portal Resmi Wisata Terpadu</span>
            </div>

            <h1 className="display-xxl text-[#0d253d] max-w-2xl leading-[1.05]">
              {settings.heroTitle}
            </h1>

            <p className="text-base text-[#273951] font-light max-w-xl leading-relaxed">
              {settings.heroSubtitle}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a href={`/${web}/${visibleModules[0].slug}`}>
                <Button variant="primary" size="lg">
                  Eksplorasi {visibleModules[0].label}
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </a>

              <WhatsAppButton
                phone={settings.contactPhone}
                size="lg"
                label="Konsultasi Perjalanan"
              />
            </div>
          </div>

          <div className="lg:col-span-5 relative">
            <div className="relative rounded-2xl overflow-hidden shadow-[0_8px_32px_rgba(0,55,112,0.14)] border border-white/60 aspect-[4/3] bg-[#e3e8ee]">
              <Image
                src={settings.heroBannerUrl}
                alt={settings.siteName}
                fill
                priority
                unoptimized={!canOptimizeImage(settings.heroBannerUrl)}
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-6 text-white">
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-white/80 block">
                    Kawasan Terpilih
                  </span>
                  <span className="text-base font-medium">{settings.siteName}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>}

      {currentModule && (
        <header className="relative isolate mt-[100px] lg:mt-14 h-[min(420px,48svh)] overflow-hidden bg-[#0d253d] text-white">
          <Image
            src={heroImage ?? currentModule.image}
            alt=""
            fill
            preload
            sizes="100vw"
            unoptimized={!canOptimizeImage(heroImage ?? currentModule.image)}
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-black/10" />
          <div className="relative max-w-7xl mx-auto h-full px-6 py-8 sm:py-10 lg:py-12 flex flex-col justify-end gap-3 [@media(max-height:500px)]:py-4">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-white/90">
              <a href={`/${web}`} className="hover:text-white hover:underline">{settings.siteName}</a>
              <span aria-hidden="true">/</span>
              <span aria-current="page">{currentModule.label}</span>
            </nav>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-light leading-tight tracking-normal break-words">
              {currentModule.label}
            </h1>
            <p className="max-w-lg text-sm sm:text-base leading-relaxed text-white/95 [@media(max-height:500px)]:hidden">
              {currentModule.heroDescription}
            </p>
          </div>
        </header>
      )}

      {/* Main Content Sections */}
      <main className={`flex-1 space-y-24 ${section ? "py-10 sm:py-12" : "py-16"}`}>
        {tourismEnabled && (
          <section id="jelajah" className="max-w-7xl mx-auto px-6 space-y-6 scroll-mt-28">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-light text-[#0d253d]">Jelajah Destinasi &amp; DTW</h2>
              {hasTourismSearch && <Link href={`/${web}#jelajah`} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#533afd] hover:underline">
                <RotateCcw className="h-3.5 w-3.5" />Reset
              </Link>}
            </div>
            <form key={JSON.stringify([tourismQuery, tourismType, tourismCategory, tourismProvince])} action={`/${web}#jelajah`} method="get" role="search" aria-label="Cari destinasi atau DTW" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div className="sm:col-span-2 min-w-0">
                <label htmlFor="tourism-query" className="block text-xs font-medium text-[#273951] mb-1.5">Cari destinasi atau DTW</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748d]" />
                  <Input id="tourism-query" name="q" type="search" defaultValue={tourismQuery} maxLength={120} placeholder="Nama destinasi atau DTW" className="h-11 pl-10" />
                </div>
              </div>
              <div className="min-w-0">
                <label htmlFor="tourism-type" className="block text-xs font-medium text-[#273951] mb-1.5">Jenis</label>
                <select id="tourism-type" name="jenis" defaultValue={tourismType === "attractions" ? "dtw" : tourismType === "destinations" ? "destinasi" : "semua"} className="h-11 w-full min-w-0 rounded-lg border border-[#e3e8ee] bg-white px-3 text-sm text-[#273951] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#533afd]/40">
                  <option value="semua">Semua</option>
                  <option value="destinasi">Destinasi</option>
                  <option value="dtw">DTW</option>
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="tourism-category" className="block text-xs font-medium text-[#273951] mb-1.5">Kategori</label>
                <select id="tourism-category" name="kategori" defaultValue={tourismCategory} className="h-11 w-full min-w-0 rounded-lg border border-[#e3e8ee] bg-white px-3 text-sm text-[#273951] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#533afd]/40">
                  <option value="">Semua kategori</option>
                  {tourismFilters.categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </div>
              <div className="min-w-0">
                <label htmlFor="tourism-province" className="block text-xs font-medium text-[#273951] mb-1.5">Provinsi</label>
                <select id="tourism-province" name="provinsi" defaultValue={tourismProvince} className="h-11 w-full min-w-0 rounded-lg border border-[#e3e8ee] bg-white px-3 text-sm text-[#273951] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#533afd]/40">
                  <option value="">Semua provinsi</option>
                  {tourismFilters.provinces.map((province) => <option key={province} value={province}>{province}</option>)}
                </select>
              </div>
              <Button type="submit" className="h-11 w-full"><Search className="h-4 w-4" />Cari</Button>
            </form>
            {hasTourismSearch && <div className="space-y-5">
              <p role="status" className="text-sm text-[#64748d]">{tourismPage.total} hasil ditemukan</p>
              {tourismPage.items.length > 0 ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {tourismPage.items.map((item) => (
                  <Link key={`${item.type}-${item.id}`} href={`/${web}/destinasi/${item.destinationSlug}${item.type === "attraction" ? `#dtw-${item.id}` : ""}`} className="group border border-[#e3e8ee] rounded-lg overflow-hidden flex flex-col min-w-0 hover:shadow-sm transition-shadow">
                    <div className="relative aspect-[16/9] bg-[#f6f9fc] flex items-center justify-center">
                      {item.image ? <Image src={item.image} alt={item.name} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" unoptimized={!canOptimizeImage(item.image)} className="object-cover" /> : <Landmark className="h-8 w-8 text-[#64748d]" />}
                    </div>
                    <div className="p-5 flex-1 flex flex-col gap-3">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="subdued">{item.type === "attraction" ? "DTW" : "Destinasi"}</Badge>
                        {item.category && <Badge variant="subdued" className="max-w-full whitespace-normal break-words">{item.category}</Badge>}
                      </div>
                      <h3 className="text-base font-medium text-[#0d253d] break-words group-hover:text-[#533afd]">{item.name}</h3>
                      {item.type === "attraction" && <p className="text-xs text-[#64748d] break-words">{item.destinationName}</p>}
                      {item.description && <p className="text-xs text-[#64748d] line-clamp-2 break-words">{item.description}</p>}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="flex items-center gap-1 text-[#64748d]"><MapPin className="h-3.5 w-3.5 shrink-0" />{item.city}</span>
                        <span className="font-medium text-[#533afd]">{item.ticketPrice > 0 ? formatRupiah(item.ticketPrice) : "Gratis"}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div> : <p className="text-sm text-[#273951]">Tidak ada destinasi atau DTW yang sesuai.</p>}
              <PaginationBar page={tourismPage.page} pageSize={TOURISM_SEARCH_PAGE_SIZE} total={tourismPage.total} noun="hasil" showSinglePage hrefForPage={tourismPageHref} />
            </div>}
          </section>
        )}
        {!section && (
          <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleModules.map((item) => (
              <a key={item.slug} href={`/${web}/${item.slug}`} className="group border rounded-lg overflow-hidden">
                <div className="relative aspect-[16/9] bg-[#e3e8ee]">
                  <Image src={item.image} alt={item.label} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover" />
                </div>
                <div className="flex items-center justify-between p-5">
                  <h2 className="text-lg font-medium">{item.label}</h2>
                  <ArrowRight className="h-4 w-4" />
                </div>
              </a>
            ))}
          </div>
        )}
        {section && section !== "dosen" && destinationPage.total + accommodationPage.total + fashionPage.total + vehiclePage.total + culinaryPage.total + tourGuidePage.total + groceryPage.total + documentationPage.total === 0 && !(section === "tour-guides" && guideTeam.length > 0) && (
          <p className="max-w-7xl mx-auto px-6 text-sm text-[#64748d]">Belum ada data {currentModule?.label.toLowerCase()}.</p>
        )}
        {/* SECTION 1: DESTINASI WISATA */}
        {section === "destinasi" && destinationPage.total > 0 && (
          <section id="destinasi" className="max-w-7xl mx-auto px-6 scroll-mt-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
              <div>
                <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block mb-1">
                  Eksplorasi Objek Wisata
                </span>
                <h2 className="display-lg text-[#0d253d]">
                  Destinasi Pilihan & Tempat Menarik
                </h2>
              </div>
              <p className="text-xs text-[#64748d] max-w-md">
                Jelajahi keindahan alam, panorama spektakuler, dan pengalaman wisata tak terlupakan di {settings.siteName}.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {destinations.map((d) => {
                const uploader = userMap.get(d.createdById);
                return (
                  <Card
                    key={d.id}
                    variant="light"
                    className="p-0 overflow-hidden group hover:shadow-[0_8px_24px_rgba(0,55,112,0.1)] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-[#e3e8ee] overflow-hidden">
                        <Image
                          src={d.mainImage}
                          alt={d.name}
                          fill
                          unoptimized={!canOptimizeImage(d.mainImage)}
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                          sizes="(max-width: 768px) 100vw, 33vw"
                        />
                        <div className="absolute top-3 left-3">
                          <Badge variant="subdued" className="bg-white/90 backdrop-blur-sm text-[#0d253d]">
                            {d.category}
                          </Badge>
                        </div>
                      </div>

                      <div className="p-5 space-y-2.5">
                        <h3 className="text-base font-medium text-[#0d253d] group-hover:text-[#533afd] transition-colors">
                          {d.name}
                        </h3>
                        <p className="text-xs text-[#64748d] line-clamp-2 leading-relaxed">
                          {d.shortDescription}
                        </p>

                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748d] pt-1">
                          <MapPin className="h-3.5 w-3.5 text-[#533afd]" />
                          <span>{d.city}, {d.province}</span>
                        </div>
                        {d.attractionCount ? (
                          <div className="flex items-center gap-1.5 text-[11px] text-[#64748d]">
                            <Landmark className="h-3.5 w-3.5 text-[#533afd]" />
                            <span>{d.attractionCount} Daya Tarik Wisata (DTW)</span>
                          </div>
                        ) : null}

                        {/* Uploader Attribution in Destination Card */}
                        <div className="pt-2.5 mt-2 border-t border-[#e3e8ee]/70 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="relative w-6 h-6 rounded-full overflow-hidden bg-[#e3e8ee] flex-shrink-0 border border-white shadow-xs flex items-center justify-center text-[10px] font-semibold text-[#1c1e54]">
                              {uploader?.avatarUrl ? (
                                <Image
                                  src={uploader.avatarUrl}
                                  alt={uploader.name}
                                  fill
                                  className="object-cover"
                                  sizes="24px"
                                />
                              ) : (
                                <span>{uploader?.name ? uploader.name.slice(0, 2).toUpperCase() : "ST"}</span>
                              )}
                            </div>
                            <div className="truncate">
                              <span className="text-[11px] font-medium text-[#0d253d] block truncate">
                                {uploader?.name || "Staf Pengelola"}
                              </span>
                              <span className="text-[10px] text-[#64748d] block font-light">
                                Diunggah {formatIndonesianDate(d.createdAt)}
                              </span>
                            </div>
                          </div>
                          {/* <span className="text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex-shrink-0">
                            Verified
                          </span> */}
                        </div>
                      </div>
                    </div>

                    <div className="p-5 pt-0 border-t border-[#e3e8ee]/80 mt-4 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-[#64748d] uppercase tracking-wider block">
                          Tiket Masuk
                        </span>
                        <span className="text-sm font-semibold text-[#0d253d] tnum">
                          {formatRupiah(d.ticketPrice)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <WhatsAppButton
                          phone={d.whatsappNumber}
                          label="WA"
                          size="sm"
                          message={`Halo, saya tertarik dengan informasi tiket destinasi: ${d.name}`}
                        />
                        <Link href={`/${web}/destinasi/${d.slug}`}>
                          <Button variant="secondary" size="sm">
                            Detail
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            {sectionPagination("destinasi", destinationPage, "destinasi", "mt-10")}
          </section>
        )}

        {/* SECTION 2: AKOMODASI */}
        {section === "akomodasi" && accommodations.length > 0 && (
          <section id="akomodasi" className="max-w-7xl mx-auto px-6 scroll-mt-20">
            <div className="p-8 md:p-12 card-cream space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-[#9b6829] uppercase tracking-wider block mb-1">
                    Tempat Menginap Istimewa
                  </span>
                  <h2 className="display-lg text-[#0d253d]">
                    Resor, Kabin, & Vila Peristirahatan
                  </h2>
                </div>
                <p className="text-xs text-[#0d253d]/80 max-w-md">
                  Menginap dengan kenyamanan prima dan panorama alami yang memanjakan jiwa.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {accommodations.map((a) => (
                  <div
                    key={a.id}
                    className="bg-white rounded-xl p-5 border border-[#ecd5af] shadow-sm flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="relative aspect-[16/9] rounded-lg overflow-hidden bg-[#e3e8ee]">
                        <Image
                          src={a.images[0] || "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800"}
                          alt={a.name}
                          fill
                          className="object-cover"
                          unoptimized={!!a.images[0] && !canOptimizeImage(a.images[0])}
                        />
                      </div>
                      <Badge variant="subdued">{a.accommodationType}</Badge>
                      <h3 className="text-base font-medium text-[#0d253d]"><Link href={detailHref(a.id)} className="hover:text-[#533afd]">{a.name}</Link></h3>
                      <p className="text-xs text-[#64748d]">{a.description}</p>
                      <div className="text-xs font-semibold text-[#533afd] tnum">
                        {a.priceRange}
                      </div>
                      {detailLink(a.id)}
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#e3e8ee] flex items-center justify-between">
                      <span className="text-xs text-[#64748d] flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {a.location}
                      </span>
                      <WhatsAppButton
                        phone={a.whatsappNumber}
                        label="Reservasi Kamar"
                        size="sm"
                        message={`Halo, saya ingin menanyakan ketersediaan kamar di: ${a.name}`}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {sectionPagination("akomodasi", accommodationPage, "akomodasi")}
            </div>
          </section>
        )}

        {/* SECTION 3: KULINER UNGGULAN */}
        {section === "kuliner" && culinaries.length > 0 && (
          <section id="kuliner" className="max-w-7xl mx-auto px-6 scroll-mt-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
              <div>
                <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block mb-1">
                  Cita Rasa Autentik
                </span>
                <h2 className="display-lg text-[#0d253d]">
                  Kuliner Khas & Tempat Makan
                </h2>
              </div>
              <p className="text-xs text-[#64748d] max-w-md">
                Manjakan lidah dengan sajian rempah khas, hidangan laut segar, dan aroma kopi lokal.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {culinaries.map((c) => (
                <Card key={c.id} variant="light" className="p-5 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="relative aspect-[16/9] rounded-lg overflow-hidden bg-[#e3e8ee]">
                      <Image
                        src={c.images[0] || "https://images.unsplash.com/photo-1559847844-5315695dadae?w=800"}
                        alt={c.name}
                        fill
                        className="object-cover"
                        unoptimized={!!c.images[0] && !canOptimizeImage(c.images[0])}
                      />
                    </div>
                    <Badge variant="subdued">{c.culinaryType}</Badge>
                    <h3 className="text-base font-medium text-[#0d253d]"><Link href={detailHref(c.id)} className="hover:text-[#533afd]">{c.name}</Link></h3>
                    <p className="text-xs text-[#64748d]">{c.description}</p>
                    <div className="text-xs text-[#0d253d]">
                      <strong>Menu Unggulan:</strong> {c.menu}
                    </div>
                    {detailLink(c.id)}
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#e3e8ee] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0d253d] tnum">
                      {c.priceRange}
                    </span>
                    <WhatsAppButton
                      phone={c.whatsappNumber}
                      label="Pesan Meja / Menu"
                      size="sm"
                    />
                  </div>
                </Card>
              ))}
            </div>

            {sectionPagination("kuliner", culinaryPage, "tempat kuliner", "mt-10")}
          </section>
        )}

        {/* SECTION 4: KENDARAAN (Sewa Transportasi) */}
        {section === "kendaraan" && vehicles.length > 0 && (
          <section id="kendaraan" className="max-w-7xl mx-auto px-6 scroll-mt-20">
            <div className="p-8 rounded-2xl bg-[#f6f9fc] border border-[#e3e8ee] space-y-6">
              <div>
                <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block mb-1">
                  Mobilitas & Transportasi
                </span>
                <h2 className="display-lg text-[#0d253d]">
                  Sewa Kendaraan & Kapal Wisata
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {vehicles.map((v) => (
                  <div
                    key={v.id}
                    className="bg-white rounded-xl p-5 border border-[#e3e8ee] flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="relative aspect-[16/9] rounded-lg overflow-hidden bg-[#e3e8ee] mb-3">
                        <Image
                          src={v.images[0] || "/images/seed/mpv-1.webp"}
                          alt={v.serviceName}
                          fill
                          className="object-cover"
                          unoptimized={!!v.images[0] && !canOptimizeImage(v.images[0])}
                        />
                      </div>
                      <Badge variant="subdued">{v.vehicleType}</Badge>
                      <h3 className="text-base font-medium text-[#0d253d]"><Link href={detailHref(v.id)} className="hover:text-[#533afd]">{v.serviceName}</Link></h3>
                      <p className="text-xs text-[#64748d]">{v.description}</p>
                      <span className="text-xs text-[#64748d] block">
                        Kapasitas: {v.capacity} Penumpang
                      </span>
                      {detailLink(v.id)}
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#e3e8ee] flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0d253d] tnum">
                        {formatRupiah(v.rentalPrice)} / hari
                      </span>
                      <WhatsAppButton
                        phone={v.whatsappNumber}
                        label="Sewa Sekarang"
                        size="sm"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {sectionPagination("kendaraan", vehiclePage, "layanan sewa")}
            </div>
          </section>
        )}

        {/* SECTION 5: FASHION */}
        {section === "fashion" && fashionItems.length > 0 && (
          <section id="fashion" className="max-w-7xl mx-auto px-6 space-y-4 scroll-mt-20">
            <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block">
              Cenderamata & Oleh-oleh
            </span>
            <h2 className="text-xl font-light text-[#0d253d]">
              Fashion & Kerajinan Tradisional
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {fashionItems.map((f) => (
                <div
                  key={f.id}
                  className="p-4 rounded-xl border border-[#e3e8ee] bg-white flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-[#e3e8ee] flex-shrink-0">
                      <Image
                        src={f.images[0] || "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=400"}
                        alt={f.name}
                        fill
                        className="object-cover"
                        unoptimized={!!f.images[0] && !canOptimizeImage(f.images[0])}
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-[#533afd] font-medium block">
                        {f.category}
                      </span>
                      <h4 className="text-xs font-medium text-[#0d253d]"><Link href={detailHref(f.id)} className="hover:text-[#533afd]">{f.name}</Link></h4>
                      <span className="text-xs font-semibold text-[#0d253d] tnum">
                        {formatRupiah(f.price)}
                      </span>
                      <div className="mt-1">{detailLink(f.id)}</div>
                    </div>
                  </div>
                  <WhatsAppButton
                    phone={f.whatsappNumber}
                    label="Beli"
                    size="sm"
                  />
                </div>
              ))}
            </div>

            {sectionPagination("fashion", fashionPage, "produk", "pt-2")}
          </section>
        )}

        {/* SECTION 6: TOUR GUIDES & THE WEBSITE'S IMPORTED TEAM */}
        {section === "tour-guides" && (tourGuidePage.total > 0 || guideTeam.length > 0) && (
          <section id="tour-guides" className="max-w-7xl mx-auto px-6 space-y-4 scroll-mt-20">
            <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block">
              Pemandu Wisata
            </span>
            <h2 className="text-xl font-light text-[#0d253d]">
              Tim Pemandu {settings.siteName}
            </h2>

            {tourGuidePage.total > 0 && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {tourGuides.map((guide) => (
                    <Card
                      key={guide.id}
                      variant="light"
                      className="p-0 overflow-hidden group hover:shadow-[0_8px_24px_rgba(0,55,112,0.1)] transition-all flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-[#e3e8ee] overflow-hidden flex items-center justify-center text-3xl font-light text-[#1c1e54]">
                        {guide.profileImage ? (
                          <Image
                            src={guide.profileImage}
                            alt={guide.name}
                            fill
                            className="object-cover object-top group-hover:scale-105 transition-transform duration-300"
                            sizes="(max-width: 768px) 100vw, 33vw"
                            unoptimized={!canOptimizeImage(guide.profileImage)}
                          />
                        ) : (
                          <span>{initials(guide.name)}</span>
                        )}
                        <div className="absolute top-3 left-3">
                          <Badge variant="subdued" className="bg-white/90 backdrop-blur-sm text-[#0d253d]">
                            {guide.experienceYears} Tahun Pengalaman
                          </Badge>
                        </div>
                      </div>

                      <div className="p-5 flex-1 flex flex-col gap-3">
                        <div>
                          <h3 className="text-base font-medium text-[#0d253d]"><Link href={detailHref(guide.id)} className="hover:text-[#533afd]">{guide.name}</Link></h3>
                          <span className="text-xs font-medium text-[#533afd]">{guide.expertise}</span>
                        </div>
                        {guide.description && (
                          <p className="text-xs text-[#64748d] leading-relaxed line-clamp-3">{guide.description}</p>
                        )}
                        <div className="space-y-1.5 text-[11px] text-[#273951] pt-3 border-t border-[#e3e8ee]/70">
                          {guide.location && (
                            <p className="flex items-start gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />
                              <span>{guide.location}</span>
                            </p>
                          )}
                          {guide.languages.length > 0 && (
                            <p className="flex items-start gap-1.5">
                              <Languages className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />
                              <span>{guide.languages.join(", ")}</span>
                            </p>
                          )}
                          {guide.portfolio && (
                            <p className="flex items-start gap-1.5">
                              <Award className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />
                              <span>{guide.portfolio}</span>
                            </p>
                          )}
                        </div>
                        {detailLink(guide.id)}
                        <WhatsAppButton
                          phone={guide.whatsappNumber}
                          label="Hubungi via WhatsApp"
                          size="sm"
                          className="mt-auto w-full"
                        />
                      </div>
                    </Card>
                  ))}
                </div>

                {sectionPagination("tour-guides", tourGuidePage, "pemandu", "pt-2")}
              </>
            )}

            {guideTeam.length > 0 && (
              <div id="anggota-tim" className="space-y-3 pt-4 scroll-mt-28">
                <p className="text-xs text-[#64748d]">
                  {guideTeam.length} anggota tim {settings.siteName}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {visibleTeam.map((u) => (
                    <Card
                      key={u.id}
                      variant="light"
                      className="p-0 overflow-hidden hover:shadow-[0_8px_24px_rgba(0,55,112,0.1)] transition-all flex flex-col"
                    >
                      <div className="h-14 stripe-hero-mesh" />
                      <div className="px-5 pb-5 -mt-10 flex-1 flex flex-col items-center text-center gap-3">
                        <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-[#e3e8ee] ring-4 ring-white shadow-sm flex items-center justify-center text-lg font-medium text-[#1c1e54]">
                          {u.avatarUrl ? (
                            <Image src={u.avatarUrl} alt={u.name} fill sizes="80px" unoptimized={!canOptimizeImage(u.avatarUrl)} className="object-cover" />
                          ) : (
                            <span>{initials(u.name)}</span>
                          )}
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-sm font-medium text-[#0d253d]"><Link href={detailHref(u.id)} className="hover:text-[#533afd]">{u.name}</Link></h3>
                          <Badge variant={u.isCoordinator ? "primary" : "subdued"}>
                            {u.isCoordinator ? "Koordinator" : "Pemandu Wisata"}
                          </Badge>
                        </div>
                        <div className="w-full space-y-1.5 text-[11px] text-[#273951] pt-3 border-t border-[#e3e8ee]/70">
                          {u.username && (
                            <p className="flex items-center justify-center gap-1.5">
                              <IdCard className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />
                              <span>
                                {/^\d+$/.test(u.username) ? "NIM" : "Username"} {u.username}
                              </span>
                            </p>
                          )}
                          {u.phone && (
                            <p className="flex items-center justify-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />
                              <span>{u.phone}</span>
                            </p>
                          )}
                          <p className="flex items-center justify-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />
                            <span>Bergabung {formatIndonesianDate(u.createdAt)}</span>
                          </p>
                        </div>
                        <div className="mt-auto w-full space-y-3">
                          {detailLink(u.id)}
                          {u.socials.length > 0 && (
                            <div className="flex flex-wrap justify-center gap-1.5">
                              {u.socials.map(({ platform, url }) => (
                                <a
                                  key={platform}
                                  href={url}
                                  target="_blank"
                                  rel="noopener noreferrer nofollow ugc"
                                  title={SOCIAL_LABELS[platform]}
                                  aria-label={`${SOCIAL_LABELS[platform]} ${u.name}`}
                                  className="w-8 h-8 rounded-full bg-[#f6f9fc] text-[#273951] hover:bg-[#533afd] hover:text-white transition-colors flex items-center justify-center"
                                >
                                  <SocialIcon platform={platform} className="h-3.5 w-3.5" />
                                </a>
                              ))}
                            </div>
                          )}
                          <WhatsAppButton
                            phone={u.phone}
                            label="Hubungi via WhatsApp"
                            size="sm"
                            className="w-full"
                          />
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
                <PaginationBar
                  page={teamPage}
                  pageSize={GUIDE_TEAM_PAGE_SIZE}
                  total={guideTeam.length}
                  noun="anggota tim"
                  showSinglePage
                  hrefForPage={teamPageHref}
                  className="pt-2"
                />
              </div>
            )}
          </section>
        )}

        {/* SECTION 7: UMKM */}
        {section === "umkm" && groceryPage.total > 0 && (
          <section id="umkm" className="max-w-7xl mx-auto px-6 space-y-5 scroll-mt-20">
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-[#533afd] uppercase block mb-1">Usaha Lokal</span>
                <h2 className="text-xl font-light text-[#0d253d]">UMKM & Kebutuhan Wisata</h2>
              </div>
              <ShoppingBag className="h-5 w-5 text-[#533afd]" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {groceries.map((item) => (
                <Card key={item.id} variant="light" className="p-0 overflow-hidden flex flex-col">
                  {item.images[0] && (
                    <div className="relative aspect-[16/9] bg-[#e3e8ee]">
                      <Image
                        src={item.images[0]}
                        alt={item.storeName}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized={!canOptimizeImage(item.images[0])}
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <h3 className="text-base font-medium text-[#0d253d]"><Link href={detailHref(item.id)} className="hover:text-[#533afd]">{item.storeName}</Link></h3>
                    <p className="text-xs text-[#64748d] line-clamp-3">{item.description}</p>
                    {item.products && (
                      <p className="text-xs text-[#273951]"><strong>Produk:</strong> {item.products}</p>
                    )}
                    {item.address && (
                      <p className="text-xs text-[#64748d] flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#533afd] flex-shrink-0" />{item.address}
                      </p>
                    )}
                    {detailLink(item.id)}
                    <WhatsAppButton phone={item.whatsappNumber} label="Hubungi UMKM" size="sm" className="mt-auto w-full" />
                  </div>
                </Card>
              ))}
            </div>
            {sectionPagination("umkm", groceryPage, "UMKM")}
          </section>
        )}

        {/* SECTION 8: DOKUMENTASI */}
        {section === "dokumentasi" && documentationPage.total > 0 && (
          <section id="dokumentasi" className="max-w-7xl mx-auto px-6 space-y-5 scroll-mt-20">
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-xs font-semibold text-[#533afd] uppercase block mb-1">Cerita & Kegiatan</span>
                <h2 className="text-xl font-light text-[#0d253d]">Dokumentasi</h2>
              </div>
              <Camera className="h-5 w-5 text-[#533afd]" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {documentations.map((item) => (
                <Card key={item.id} variant="light" className="p-0 overflow-hidden flex flex-col">
                  {item.gallery[0] && (
                    <div className="relative aspect-[16/9] bg-[#e3e8ee]">
                      <Image
                        src={item.gallery[0]}
                        alt={item.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized={!canOptimizeImage(item.gallery[0])}
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <Badge variant="subdued">{item.documentationType}</Badge>
                      {item.eventDate && <span className="text-[11px] text-[#64748d]">{formatIndonesianDate(item.eventDate)}</span>}
                    </div>
                    <h3 className="text-base font-medium text-[#0d253d]"><Link href={detailHref(item.id)} className="hover:text-[#533afd]">{item.title}</Link></h3>
                    <p className="text-xs text-[#64748d] line-clamp-3">{item.description}</p>
                    {item.location && <p className="text-xs text-[#64748d]">{item.location}</p>}
                    <div className="mt-auto flex flex-wrap gap-2">
                      {detailLink(item.id)}
                      <a href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-[#533afd] hover:underline">Lihat Media</a>
                      {item.socialMediaLink && <a href={item.socialMediaLink} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-[#533afd] hover:underline">Media Sosial</a>}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
            {sectionPagination("dokumentasi", documentationPage, "dokumentasi")}
          </section>
        )}

        {/* SECTION 9: DOSEN (managed by superadmins, not tied to this website's content) */}
        {section === "dosen" && <section id="dosen" className="max-w-7xl mx-auto px-6 space-y-4 scroll-mt-20">
          <span className="text-xs font-semibold text-[#533afd] uppercase tracking-wider block">
            Dosen
          </span>
          <h2 className="text-xl font-light text-[#0d253d]">Daftar Dosen</h2>

          {lecturers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {lecturers.map((lecturer) => (
                <div
                  key={lecturer.id}
                  className="p-4 rounded-xl border border-[#e3e8ee] bg-white flex items-start gap-3"
                >
                  <LecturerPhoto
                    name={lecturer.name}
                    photoUrl={lecturer.photoUrl}
                    className="w-14 h-14 text-sm border-2 border-white shadow-sm"
                  />
                  <div className="min-w-0 space-y-0.5">
                    <h4 className="text-xs font-medium text-[#0d253d]"><Link href={detailHref(lecturer.id)} className="hover:text-[#533afd]">{lecturer.name}</Link></h4>
                    {lecturer.position && (
                      <span className="text-[11px] text-[#64748d] block">{lecturer.position}</span>
                    )}
                    {lecturer.expertise && (
                      <span className="text-[10px] text-[#533afd] font-medium block">{lecturer.expertise}</span>
                    )}
                    {lecturer.nidn && (
                      <span className="text-[10px] text-[#64748d] block">NIDN/NIP: {lecturer.nidn}</span>
                    )}
                    {lecturer.email && (
                      <a
                        href={`mailto:${lecturer.email}`}
                        className="inline-flex items-center gap-1 text-[10px] text-[#533afd] hover:underline max-w-full"
                      >
                        <Mail className="h-3 w-3 flex-shrink-0" />
                        <span className="truncate">{lecturer.email}</span>
                      </a>
                    )}
                    <div className="pt-1">{detailLink(lecturer.id)}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748d]">Belum ada data dosen.</p>
          )}
        </section>}
      </main>

      <SiteFooter tenant={tenant} linkBase={`/${web}`} />
    </div>
  );
}
