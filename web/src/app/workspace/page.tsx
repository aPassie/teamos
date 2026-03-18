"use client";
// standups page — daily standup feed, needs/blocker alerts, squad status deck, submit-standup modal

import { useEffect, useState } from "react";
import {
  Activity,
  Inbox,
  Plus,
  Sparkles,
} from "lucide-react";
import { DatePicker } from "@/components/date-picker";
import { EmptyState } from "@/components/empty-state";
import { Field, TextArea, TextInput } from "@/components/field";
import { Modal, ModalCancelButton, ModalFooter } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { RoleBadge } from "@/components/role-badge";
import { SelectMenu } from "@/components/select-menu";
import { fetchApi } from "@/lib/api";
import { displayName, initials } from "@/lib/people";
import { useWorkspace } from "@/lib/workspace-context";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const SQUAD_ROLES: { role: "PM" | "SE" | "DESIGNER" | "AI_ENGINEER"; label: string; dot: string }[] = [
  { role: "PM", label: "Product", dot: "bg-soothing-pm" },
  { role: "SE", label: "Engineering", dot: "bg-soothing-se" },
  { role: "DESIGNER", label: "Design", dot: "bg-soothing-designer" },
  { role: "AI_ENGINEER", label: "AI Eng", dot: "bg-soothing-ai" },
];

const ROLE_AVATAR_STYLES: Record<string, { bg: string; text: string; extraBg: string; extraText: string }> = {
  PM: {
    bg: "bg-soothing-pm/18",
    text: "text-soothing-pm",
    extraBg: "bg-soothing-pm/10",
    extraText: "text-soothing-pm/75",
  },
  SE: {
    bg: "bg-soothing-se/18",
    text: "text-soothing-se",
    extraBg: "bg-soothing-se/10",
    extraText: "text-soothing-se/75",
  },
  DESIGNER: {
    bg: "bg-soothing-designer/18",
    text: "text-soothing-designer",
    extraBg: "bg-soothing-designer/10",
    extraText: "text-soothing-designer/75",
  },
  AI_ENGINEER: {
    bg: "bg-soothing-ai/18",
    text: "text-soothing-ai",
    extraBg: "bg-soothing-ai/10",
    extraText: "text-soothing-ai/75",
  },
};

