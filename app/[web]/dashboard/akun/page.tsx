import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AccountSettings } from "@/components/shared/account-settings";

export default async function DashboardAccountPage({ params }: { params: Promise<{ web: string }> }) {
  const { web } = await params;
  const session = await getCurrentUser();
  const user = session ? await db.getUserById(session.userId) : null;
  if (!user) redirect(`/${web}/login`);

  return (
    <AccountSettings
      name={user.name}
      login={user.isSuperadmin ? user.email : user.username ? `NIM ${user.username}` : "NIM belum diatur"}
      profile={user.tenantMemberships.length > 0 ? { phone: user.phone, socialLinks: user.socialLinks ?? {} } : undefined}
    />
  );
}
