import React from "react";
import { DestinationForm } from "../destination-form";

export default async function NewDestinationPage({ params }: { params: Promise<{ web: string }> }) {
  const { web } = await params;
  return <DestinationForm web={web} />;
}