export default function StandupsPage() {
  const { workspaceId, members } = useWorkspace();
  const [date, setDate] = useState(todayStr());
  const [standups, setStandups] = useState<any[]>([]);
  const [unresolvedNeeds, setUnresolvedNeeds] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const [yesterday, setYesterday] = useState("");
  const [today, setToday] = useState("");
  const [blockers, setBlockers] = useState("");
  const [needTargetRole, setNeedTargetRole] = useState("");
  const [needDescription, setNeedDescription] = useState("");

  const needRoleLabels: Record<string, string> = {
    "": "No dependency",
    PM: "Product Manager (PM)",
    SE: "Software Engineer (SE)",
    DESIGNER: "Interaction Designer",
    AI_ENGINEER: "AI Engineer",
  };

  const loadStandups = async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    try {
      const data = await fetchApi<any>(`/standups?workspaceId=${workspaceId}&date=${date}`);
      setStandups(data.standups || []);
      setUnresolvedNeeds(data.unresolvedNeeds || []);
    } catch (e) {
      console.error("Failed to load standups:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadStandups();
  }, [date, workspaceId]);

  useEffect(() => {
    const handleWorkspaceEvent = (event: Event) => {
      try {
        const data = (event as CustomEvent).detail;
        if (data.type === "standup.created") {
          if (data.payload.date === date) {
            setStandups((prev) => {
              if (prev.some((s) => s.id === data.payload.id)) return prev;
              return [data.payload, ...prev];
            });
            loadStandups();
          }
        }
      } catch (e) {
        console.error("Failed to process sync event:", e);
      }
    };

    window.addEventListener("workspace-event", handleWorkspaceEvent);
    console.log("Listening to synchronized workspace events from Layout");

    return () => {
      window.removeEventListener("workspace-event", handleWorkspaceEvent);
    };
  }, [date]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi("/standups", {
        method: "POST",
        body: JSON.stringify({
          workspaceId,
          yesterday,
          today,
          blockers: blockers || "No blockers",
          needTargetRole: needTargetRole || undefined,
          needDescription: needDescription || undefined,
          date,
        }),
      });

      setYesterday("");
      setToday("");
      setBlockers("");
      setNeedTargetRole("");
      setNeedDescription("");
      setShowForm(false);
      
      loadStandups();
    } catch (e) {
      alert("Failed to submit standup: " + e);
    }
  };

  const resolveNeed = async (needId: string) => {
    try {
      await fetchApi(`/needs/${needId}/resolve`, { method: "POST" });
      loadStandups();
    } catch (e) {
      alert("Failed to resolve dependency need: " + e);
    }
  };

  return (
    <section className="min-w-0 px-8 py-6 text-foreground">
      <PageHeader eyebrow="Sprint Log" title="Daily Standup Feed">
        <DatePicker value={date} onChange={setDate} variant="pill" align="end" />
        <button
          onClick={() => setShowForm(true)}
          className="soothing-btn-brand h-10 px-5 cursor-pointer"
        >
          <Plus size={16} className="inline mr-1 -mt-0.5" />
          Post Standup
        </button>
      </PageHeader>

      
      <div className="grid gap-6 py-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        
        <div className="space-y-6">
          {isLoading ? (
            <div className="space-y-5 animate-fade-in-up">
              
              <div className="rounded-3xl border border-foreground/10 bg-card overflow-hidden animate-pulse">
                <div className="flex justify-between items-center px-5 py-3.5 bg-foreground/[0.02] border-b border-foreground/5">
                  <div className="h-4 bg-foreground/10 rounded w-1/4"></div>
                  <div className="h-5 bg-foreground/10 rounded-full w-20"></div>
                </div>
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="h-3.5 bg-foreground/10 rounded w-1/3"></div>
                    <div className="h-3 bg-foreground/5 rounded w-2/3"></div>
                  </div>
                  <div className="h-8 bg-foreground/10 rounded-full w-20"></div>
                </div>
              </div>

              
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="timeline-thread-soothing pb-6 animate-pulse">
                  <div className="absolute left-[13px] top-[14px] size-[9px] rounded-full bg-foreground/15 border-2 border-background"></div>
                  <div className="ml-10 cyber-card p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-full bg-foreground/10"></div>
                        <div className="space-y-1.5">
                          <div className="h-3.5 bg-foreground/10 rounded w-24"></div>
                          <div className="h-3 bg-foreground/5 rounded w-14"></div>
                        </div>
                      </div>
                      <div className="h-5 bg-foreground/5 rounded-full w-20"></div>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3 border-t border-foreground/5 pt-4">
                      <div className="space-y-2">
                        <div className="h-2 bg-foreground/10 rounded w-12"></div>
                        <div className="h-3 bg-foreground/5 rounded w-4/5"></div>
                        <div className="h-3 bg-foreground/5 rounded w-3/4"></div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-2 bg-foreground/10 rounded w-12"></div>
                        <div className="h-3 bg-foreground/5 rounded w-4/5"></div>
                        <div className="h-3 bg-foreground/5 rounded w-1/2"></div>
                      </div>
                      <div className="space-y-2">
                        <div className="h-2 bg-foreground/10 rounded w-12"></div>
                        <div className="h-3 bg-foreground/5 rounded w-5/6"></div>
                        <div className="h-3 bg-foreground/5 rounded w-2/3"></div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              
              {unresolvedNeeds.length > 0 && (
                <section className="rounded-3xl border border-[#d0a68d]/25 bg-card overflow-hidden soothing-alert-need shadow-sm">
                  <div className="flex items-center justify-between border-b border-foreground/5 px-5 py-3.5 bg-[#d0a68d]/5 text-[#d0a68d]">
                    <div className="flex items-center gap-2">
                      <Inbox size={17} />
                      <h2 className="text-xs font-bold font-heading uppercase tracking-wide">Cross-Discipline Needs</h2>
                    </div>
                    <span className="text-[9px] uppercase font-extrabold tracking-widest bg-[#d0a68d]/10 border border-[#d0a68d]/20 px-2.5 py-0.5 rounded-full text-[#d0a68d]">
                      {unresolvedNeeds.length} blocking
                    </span>
                  </div>
                  <div className="divide-y divide-foreground/5">
                    {unresolvedNeeds.map((item) => (
                      <div key={item.id} className="grid gap-3 p-4 sm:grid-cols-[160px_1fr] items-start hover:bg-foreground/[0.01] transition-all">
                        <div>
                          <p className="text-[10px] font-bold text-foreground/45 uppercase tracking-wider">{item.memberName} needs</p>
                          <div className="mt-1">
                            <RoleBadge role={item.targetRole} />
                          </div>
                        </div>
                        <div className="flex justify-between items-start gap-4">
                          <p className="text-sm leading-6 text-foreground/80 font-medium">{item.description}</p>
                          <button
                            onClick={() => resolveNeed(item.id)}
                            className="text-xs font-bold text-soothing-se border border-foreground/10 bg-card hover:bg-foreground/5 px-3 py-1.5 rounded-full shadow-xs transition-all cursor-pointer animate-duration-100"
                          >
                            Resolve
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              
              <section className="space-y-0">
                {standups.length > 0 ? (
                  standups.map((item) => (
                    <div key={item.id} className="timeline-thread-soothing pb-6 animate-fade-in-up">
                      
                      <div className="absolute left-[13px] top-[14px] size-[9px] rounded-full bg-[#fff35a] border-2 border-card shadow-[0_0_8px_rgba(255,243,90,0.3)]"></div>
                      
                      <article className="ml-10 cyber-card p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="flex size-9 items-center justify-center rounded-full border border-foreground/5 bg-foreground/[0.03] text-xs font-extrabold text-foreground/70">
                              {item.member.initials}
                            </div>
                            <div>
                              <h2 className="text-sm font-bold text-foreground/80 font-heading">{item.member.name}</h2>
                              <RoleBadge role={item.member.role} />
                            </div>
                          </div>
                          <span className="text-[10px] text-foreground/40 font-bold bg-foreground/5 px-2.5 py-1 rounded-full">Posted today</span>
                        </div>

                        <div className="mt-4 grid gap-5 md:grid-cols-3 border-t border-foreground/5 pt-4">
                          <div>
                            <p className="text-[9px] font-extrabold uppercase tracking-widest text-foreground/45 font-heading">Yesterday</p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground/80 font-medium">{item.yesterday}</p>
                          </div>
                          <div>
                            <p className="text-[9px] font-extrabold uppercase tracking-widest text-foreground/45 font-heading">Today</p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground/80 font-medium">{item.today}</p>
                          </div>
                          <div>
                            <p className="text-[9px] font-extrabold uppercase tracking-widest text-foreground/45 font-heading">Blockers</p>
                            <p className="mt-1 text-sm leading-relaxed text-foreground/80 font-medium">{item.blockers}</p>
                          </div>
                        </div>

                        {item.need && (
                          <div className="mt-4 p-3 bg-[#d0a68d]/5 border border-[#d0a68d]/20 rounded-2xl flex items-center justify-between gap-4">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold uppercase tracking-wider text-[#d0a68d] font-heading">Need:</span>
                              <RoleBadge role={item.need.targetRole} />
                              <span className="text-xs text-foreground/75 font-semibold">{item.need.description}</span>
                            </div>
                            {item.need.resolved ? (
                              <span className="text-xs text-soothing-se font-bold bg-soothing-se/10 border border-soothing-se/20 px-2.5 py-0.5 rounded-full">Resolved</span>
                            ) : (
                              <button 
                                onClick={() => resolveNeed(item.need.id)}
                                className="text-xs font-bold text-[#d0a68d] hover:text-[#e2bca7] hover:underline shrink-0 font-heading"
                              >
                                Resolve Need
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    </div>
                  ))
                ) : (
                  <EmptyState icon={Activity} title="No standups yet" description={`Be the first to submit for ${date}.`} />
                )}
              </section>
            </>
          )}
        </div>

        
        <aside className="space-y-4">
          
          <section className="cyber-card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold font-heading text-foreground uppercase tracking-wide">Squad Status Deck</h2>
              <span className="size-2 rounded-full bg-[#fff35a] animate-pulse"></span>
            </div>
            <p className="text-xs text-foreground/40 font-medium mb-4">
              {members.length} {members.length === 1 ? "teammate" : "teammates"} across{" "}
              {SQUAD_ROLES.filter((r) => members.some((m) => m.role === r.role)).length} disciplines.
            </p>

            <div className="space-y-2.5">
              {members.length === 0 && <p className="text-xs text-foreground/40 italic">No teammates yet.</p>}
              {SQUAD_ROLES.map((group) => {
                const roleMembers = members.filter((m) => m.role === group.role);
                if (roleMembers.length === 0) return null;
                const shown = roleMembers.slice(0, 4);
                const extra = roleMembers.length - shown.length;
                const style = ROLE_AVATAR_STYLES[group.role] || {
                  bg: "bg-foreground/60",
                  text: "text-white",
                  extraBg: "bg-foreground/25",
                  extraText: "text-foreground/70"
                };
                return (
                  <div
                    key={group.role}
                    className="group cursor-default rounded-2xl border border-foreground/5 bg-foreground/[0.02] p-2.5 transition-colors hover:border-foreground/15 hover:bg-foreground/[0.04]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex -space-x-1.5 group-hover:space-x-1">
                          {shown.map((m) => (
                            <div
                              key={m.id}
                              className={`flex size-7 items-center justify-center rounded-full border border-card ${style.bg} ${style.text} text-[9px] font-black transition-all duration-300`}
                            >
                              {initials(m)}
                            </div>
                          ))}
                          {extra > 0 && (
                            <div className={`flex size-7 items-center justify-center rounded-full border border-card ${style.extraBg} ${style.extraText} text-[9px] font-black transition-all duration-300`}>
                              +{extra}
                            </div>
                          )}
                        </div>
                        <span className="truncate text-xs font-extrabold uppercase tracking-wide text-foreground">
                          {group.label}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[9px] font-extrabold text-foreground/60">
                        <span className={`size-2 rounded-full ${group.dot}`} />
                        {roleMembers.length}
                      </span>
                    </div>

                    
                    <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-300 ease-out group-hover:grid-rows-[1fr]">
                      <div className="overflow-hidden">
                        <div className="flex flex-wrap gap-1.5 pt-2.5">
                          {roleMembers.map((m) => (
                            <span
                              key={m.id}
                              className="rounded-full border border-foreground/10 bg-foreground/[0.04] px-2 py-0.5 text-[10px] font-bold text-foreground/70"
                            >
                              {displayName(m)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          
          <section className="cyber-card p-5">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[#fff35a]" />
              <h2 className="text-xs font-bold font-heading text-foreground uppercase tracking-wide">Daily Standups Loop</h2>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-foreground/45 font-medium">
              Async standups keep engineering, product, and design teams unified. 
              Tag dependencies prominently as cross-discipline needs to unblock colleagues instantly.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-foreground/40 border-t border-foreground/5 pt-2 font-medium">
              Submitting a standup automatically resolves outstanding needs targeting your role in this sprint.
            </p>
          </section>
        </aside>
      </div>

      
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title="Post Daily Standup"
        description="Submit your progress to the team activity stream."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <Field label="What I completed yesterday">
            <TextArea
              required
              rows={2}
              value={yesterday}
              onChange={(e) => setYesterday(e.target.value)}
              placeholder="e.g. Scaffolding Next.js workspace routes and setting up SSE contract."
            />
          </Field>
          <Field label="What I am working on today">
            <TextArea
              required
              rows={2}
              value={today}
              onChange={(e) => setToday(e.target.value)}
              placeholder="e.g. Setting up Drizzle query persistences for backlog opportunity scores."
            />
          </Field>
          <Field label="Blockers I have (optional)">
            <TextInput
              type="text"
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="e.g. BetterAuth keys not configured yet."
            />
          </Field>

          
          <div className="border-t border-foreground/5 pt-4">
            <p className="text-xs font-bold text-foreground uppercase tracking-wider">Tag cross-discipline need (optional)</p>
            <div className="space-y-2.5 mt-2">
              <SelectMenu
                value={needTargetRole}
                onChange={setNeedTargetRole}
                options={Object.entries(needRoleLabels).map(([value, label]) => ({ value, label }))}
              />
              {needTargetRole && (
                <TextInput
                  type="text"
                  value={needDescription}
                  onChange={(e) => setNeedDescription(e.target.value)}
                  placeholder="Describe what you need from this role..."
                  className="animate-in fade-in slide-in-from-top-1 duration-150"
                />
              )}
            </div>
          </div>

          <ModalFooter>
            <ModalCancelButton onClick={() => setShowForm(false)} />
            <button type="submit" className="soothing-btn-brand px-5 py-2.5 text-xs cursor-pointer">
              Post Standup
            </button>
          </ModalFooter>
        </form>
      </Modal>
    </section>
  );
}
