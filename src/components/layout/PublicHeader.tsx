import { getCurrentUser } from "@/services/auth";
import { PublicHeaderClient } from "@/components/layout/PublicHeaderClient";

export async function PublicHeader({
  siteName = "Landslide Map",
  variant = "overlay",
}: {
  siteName?: string;
  variant?: "overlay" | "solid";
}) {
  const user = await getCurrentUser();
  return <PublicHeaderClient siteName={siteName} isLoggedIn={Boolean(user)} variant={variant} />;
}
