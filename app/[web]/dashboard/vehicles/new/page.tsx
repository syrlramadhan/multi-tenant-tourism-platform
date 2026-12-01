import { NewContentPage } from "../../content-pages";

export default async function NewVehiclePage({ params }: { params: Promise<{ web: string }> }) {
  return <NewContentPage web={(await params).web} moduleKey="vehicles" />;
}
