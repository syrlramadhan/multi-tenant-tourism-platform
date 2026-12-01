import { EditContentPage } from "../../content-pages";

export default async function EditFashionPage({ params }: { params: Promise<{ web: string; id: string }> }) {
  const { web, id } = await params;
  return <EditContentPage web={web} id={id} moduleKey="fashion" />;
}
