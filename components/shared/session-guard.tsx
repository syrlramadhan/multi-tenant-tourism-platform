"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { AlertCircle, LogIn } from "lucide-react";

const DraftUserContext = createContext<string | null>(null);

export function DraftUserProvider({ userId, children }: { userId: string; children: ReactNode }) {
  return <DraftUserContext.Provider value={userId}>{children}</DraftUserContext.Provider>;
}

export const useDraftUserId = () => useContext(DraftUserContext);

export async function authenticatedFetch(input: string, init: RequestInit) {
  const response = await fetch(input, init);
  if (response.status === 401) {
    window.dispatchEvent(new Event("session-expired"));
    throw new Error("Sesi berakhir. Masuk kembali melalui pemberitahuan di atas, lalu simpan ulang. Isian Anda tetap tersimpan.");
  }
  return response;
}

export function SessionGuard({ loginHref }: { loginHref: string }) {
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    let checking = false;
    const check = async () => {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const response = await fetch("/api/auth/session", { method: "POST", cache: "no-store" });
        if (response.ok) setExpired(false);
        else if (response.status === 401) setExpired(true);
      } catch {
        return;
      } finally {
        checking = false;
      }
    };
    const onExpired = () => setExpired(true);
    void check();
    const interval = window.setInterval(check, 5 * 60 * 1000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("session-expired", onExpired);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("session-expired", onExpired);
    };
  }, []);

  if (!expired) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 bg-amber-50 px-4 py-3 text-sm text-amber-900 border-b">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>Sesi berakhir. Masuk kembali, lalu simpan ulang isian Anda.</span>
      <a href={loginHref} target="_blank" rel="noopener" className="inline-flex items-center gap-2 font-medium underline">
        <LogIn className="h-4 w-4" /> Masuk kembali
      </a>
    </div>
  );
}