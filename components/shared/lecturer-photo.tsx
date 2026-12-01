import Image from "next/image";
import { cn } from "@/lib/utils";

// "Dr. Ir. Budi Santoso, M.T." -> "BS": academic titles are skipped.
function lecturerInitials(name: string) {
  const words = name.split(",")[0].split(/\s+/).filter((word) => word && !word.endsWith("."));
  return (words.length > 0 ? words : [name])
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

/** Lecturer photo, or initials when there is none. Not optimized, so any https URL works. */
export function LecturerPhoto({ name, photoUrl, className }: { name: string; photoUrl?: string; className?: string }) {
  return (
    <div
      className={cn(
        "relative rounded-full overflow-hidden bg-[#e3e8ee] flex-shrink-0 flex items-center justify-center font-medium text-[#1c1e54]",
        className
      )}
    >
      {photoUrl ? (
        <Image src={photoUrl} alt={name} fill unoptimized className="object-cover" />
      ) : (
        <span>{lecturerInitials(name)}</span>
      )}
    </div>
  );
}
