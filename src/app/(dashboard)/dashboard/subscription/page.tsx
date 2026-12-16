import { redirect } from "next/navigation";

export default function LegacySubscriptionRedirectPage() {
  redirect("/account");
}
