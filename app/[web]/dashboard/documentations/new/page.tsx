import { NewContentPage } from "../../content-pages";

export default async function NewDocumentationPage({ params }: { params: Promise<{ web: string }> }) {
  return <NewContentPage web={(await params).web} moduleKey="documentations" />;
}
