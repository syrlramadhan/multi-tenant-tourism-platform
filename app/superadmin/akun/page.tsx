import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AccountSettings } from "@/components/shared/account-settings";

export default async function SuperadminAccountPage() {
  const session = await getCurrentUser();
  const user = session ? await db.getUserById(session.userId) : null;
  if (!user) redirect("/web-a/login");

  return <AccountSettings name={user.name} login={user.email} />;
}
