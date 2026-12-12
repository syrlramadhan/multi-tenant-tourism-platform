import { SOCIAL_LABELS, SOCIAL_PLATFORMS, type SocialLinks } from "@/lib/social-links";
import { SocialIcon } from "./social-icon";

export function ContactSocialLinks({ links, name, label = "Media Sosial Pengunggah" }: {
  links?: SocialLinks;
  name?: string;
  label?: string;
}) {
  const platforms = SOCIAL_PLATFORMS.filter((platform) => links?.[platform]);
  if (!platforms.length) return null;

  return (
    <div className="space-y-2" role="group" aria-label={label}>
      <h3 className="text-sm font-medium text-[#0d253d]">{label}</h3>
      {name && <p className="text-xs text-[#64748d] break-words">{name}</p>}
      <div className="flex flex-wrap gap-2">
        {platforms.map((platform) => {
          const title = `${SOCIAL_LABELS[platform]} - ${name || label}`;
          return (
            <a key={platform} href={links![platform]} target="_blank" rel="noopener noreferrer" aria-label={title} title={title}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#e3e8ee] text-[#533afd] hover:bg-[#f6f9fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#533afd] focus-visible:ring-offset-2">
              <SocialIcon platform={platform} className="h-5 w-5" />
            </a>
          );
        })}
      </div>
    </div>
  );
}