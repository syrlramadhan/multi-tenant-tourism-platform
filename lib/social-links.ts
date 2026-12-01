export const SOCIAL_PLATFORMS = ["instagram", "tiktok", "facebook", "youtube", "x", "linkedin", "github"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export type SocialLinks = Partial<Record<SocialPlatform, string>>;

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  youtube: "YouTube",
  x: "X (Twitter)",
  linkedin: "LinkedIn",
  github: "GitHub",
};

const HOSTS: Record<SocialPlatform, string[]> = {
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  facebook: ["facebook.com", "fb.com"],
  youtube: ["youtube.com", "youtu.be"],
  x: ["x.com", "twitter.com"],
  linkedin: ["linkedin.com"],
  github: ["github.com"],
};

const PROFILE_URL: Record<SocialPlatform, (handle: string) => string> = {
  instagram: (h) => `https://www.instagram.com/${h}`,
  tiktok: (h) => `https://www.tiktok.com/@${h}`,
  facebook: (h) => `https://www.facebook.com/${h}`,
  youtube: (h) => `https://www.youtube.com/@${h}`,
  x: (h) => `https://x.com/${h}`,
  linkedin: (h) => `https://www.linkedin.com/in/${h}`,
  github: (h) => `https://github.com/${h}`,
};

const MAX_URL_LENGTH = 300;

/** Accepts a username ("@aline.b") or a profile link; returns an https URL on the platform's own domain, or null. */
export function toSocialUrl(platform: SocialPlatform, input: string): string | null {
  const value = input.trim();
  if (/^@?[\w.-]{1,100}$/.test(value)) return PROFILE_URL[platform](value.replace(/^@/, ""));

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!HOSTS[platform].some((domain) => host === domain || host.endsWith(`.${domain}`))) return null;
  url.protocol = "https:";
  url.username = "";
  url.password = "";
  url.port = "";
  const href = url.toString();
  return href.length <= MAX_URL_LENGTH ? href : null;
}

/** Validates the social links sent by the profile form; empty fields are dropped. */
export function parseSocialLinks(input: unknown): { data?: SocialLinks; error?: string } {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const data: SocialLinks = {};
  for (const platform of SOCIAL_PLATFORMS) {
    const value = typeof raw[platform] === "string" ? (raw[platform] as string).trim() : "";
    if (!value) continue;
    const url = toSocialUrl(platform, value);
    if (!url) {
      return { error: `Link ${SOCIAL_LABELS[platform]} tidak valid. Isi username atau tempel link profil ${SOCIAL_LABELS[platform]}.` };
    }
    data[platform] = url;
  }
  return { data };
}

/** Reads stored links back, re-checking each one so only safe profile URLs reach the page. */
export function toSocialLinks(stored: unknown): SocialLinks {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {};
  const links: SocialLinks = {};
  for (const platform of SOCIAL_PLATFORMS) {
    const value = (stored as Record<string, unknown>)[platform];
    const url = typeof value === "string" ? toSocialUrl(platform, value) : null;
    if (url) links[platform] = url;
  }
  return links;
}
