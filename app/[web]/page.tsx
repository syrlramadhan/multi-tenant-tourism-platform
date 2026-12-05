import PublicWebPage from "./public-page";

export default function HomePage(props: {
  params: Promise<{ web: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <PublicWebPage {...props} />;
}