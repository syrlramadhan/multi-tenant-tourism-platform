// Destination photos are pasted links: https URLs or files on this site (never protocol-relative; browsers
// read a backslash as a slash, so "/\host" would be protocol-relative too).
export const IMAGE_URL_PATTERN = /^(https:\/\/[^\s\\]+|\/(?![/\\])[^\s\\]*)$/;

export const DEFAULT_DESTINATION_IMAGE = "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800";
const MAX_IMAGES = 10;

// Drive share links open Drive's preview page (HTML); this host serves the publicly shared file itself.
const GOOGLE_DRIVE_LINK =
  /^https:\/\/(?:drive|docs)\.google\.com\/(?:file\/d\/([\w-]{10,})|(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,}))/;

/** Turns Google Drive share links into direct image links; other links are returned unchanged. */
export function toDirectImageUrl(link: string): string {
  const match = link.match(GOOGLE_DRIVE_LINK);
  const id = match?.[1] ?? match?.[2];
  return id ? `https://lh3.googleusercontent.com/d/${id}` : link;
}

/** next/image optimizes only local files and the hosts in next.config.ts; other links are loaded as-is. */
export const canOptimizeImage = (src: string) =>
  (src.startsWith("/") && !src.includes("?")) || src.startsWith("https://images.unsplash.com/");

/** Photo links from a form (blank ones dropped, Drive links converted), at most 10. */
export function parseImageLinks(input: unknown[]): { links?: string[]; error?: string } {
  const links = input
    .map((value) => (typeof value === "string" ? toDirectImageUrl(value.trim()) : ""))
    .filter(Boolean);

  if (links.length > MAX_IMAGES) return { error: `Maksimal ${MAX_IMAGES} foto.` };
  const invalid = links.findIndex((link) => link.length > 500 || !IMAGE_URL_PATTERN.test(link));
  if (invalid >= 0) {
    return { error: `Link gambar ke-${invalid + 1} tidak valid. Gunakan link yang diawali https://` };
  }
  return { links };
}

/** Main photo + gallery from the destination form; the first link is the main photo. */
export function parseDestinationImages(
  mainImage: unknown,
  gallery: unknown
): { data?: { mainImage: string; gallery: string[] }; error?: string } {
  const { links, error } = parseImageLinks([mainImage, ...(Array.isArray(gallery) ? gallery : [])]);
  if (!links) return { error };
  return { data: { mainImage: links[0] ?? DEFAULT_DESTINATION_IMAGE, gallery: links.slice(1) } };
}
