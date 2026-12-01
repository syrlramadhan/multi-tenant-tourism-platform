import { NewContentPage } from "../../content-pages";

export default async function NewFashionPage({ params }: { params: Promise<{ web: string }> }) {
  return <NewContentPage web={(await params).web} moduleKey="fashion" />;
}
