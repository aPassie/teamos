"use client";
// landing page — single-screen bento; nav swaps the three left cards in place (overview / how it works / pricing / contact)

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import type { ReactNode } from "react";

const sparklineLines = Array.from({ length: 72 }, (_, index) => {
  const progress = index / 71;
  const lift = Math.pow(progress, 1.95) * 50;
  const wave = Math.sin(progress * Math.PI * 2.2) * 3.5;
  const taper = index > 58 ? (index - 58) * 0.5 : 0;

  return {
    height: 19 + lift + wave - taper,
    isPeak: index === 46,
    x: 3 + index * 3.3,
  };
});
const peak = sparklineLines.find((line) => line.isPeak);

const bars = [
  { value: "Mon", height: 64 },
  { value: "Tue", height: 83 },
  { value: "Wed", height: 92 },
  { value: "Thu", height: 71 },
  { value: "Fri", height: 88 },
  { value: "Wkd", height: 34 },
];

const tags = ["PRODUCT", "ENGINEERING", "DESIGN", "AI"];

function CircleArrow({ tone = "light" }: { tone?: "light" | "dark" }) {
  return (
    <span className={tone === "dark" ? "landing-arrow landing-arrow-dark" : "landing-arrow"}>
      <ArrowRight aria-hidden="true" size={18} strokeWidth={2.4} />
    </span>
  );
}

type Viz = { kind: "spark" } | { kind: "bars" } | { kind: "list"; items: string[] };

interface MetricCard {
  tone: "yellow" | "mint";
  chip: string;
  href: string;
  viz: Viz;
  value: string;
  body: ReactNode;
}

interface Tab {
  id: string;
  label: string;
  hero: { title: [string, string]; body: string; href: string };
  cards: MetricCard[];
}

const TABS: Tab[] = [
  {
    id: "overview",
    label: "Overview",
    hero: {
      title: ["Sync less.", "Ship more."],
      body: "Sync meetings are where momentum goes to die. TeamOS replaces them with one async workspace for your whole product squad.",
      href: "/workspace",
    },
    cards: [
      {
        tone: "yellow",
        chip: "Opportunity score",
        href: "/workspace/backlog",
        viz: { kind: "spark" },
        value: "94",
        body: (
          <>
            <Flame aria-hidden="true" size={14} strokeWidth={2.2} className="mt-[3px] shrink-0" />
            <span>
              Stories climb the backlog as more user research <u>backs</u> them.
            </span>
          </>
        ),
      },
      {
        tone: "mint",
        chip: "Weekly digest",
        href: "/workspace/digest",
        viz: { kind: "bars" },
        value: "Mon",
        body: "An AI recap every Monday at 8am — what shipped, what's blocked, and what's next.",
      },
    ],
  },
  {
    id: "how",
    label: "How it works",
    hero: {
      title: ["Four roles.", "One loop."],
      body: "No standup meeting on the calendar. Your squad's week runs as one async loop — post, surface, resolve, recap.",
      href: "/workspace",
    },
    cards: [
      {
        tone: "yellow",
        chip: "Standups & needs",
        href: "/workspace",
        viz: { kind: "list", items: ["Post yesterday · today · blockers", "Tag the role you're waiting on"] },
        value: "Daily",
        body: "Everyone posts on their own time; cross-discipline needs surface in the feed instantly.",
      },
      {
        tone: "mint",
        chip: "Research & digest",
        href: "/workspace/digest",
        viz: { kind: "list", items: ["Link user quotes to backlog stories", "AI recap lands every Monday 8am"] },
        value: "Weekly",
        body: "Every priority traces back to the research that justifies it.",
      },
    ],
  },
  {
    id: "pricing",
    label: "Pricing",
    hero: {
      title: ["$9.99", "a month."],
      body: "One flat price covers a 15-person squad. Extra seats are just $2 each — and Enterprise scales without limits when you outgrow it.",
      href: "/signup",
    },
    cards: [
      {
        tone: "yellow",
        chip: "Growth",
        href: "/signup",
        viz: { kind: "list", items: ["15 seats included", "Extra seats · $2 each", "Up to 3 workspaces", "7-day free trial"] },
        value: "$9.99",
        body: "Flat per month — everything to run an async squad.",
      },
      {
        tone: "mint",
        chip: "Enterprise",
        href: "/signup",
        viz: { kind: "list", items: ["Unlimited workspaces & seats", "SSO / SAML + SCIM", "Audit logs, SLA & priority support", "Self-hosting & data residency"] },
        value: "Custom",
        body: "For orgs that need scale, security & control.",
      },
    ],
  },
  {
    id: "contact",
    label: "Contact",
    hero: {
      title: ["Let's", "talk."],
      body: "Questions, a walkthrough, early access, or Enterprise pricing — email parth.sankhla98@gmail.com and we'll get back within a day.",
      href: "mailto:parth.sankhla98@gmail.com",
    },
    cards: [
      {
        tone: "yellow",
        chip: "Get in touch",
        href: "mailto:parth.sankhla98@gmail.com",
        viz: {
          kind: "list",
          items: ["parth.sankhla98@gmail.com", "Access, demos & pricing", "Mon–Fri · we reply within a day"],
        },
        value: "Email us",
        body: "The fastest way to reach the team — drop a line and we'll set you up.",
      },
    ],
  },
];

