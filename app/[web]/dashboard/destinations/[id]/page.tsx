import React from "react";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { canEditContent, getCurrentUser } from "@/lib/auth";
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

  const [creator, attractions, session] = await Promise.all([
    db.getUserById(destination.createdById),
    db.getAttractions(destination.id),
    getCurrentUser(),
  ]);

  return (
    <DestinationForm
      web={web}
      initialData={destination}
      initialAttractions={attractions}
      uploaderName={creator?.name}
      readOnly={!session || !canEditContent(session, destination)}
    />
  );
}
