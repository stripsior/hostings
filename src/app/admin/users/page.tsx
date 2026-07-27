import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { setUserRole, toggleBan } from "@/lib/adminActions";
import { UserIcon } from "@/components/Icons";

export default async function AdminUsersPage() {
  const { users, total } = await auth.api.listUsers({
    query: { sortBy: "createdAt", sortDirection: "desc", limit: 100 },
    headers: await headers(),
  });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-bold">users <span className="text-muted font-normal text-sm">({total})</span></h1>

      <div className="flex flex-col gap-2">
        {users.map((u) => (
          <div key={u.id} className="rounded-lg border border-border bg-surface p-3 text-sm flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {u.image ? (
                // eslint-disable-next-line @next/next/no-img-element -- external discord avatar
                <img src={u.image} alt="" width={32} height={32} className="rounded-full shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0 text-muted">
                  <UserIcon size={16} />
                </div>
              )}
              <div className="min-w-0">
                <div className="font-medium truncate">
                  {u.name} <span className="text-muted font-normal">({u.email})</span>
                </div>
                <div className="text-[11px] text-muted flex items-center gap-1.5">
                  {u.role === "admin" && (
                    <span className="px-1.5 py-0.5 rounded bg-accent/10 text-accent border border-accent/30">admin</span>
                  )}
                  {u.banned && (
                    <span className="px-1.5 py-0.5 rounded bg-red-950 text-red-300 border border-red-800">banned</span>
                  )}
                  joined {new Date(u.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <form action={setUserRole.bind(null, u.id, u.role === "admin" ? "user" : "admin")}>
                <button className="text-xs px-2 py-1 rounded border border-border hover:border-accent/60 transition-colors">
                  {u.role === "admin" ? "demote" : "promote"}
                </button>
              </form>
              <form action={toggleBan.bind(null, u.id, !u.banned)}>
                <button className="text-xs px-2 py-1 rounded border border-border hover:border-accent/60 transition-colors">
                  {u.banned ? "unban" : "ban"}
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
