import { redirect } from "next/navigation";

import { UserDetail } from "@/components/users/user-detail";
import { copy } from "@/config/admin";
import { businessBackPath } from "@/lib/back-link";
import { requireRole } from "@/lib/dal";
import { parseReasonRef, reasonRefLabel } from "@/lib/phone-unlock";
import { PHONE_UNLOCK_ROLES, USERS_VIEW_ROLES } from "@/lib/roles";

// Next 16: route params are async.
export default async function UserDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireRole(...USERS_VIEW_ROLES);
  if (!session.ok) redirect("/");

  const { id } = await params;
  const query = await searchParams;
  const from = businessBackPath(query.from);
  const back = from ? { href: from, label: copy.businesses.detail.backToBusiness } : undefined;
  const ref = parseReasonRef(query.ref);

  return (
    <main className="flex-1 p-4 md:p-6">
      <div className="mx-auto w-full max-w-screen-2xl">
        <UserDetail
          id={id}
          role={session.role}
          back={back}
          canUnlockPhone={PHONE_UNLOCK_ROLES.includes(session.role)}
          reasonRef={ref ? reasonRefLabel(ref) : null}
        />
      </div>
    </main>
  );
}