function Viz({ viz }: { viz: Viz }) {
  if (viz.kind === "spark") {
    return (
      <div className="landing-sparkline" aria-hidden="true">
        <svg viewBox="0 0 240 96" preserveAspectRatio="none">
          {sparklineLines.map((line) => (
            <line
              key={line.x}
              x1={line.x}
              x2={line.x}
              y1="92"
              y2={92 - line.height}
              stroke="currentColor"
              strokeWidth="1.2"
              opacity={line.isPeak ? 1 : 0.34}
            />
          ))}
          {peak ? (
            <>
              <line x1={peak.x} x2={peak.x} y1="92" y2={92 - peak.height} stroke="currentColor" strokeWidth="2.2" />
              <circle cx={peak.x} cy={92 - peak.height} r="3.6" fill="currentColor" />
            </>
          ) : null}
        </svg>
      </div>
    );
  }

  if (viz.kind === "bars") {
    return (
      <div className="landing-bars" aria-hidden="true">
        {bars.map((bar) => (
          <div className="landing-bar-column" key={bar.value}>
            <span>{bar.value}</span>
            <div className="landing-bar" style={{ height: `${bar.height}%` }}>
              <i />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <ul className="landing-metric-list">
      {viz.items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export default function Home() {
  const [activeId, setActiveId] = useState("overview");
  const tab = TABS.find((t) => t.id === activeId) ?? TABS[0];

  return (
    <main className="landing-shell">
      <section className="landing-board" aria-label="TeamOS landing page">
        <div className="landing-left">
          <nav className="landing-nav" aria-label="Main navigation">
            <Link href="/" className="landing-nav-brand group" aria-label="TeamOS home">
              <svg className="brand-logo-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3 L4 7 L12 11 L20 7 Z" />
                <path d="M4 7 V17 L12 21 M20 7 V17 L12 21" />
                <path d="M12 15 V21" opacity="0.5" />
                <path d="M12 8 L8 15 H16 Z" fill="currentColor" fillOpacity="0.15" />
                <circle cx="12" cy="12.6" r="1.5" fill="currentColor" />
              </svg>
              <span className="brand-text">team<span className="brand-dot">.</span><span className="brand-os">os</span></span>
            </Link>
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className="landing-nav-pill"
                data-active={t.id === activeId}
                aria-pressed={t.id === activeId}
                onClick={() => setActiveId(t.id)}
              >
                {t.label}
              </button>
            ))}
          </nav>

          <article className="landing-hero-card">
            <h1>
              {tab.hero.title[0]}
              <br />
              {tab.hero.title[1]}
            </h1>
            <div className="landing-hero-footer">
              <p>{tab.hero.body}</p>
              <Link href={tab.hero.href} aria-label="Open the TeamOS workspace">
                <CircleArrow />
              </Link>
            </div>
          </article>

          <div className="landing-metric-grid" data-cols={tab.cards.length}>
            {tab.cards.map((card) => (
              <article
                key={card.chip}
                className={`landing-metric-card ${card.tone === "yellow" ? "landing-metric-yellow" : "landing-metric-mint"}`}
              >
                <div className="landing-card-head">
                  <span className="landing-chip">{card.chip}</span>
                  <Link href={card.href} aria-label={`Open ${card.chip}`}>
                    <CircleArrow />
                  </Link>
                </div>

                <Viz viz={card.viz} />

                <div className="landing-metric-copy">
                  <strong>{card.value}</strong>
                  <p>{card.body}</p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside className="landing-talent-card">
          <div className="landing-media">
            <Image src="/mesh_sculpture.png" alt="" fill priority sizes="(max-width: 900px) 100vw, 41vw" />
            <span>LIVE</span>
          </div>

          <div className="landing-talent-copy">
            <div className="landing-talent-title">
              <h2>Live demo workspace</h2>
              <strong>2</strong>
            </div>
            <p>
              A fully-seeded demo &mdash; <u>two</u> product squads running async standups, a research vault, an
              evidence-linked backlog, and the weekly AI digest. No signup; everything runs in your browser.
            </p>
            <div className="landing-tags" aria-label="Built for these disciplines">
              {tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
            <div className="landing-talent-auth">
              <Link href="/signup">Get started free</Link>
              <Link href="/login">Log in</Link>
            </div>
          </div>

          <Link href="/workspace" className="landing-cta">
            <span>Try the live demo</span>
            <CircleArrow tone="dark" />
          </Link>
        </aside>
      </section>
    </main>
  );
}
