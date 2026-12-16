import { NextResponse } from "next/server";
import { getCurrentUser } from "@/services/auth";
import { getUserSubscriptionAccess } from "@/services/subscription";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const access = await getUserSubscriptionAccess(user.id);
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      roleCode: user.roleCode,
      fullName: user.fullName,
      emailVerified: Boolean(user.emailVerifiedAt),
    },
    subscription: access,
  });
}
