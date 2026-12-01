import { NewContentPage } from "../../content-pages";

export default async function NewAccommodationPage({ params }: { params: Promise<{ web: string }> }) {
  return <NewContentPage web={(await params).web} moduleKey="accommodations" />;
}
