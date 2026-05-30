// /subscribe — server-gated access wall after auth; session resolved during ssr, unauth redirected server-side; payments pending so it shows a contact-for-access card
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Mail, ShieldCheck } from "lucide-react";
import { auth } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";

const CONTACT = "parth.sankhla98@gmail.com";
const GROWTH = ["Up to 3 workspaces", "Standups, research & evidence-linked backlog", "Weekly AI digest + synthesis", "90-day history · email support"];
const ENTERPRISE = ["Unlimited workspaces & seats", "SSO / SAML + SCIM", "Audit logs, SLA & priority support", "Self-hosting & data residency"];

export default async function SubscribePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const firstName = session.user.name?.split(" ")[0] || "there";

  return (
    <main className="landing-shell">
      <div className="flex min-h-[calc(100vh-6px)] items-center justify-center p-6">
        <div className="w-full max-w-3xl">
          <div className="text-center">
            <p className="font-heading text-[11px] font-black uppercase tracking-[0.16em] text-soothing-accent">
              You&apos;re in, {firstName}
            </p>
            <h1 className="mt-2 font-heading text-3xl font-black tracking-tight text-foreground sm:text-4xl">
              Pick a plan to continue
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm text-foreground/55">
              Your account is ready. Choose a plan to open your own workspace — or keep exploring the live demo while we
              finish setting up billing.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl border border-soothing-accent/25 bg-soothing-accent/[0.07] px-4 py-3 text-center">
            <Mail size={15} className="shrink-0 text-soothing-accent" />
            <p className="text-xs font-semibold text-foreground/75">
              Card payments are launching shortly — email{" "}
              <a href={`mailto:${CONTACT}?subject=TeamOS%20early%20access`} className="font-black text-soothing-accent">
                {CONTACT}
              </a>{" "}
              for early access.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-soothing-accent/40 bg-soothing-accent/[0.05] p-6">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-base font-black text-foreground">Growth</h3>
                <span className="rounded-full bg-soothing-accent/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-soothing-accent">
                  7-day free trial
                </span>
              </div>
              <p className="mt-1 font-heading text-2xl font-black text-foreground">
                $9.99<span className="text-xs font-bold text-foreground/40"> /mo</span>
              </p>
              <p className="text-[11px] font-bold text-soothing-accent">15 seats included · then $2 / seat</p>
              <ul className="mt-3 space-y-1.5 text-xs text-foreground/65">
                {GROWTH.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-soothing-se" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <a
                href={`mailto:${CONTACT}?subject=TeamOS%20Growth%20access`}
                className="soothing-btn-brand mt-4 flex h-11 w-full items-center justify-center gap-1.5 text-xs"
              >
                Get early access <ArrowRight size={14} />
              </a>
            </div>

            <div className="rounded-3xl border border-foreground/10 bg-card p-6">
              <h3 className="flex items-center gap-1.5 font-heading text-base font-black text-foreground">
                <ShieldCheck size={15} className="text-soothing-pm" /> Enterprise
              </h3>
              <p className="mt-1 font-heading text-2xl font-black text-foreground">Custom</p>
              <p className="text-[11px] font-bold text-foreground/40">Built for scale</p>
              <ul className="mt-3 space-y-1.5 text-xs text-foreground/65">
                {ENTERPRISE.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-soothing-pm" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <a
                href={`mailto:${CONTACT}?subject=TeamOS%20Enterprise%20inquiry`}
                className="mt-4 flex h-11 w-full items-center justify-center rounded-full border border-foreground/15 text-xs font-extrabold text-foreground/75 transition-colors hover:bg-foreground/5"
              >
                Contact sales
              </a>
            </div>
          </div>

          <div className="mt-7 flex flex-col items-center gap-3">
            <Link
              href="/workspace"
              className="inline-flex items-center gap-1.5 font-heading text-sm font-extrabold text-foreground transition-colors hover:text-soothing-accent"
            >
              Explore the live demo <ArrowRight size={15} />
            </Link>
            <SignOutButton email={session.user.email} />
          </div>
        </div>
      </div>
    </main>
  );
}
