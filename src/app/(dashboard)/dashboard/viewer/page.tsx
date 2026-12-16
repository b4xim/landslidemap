import { redirect } from "next/navigation";

export default async function DashboardViewerRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ district?: string; previewVersionId?: string }>;
}) {
  const sp = await searchParams;
  const qs = new URLSearchParams();
  if (sp.district) qs.set("district", sp.district);
  if (sp.previewVersionId) qs.set("previewVersionId", sp.previewVersionId);
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  redirect(`/map${suffix}`);
}
