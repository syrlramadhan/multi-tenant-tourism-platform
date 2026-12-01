import { NewContentPage } from "../../content-pages";

export default async function NewTourGuidePage({ params }: { params: Promise<{ web: string }> }) {
  return <NewContentPage web={(await params).web} moduleKey="tour-guides" />;
}
