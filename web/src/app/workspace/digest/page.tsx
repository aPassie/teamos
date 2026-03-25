"use client";
// weekly digest — generate/archive list, five-section ai summary (progress, blockers, signals, needs, focus), email subscription toggle

import { useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  Award,
  Calendar,
  CheckCircle2,
  Inbox,
  Loader2,
  Mail,
  Sparkles,
} from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Tooltip } from "@/components/tooltip";
import { fetchApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";

export default function DigestPage() {
  const { workspaceId } = useWorkspace();
  const [digests, setDigests] = useState<any[]>([]);
  const [activeDigest, setActiveDigest] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [receivesEmail, setReceivesEmail] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    try {
      const digestData = await fetchApi<any>(`/digests?workspaceId=${workspaceId}`);
      const list = digestData.digests || [];
      setDigests(list);
      if (list.length > 0 && !activeDigest) {
        setActiveDigest(list[0]);
      }

      const wsData = await fetchApi<any>(`/workspaces/${workspaceId}`);
      const activeMember = wsData.members?.find((m: any) => m.role === wsData.activeUserRole);
      if (activeMember) {
        setReceivesEmail(activeMember.receivesDigestEmail);
      }
    } catch (e) {
      console.error("Failed to load weekly digest page data:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const handleToggleEmail = async (enabled: boolean) => {
    setReceivesEmail(enabled);
    try {
      await fetchApi("/digests/preferences", {
        method: "POST",
        body: JSON.stringify({ workspaceId, enabled }),
      });
    } catch (e) {
      alert("Failed to save email preference: " + e);
    }
  };

  const generateDigest = async () => {
    setIsGenerating(true);
    try {
      const data = await fetchApi<any>("/digests/generate", {
        method: "POST",
        body: JSON.stringify({ workspaceId }),
      });
      if (data.ok) {
        const digestData = await fetchApi<any>(`/digests?workspaceId=${workspaceId}`);
        const list = digestData.digests || [];
        setDigests(list);
        if (list.length > 0) {
          setActiveDigest(list[0]);
        }
      }
    } catch (e) {
      alert("Failed to generate the weekly digest: " + e);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <section className="min-w-0 px-6 py-6 sm:px-8 text-foreground">
      <PageHeader eyebrow="Sprint Synthesis" title="Weekly Digest Summary">
          
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-heading font-extrabold tracking-wide uppercase text-foreground/60 flex items-center gap-1.5 select-none">
              <Mail size={13} className="text-foreground/40" />
              Email me the weekly digest
            </span>
            <button
              type="button"
              disabled={isLoading}
              onClick={() => handleToggleEmail(!receivesEmail)}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full items-center px-0.5 transition-colors duration-200 ease-in-out outline-none ${
                receivesEmail ? "bg-soothing-accent" : "bg-foreground/10"
              } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
            >
              <span
                className={`pointer-events-none inline-block size-4 transform rounded-full shadow-md transition duration-200 ease-in-out ${
                  receivesEmail ? "translate-x-4 bg-[#070707]" : "translate-x-0 bg-white"
                }`}
              />
            </button>
          </div>
          <Tooltip label="Demo: the weekly digest is generated locally from your standups, research & backlog — no live AI call." side="bottom">
            <button
              disabled={isGenerating || isLoading}
              onClick={generateDigest}
              className="soothing-btn-brand h-10 px-5 cursor-pointer flex items-center gap-2 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  Generate Digest
                </>
              )}
            </button>
          </Tooltip>
      </PageHeader>

      
      <div className="grid gap-6 py-6 xl:grid-cols-[260px_1fr]">
        
        <div className="space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-foreground/45 font-heading">Digest History</h2>
          
          {isLoading ? (
            <div className="space-y-2 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div key={n} className="rounded-2xl border border-foreground/5 bg-card p-3.5 flex items-center gap-3">
                  <div className="size-4 bg-foreground/10 rounded"></div>
                  <div className="space-y-1.5 flex-1">
                    <div className="h-3.5 bg-foreground/10 rounded w-2/3"></div>
                    <div className="h-2.5 bg-foreground/5 rounded w-1/3"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : digests.length > 0 ? (
            <div className="space-y-2">
              {digests.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setActiveDigest(d)}
                  className={`w-full flex items-center gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer font-heading font-semibold ${
                    activeDigest?.id === d.id
                      ? "bg-card border-soothing-accent text-foreground shadow-[0_4px_16px_rgba(16,185,129,0.06)]"
                      : "border-foreground/5 bg-card/50 text-foreground/60 hover:border-foreground/10 hover:bg-card hover:text-foreground"
                  }`}
                >
                  <Calendar size={15} className={activeDigest?.id === d.id ? "text-soothing-accent" : "text-foreground/45"} />
                  <div className="text-xs">
                    <p className={`font-bold truncate ${activeDigest?.id === d.id ? "text-foreground" : "text-foreground/80"}`}>Sprint Digest</p>
                    <p className="text-[10px] text-foreground/40 mt-0.5">{new Date(d.generatedAt).toLocaleDateString()}</p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyState icon={Mail} description="No digests found." compact />
          )}
        </div>

        
        <main className="space-y-4">
          {isLoading ? (
            <div className="cyber-card p-6 md:p-8 space-y-6 animate-pulse">
              <div className="flex justify-between items-center border-b border-foreground/5 pb-5">
                <div className="space-y-2 w-1/3">
                  <div className="h-4 bg-foreground/10 rounded w-full"></div>
                  <div className="h-3 bg-foreground/5 rounded w-2/3"></div>
                </div>
                <div className="h-8 bg-foreground/10 rounded-full w-28"></div>
              </div>
              <div className="space-y-5 pt-2">
                {[1, 2, 3, 4, 5].map((idx) => (
                  <div key={idx} className="flex gap-4 items-start pt-4 first:pt-0">
                    <div className="size-9 rounded-xl bg-foreground/10 shrink-0"></div>
                    <div className="space-y-2 flex-1">
                      <div className="h-3 bg-foreground/10 rounded w-20"></div>
                      <div className="h-4 bg-foreground/5 rounded w-5/6"></div>
                      <div className="h-3 bg-foreground/5 rounded w-2/3"></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : activeDigest ? (
            <article className="cyber-card p-6 md:p-8 animate-fade-in-up">
              <div className="flex flex-wrap items-center justify-between border-b border-foreground/5 pb-5 gap-3">
                <div>
                  <h2 className="text-lg font-bold font-heading text-foreground tracking-tight">Weekly Digest Summary</h2>
                  <p className="text-xs text-foreground/45 mt-0.5">
                    Generated at: {new Date(activeDigest.generatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-full bg-soothing-designer/10 border border-soothing-designer/20 text-soothing-designer px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider font-heading">
                  <Sparkles size={13} /> AI Synthesis
                </div>
              </div>

              
              <div className="mt-6 space-y-6 divide-y divide-foreground/5">
                
                <div className="flex gap-4 items-start pt-5 first:pt-0">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-soothing-se/10 border border-soothing-se/20 text-soothing-se shrink-0">
                    <CheckCircle2 size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground/40 font-heading uppercase tracking-wider">1. Shipped Last Week</h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground/80 font-medium">{activeDigest.shipped}</p>
                  </div>
                </div>

                
                <div className="flex gap-4 items-start pt-5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-soothing-ai/10 border border-soothing-ai/20 text-soothing-ai shrink-0">
                    <AlertOctagon size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground/40 font-heading uppercase tracking-wider">2. Recurring Blockers</h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground/80 font-medium">{activeDigest.blockers}</p>
                  </div>
                </div>

                
                <div className="flex gap-4 items-start pt-5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-soothing-pm/10 border border-soothing-pm/20 text-soothing-pm shrink-0">
                    <Award size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground/40 font-heading uppercase tracking-wider">3. What Research Signals Suggest</h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground/80 font-medium">{activeDigest.researchPriority}</p>
                  </div>
                </div>

                
                <div className="flex gap-4 items-start pt-5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-soothing-designer/10 border border-soothing-designer/20 text-soothing-designer shrink-0">
                    <Inbox size={16} />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-foreground/40 font-heading uppercase tracking-wider">4. Unresolved Cross-Discipline Needs</h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground/80 font-medium">{activeDigest.unresolvedNeeds}</p>
                  </div>
                </div>

                
                <div className="flex gap-4 items-start pt-5">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-soothing-accent/10 border border-soothing-accent/20 text-soothing-accent shrink-0">
                    <Activity size={16} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xs font-bold text-foreground/40 font-heading uppercase tracking-wider">5. Suggested Focus for the Coming Week</h3>
                    <p className="mt-3 text-sm leading-relaxed font-semibold text-soothing-accent bg-soothing-accent/5 p-4.5 rounded-2xl border border-soothing-accent/15">
                      {activeDigest.suggestedFocus}
                    </p>
                  </div>
                </div>
              </div>
            </article>
          ) : (
            <EmptyState
              icon={Mail}
              title="No Digests Available"
              description="Run your first weekly digest synthesis above to consolidate sprint standups and backlog data."
            />
          )}
        </main>
      </div>
    </section>
  );
}
