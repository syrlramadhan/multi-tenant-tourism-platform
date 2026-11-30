import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tourism CMS — Multi-Tenant Tourism Platform",
  description: "Platform CMS Multi-Tenant Terpadu untuk Pengelolaan Destinasi & Layanan Wisata",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Browser extensions add attributes to <html> (e.g. data-cvr-extension) before React hydrates.
    <html lang="id" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col font-sans bg-canvas text-ink">
        {children}
      </body>
    </html>
  );
}
