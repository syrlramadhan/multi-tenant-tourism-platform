import React from "react";
import Image from "next/image";
import { formatIndonesianDateTime, formatIndonesianDate } from "@/lib/utils";
import { canOptimizeImage } from "@/lib/destination-images";

export interface UploaderInfoProps {
  name: string;
  avatarUrl?: string | null;
  role?: string;
  timestamp?: string | Date;
  actionText?: string;
  compact?: boolean;
}

export function UploaderAvatar({
  name,
  avatarUrl,
  timestamp,
  actionText = "Diunggah oleh",
  compact = false,
}: UploaderInfoProps) {
  const initials = name
    ? name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  return (
    <div className="flex items-center gap-2.5">
      <div className="relative h-8 w-8 flex-shrink-0 rounded-full overflow-hidden bg-[#e3e8ee] border border-white shadow-sm flex items-center justify-center text-xs font-medium text-[#1c1e54]">
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt={name}
            fill
            className="object-cover"
            sizes="32px"
            unoptimized={!canOptimizeImage(avatarUrl)}
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <div className="flex flex-col min-w-0">
        <span className="text-xs font-medium text-[#0d253d] truncate hover:text-[#533afd] transition-colors">
          {name}
        </span>
        {timestamp && (
          <span className="text-[11px] text-[#64748d] tnum font-light truncate">
            {compact ? (
              formatIndonesianDate(timestamp)
            ) : (
              <>
                {actionText} {formatIndonesianDateTime(timestamp)}
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
