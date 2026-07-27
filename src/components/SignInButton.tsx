"use client";

import { useSession, signIn, signOut } from "@/lib/auth-client";
import { UserIcon } from "./Icons";

export function SignInButton() {
  const { data: session, isPending } = useSession();

  if (isPending) return null;

  if (!session) {
    return (
      <button
        onClick={() => signIn.social({ provider: "discord" })}
        className="flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:border-accent/60 transition-colors"
      >
        <UserIcon size={16} />
        sign in with discord
      </button>
    );
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-2">
        {session.user.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- external discord avatar
          <img src={session.user.image} alt="" width={28} height={28} className="rounded-full" />
        ) : (
          <UserIcon size={20} />
        )}
        <span className="text-sm">{session.user.name}</span>
      </div>
      <button onClick={() => signOut()} className="text-xs text-muted underline">
        sign out
      </button>
    </div>
  );
}
