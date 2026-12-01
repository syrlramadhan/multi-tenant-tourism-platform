import React from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { resolveCurrentTenant } from "@/lib/tenant/resolver";
import { DestinationForm } from "../destination-form";

export default async function EditDestinationPage({
  params,
}: {
  params: Promise<{ id: string; web: string }>;
}) {
  const { id, web } = await params;
  const tenant = await resolveCurrentTenant(web);
  const destination = await db.getDestinationById(id);
  if (!destination || destination.tenantId !== tenant?.id) {
    notFound();
  }

  const creator = await db.getUserById(destination.createdById);
  const updater = await db.getUserById(destination.updatedById);
  const publisher = destination.publishedById
    ? await db.getUserById(destination.publishedById)
    : null;
  const attractions = await db.getAttractions(destination.id);

  const attribution = {
    createdByName: creator?.name || "Pengguna Terdaftar",
    createdByAvatar: creator?.avatarUrl,
    createdAt: destination.createdAt,
    updatedByName: updater?.name || "Pengguna Terdaftar",
    updatedByAvatar: updater?.avatarUrl,
    updatedAt: destination.updatedAt,
    publishedByName: publisher?.name,
    publishedByAvatar: publisher?.avatarUrl,
    publishedAt: destination.publishedAt,
  };

  return (
    <DestinationForm
      web={web}
      initialData={destination}
      initialAttractions={attractions}
      attribution={attribution}
    />
  );
}
