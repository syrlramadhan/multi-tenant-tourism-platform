import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { LecturersClient } from "./lecturers-client";

export default async function SuperadminLecturersPage() {
  const lecturers = await db.getLecturers();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#e3e8ee]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/superadmin"
              className="text-[#64748d] hover:text-[#0d253d] p-1 rounded-full hover:bg-white"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <h1 className="text-2xl font-light tracking-tight text-[#0d253d]">Data Dosen</h1>
          </div>
          <p className="text-xs text-[#64748d]">
            Ditampilkan pada menu &quot;Dosen&quot; di kelima website. Data ini berdiri sendiri dan tidak terkait dengan konten wisata maupun halaman lain.
          </p>
        </div>
      </div>

      <LecturersClient initialLecturers={lecturers} />
    </div>
  );
}
