import { renderAppPortalKnowledgePage } from "@/lib/app-portal/render-pages";

export default async function SupportKnowledgeArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return renderAppPortalKnowledgePage(id);
}
