"use client";
// client sign-out — awaits POST /api/auth/sign-out (server deletes the session) then redirects to /login

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export function SignOutButton({ email }: { email: string }) {
  const router = useRouter();
  const signOut = async () => {
    try {
      await authClient.signOut();
    } finally {
      router.replace("/login");
    }
  };
  return (
    <button onClick={signOut} className="text-xs font-bold text-foreground/45 transition-colors hover:text-foreground/70">
      Sign out ({email})
    </button>
  );
}
