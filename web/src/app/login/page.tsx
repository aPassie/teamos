// /login — redirects to /subscribe if already signed in (resolved server-side), else renders the auth screen
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AuthScreen } from "@/components/auth-screen";

export default async function LoginPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect("/subscribe");
  return <AuthScreen mode="login" />;
}
