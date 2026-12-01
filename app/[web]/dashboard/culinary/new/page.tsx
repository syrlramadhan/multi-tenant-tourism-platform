import { NewContentPage } from "../../content-pages";

export default async function NewCulinaryPage({ params }: { params: Promise<{ web: string }> }) {
  return <NewContentPage web={(await params).web} moduleKey="culinary" />;
}
