"use client";
// backlog — user stories grouped by status, create-story modal, ai story generation, research-evidence drawer

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Field, TextArea, TextInput } from "@/components/field";
import { Modal, ModalCancelButton, ModalFooter } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { SelectMenu } from "@/components/select-menu";
import { Tooltip } from "@/components/tooltip";
import { fetchApi } from "@/lib/api";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { useWorkspace } from "@/lib/workspace-context";

export default function BacklogPage() {
  const { workspaceId } = useWorkspace();
  const [backlog, setBacklog] = useState<any[]>([]);
  const [researchEntries, setResearchEntries] = useState<any[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("TODO");
  const [priority, setPriority] = useState("MEDIUM");
  const [selectedResearchIds, setSelectedResearchIds] = useState<string[]>([]);

  const statusLabels: Record<string, string> = {
    TODO: "To Do (TODO)",
    IN_PROGRESS: "In Progress",
    DONE: "Completed (DONE)",
  };

  const priorityLabels: Record<string, string> = {
    LOW: "Low",
    MEDIUM: "Medium",
    HIGH: "High",
    URGENT: "Urgent",
  };

  const [activeStory, setActiveStory] = useState<any>(null);
  useScrollLock(!!activeStory);

  const loadData = async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    try {
      const backlogData = await fetchApi<any>(`/backlog?workspaceId=${workspaceId}`);
      setBacklog(backlogData.backlog || []);

      const researchData = await fetchApi<any>(`/research?workspaceId=${workspaceId}`);
      setResearchEntries(researchData.entries || []);
    } catch (e) {
      console.error("Failed to load backlog page data:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const toggleResearchSelection = (id: string) => {
    setSelectedResearchIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddStory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi("/backlog", {
        method: "POST",
        body: JSON.stringify({
          workspaceId,
          title,
          description,
          status,
          priority,
          researchEntryIds: selectedResearchIds,
        }),
      });

      setTitle("");
      setDescription("");
      setStatus("TODO");
      setPriority("MEDIUM");
      setSelectedResearchIds([]);
      setShowAddForm(false);

      syncScores();
    } catch (e) {
      alert("Failed to save user story: " + e);
    }
  };

  const syncScores = async () => {
    setIsReordering(true);
    try {
      await fetchApi("/backlog/reorder", {
        method: "POST",
        body: JSON.stringify({ workspaceId }),
      });
      loadData();
    } catch (e) {
      alert("Failed to synchronize opportunity scores: " + e);
    } finally {
      setIsReordering(false);
    }
  };

  const getPriorityStyles = (p: string) => {
    switch (p) {
      case "URGENT":
      case "HIGH":
        return "bg-[#d0a68d]/5 border-[#d0a68d]/25 text-[#d0a68d] hover:bg-[#d0a68d]/10";
      case "MEDIUM":
        return "bg-[#a299b8]/5 border-[#a299b8]/25 text-[#a299b8] hover:bg-[#a299b8]/10";
      default:
        return "bg-[#88a38a]/5 border-[#88a38a]/25 text-[#88a38a] hover:bg-[#88a38a]/10";
    }
  };

  return (
    <section className="min-w-0 px-8 py-6 text-foreground">
      <PageHeader eyebrow="Evidence Priority" title="Living Backlog">
        <Tooltip label="Recompute each story's opportunity score from its linked research, then re-rank. (Demo: scoring runs locally.)" side="bottom">
          <button
            disabled={isReordering}
            onClick={syncScores}
            className="soothing-btn-sub h-10 px-4 cursor-pointer flex items-center gap-2"
          >
            {isReordering ? (
              <Loader2 size={16} className="animate-spin text-[#7e9bb0]" />
            ) : (
              <RefreshCw size={16} />
            )}
            Re-sync Scores
          </button>
        </Tooltip>
        <button
          onClick={() => setShowAddForm(true)}
          className="soothing-btn-brand h-10 px-5 cursor-pointer"
        >
          <Plus size={16} className="inline mr-1 -mt-0.5" />
          Add User Story
        </button>
      </PageHeader>

      
      <div className="py-6">
        <h2 className="text-xs font-bold uppercase tracking-wider text-foreground/45 font-heading mb-4">Ranked Backlog Items ({backlog.length})</h2>
        
        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 animate-fade-in-up">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="p-6 rounded-3xl border border-foreground/10 bg-card space-y-4 animate-pulse">
                <div className="flex justify-between items-center">
                  <div className="h-4 bg-foreground/10 rounded w-8"></div>
                  <div className="h-5 bg-foreground/10 rounded-full w-20"></div>
                </div>
                <div className="space-y-2">
                  <div className="h-4 bg-foreground/10 rounded w-5/6"></div>
                  <div className="h-3.5 bg-foreground/5 rounded w-full"></div>
                  <div className="h-3 bg-foreground/5 rounded w-2/3"></div>
                </div>
                <div className="flex gap-2 pt-2 border-t border-foreground/5">
                  <div className="h-5 bg-foreground/5 rounded-full w-14"></div>
                  <div className="h-5 bg-foreground/5 rounded-full w-16"></div>
                  <div className="h-5 bg-foreground/5 rounded-full w-12"></div>
                </div>
              </div>
            ))}
          </div>
        ) : backlog.length > 0 ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {backlog.map((item, index) => {
              const priorityStyle = getPriorityStyles(item.priority);
              return (
                <article
                  key={item.id}
                  onClick={() => setActiveStory(item)}
                  className={`p-6 cursor-pointer flex flex-col justify-between rounded-3xl border transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${priorityStyle} ${
                    activeStory?.id === item.id ? "ring-2 ring-soothing-accent/40 border-transparent bg-foreground/[0.02]" : "bg-card"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider bg-foreground/5 px-2.5 py-0.5 rounded-full text-foreground/50">#{index + 1}</span>
                      <Tooltip label="Opportunity score: rises with more linked research and fresher evidence. Drives backlog ranking.">
                        <span className="rounded-full bg-card border border-foreground/5 px-3 py-1 text-xs font-extrabold shadow-xs text-foreground/80 font-heading">
                          Priority: {item.score}
                        </span>
                      </Tooltip>
                    </div>
                    
                    <h3 className="mt-4 text-sm font-extrabold leading-relaxed text-foreground font-heading">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs text-foreground/45 leading-relaxed line-clamp-3 font-medium">{item.description}</p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-foreground/5 pt-3.5 text-[10px] font-bold text-foreground/45">
                    <span className="inline-flex items-center gap-1 bg-foreground/[0.02] px-2.5 py-1 rounded-full border border-foreground/5">
                      <CheckCircle2 size={12} className="text-soothing-accent" />
                      {item.status.replace("_", " ")}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-foreground/[0.02] px-2.5 py-1 rounded-full border border-foreground/5 hover:text-foreground">
                      <Link2 size={12} className="text-soothing-accent" />
                      {item.evidence} evidence
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-wider bg-foreground/[0.02] px-2 py-0.5 rounded-md border border-foreground/5">
                      {item.priority}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={ClipboardList} title="Backlog is empty" description="No user stories drafted yet." />
        )}
      </div>

      
      {activeStory && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-150 p-4">
          <div className="absolute inset-0 -z-10" onClick={() => setActiveStory(null)}></div>
          
          <aside className="w-full max-w-md h-full overflow-y-auto overscroll-contain bg-card border border-foreground/10 p-6 flex flex-col justify-between shadow-2xl rounded-[2rem] animate-slide-in-sharp text-foreground">
            <div>
              <div className="flex items-center justify-between border-b border-foreground/5 pb-4">
                <div className="flex items-center gap-2">
                  <Link2 size={18} className="text-soothing-accent" />
                  <h2 className="text-sm font-black font-heading uppercase tracking-tight">Research Evidence</h2>
                </div>
                <button 
                  onClick={() => setActiveStory(null)}
                  className="p-1 rounded-full hover:bg-foreground/5 border border-transparent hover:border-foreground/5 text-foreground/45 hover:text-foreground/80 transition-all cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <span className="text-[10px] font-bold tracking-widest uppercase text-soothing-designer bg-soothing-designer/5 border border-soothing-designer/15 px-2 py-0.5 rounded-full font-heading">
                    User Story Details
                  </span>
                  <h3 className="mt-2 text-sm font-extrabold text-foreground leading-normal font-heading">{activeStory.title}</h3>
                  <p className="mt-1.5 text-xs text-foreground/45 leading-relaxed font-medium">{activeStory.description}</p>
                </div>

                <div className="border-t border-foreground/5 pt-4">
                  <h4 className="text-xs font-bold text-foreground uppercase tracking-wider mb-3">Supporting Interview Quotes ({activeStory.researchLinks?.length || 0})</h4>
                  
                  {activeStory.researchLinks && activeStory.researchLinks.length > 0 ? (
                    <div className="space-y-3 max-h-[50vh] overflow-y-auto overscroll-contain pr-1">
                      {activeStory.researchLinks.map((link: any, idx: number) => {
                        const entry = researchEntries.find(re => re.id === link.researchEntryId);
                        return (
                          <div key={idx} className="p-3.5 bg-foreground/[0.01] border border-foreground/5 rounded-2xl text-xs hover:border-foreground/15 transition-all">
                            <p className="font-bold text-foreground font-heading">{entry?.title || "Research Log"}</p>
                            <p className="mt-1.5 text-foreground/75 italic leading-relaxed">&ldquo;{link.quote}&rdquo;</p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-foreground/40 italic">No supporting research quotes linked as evidence yet.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-foreground/5 flex justify-end">
              <button 
                onClick={() => setActiveStory(null)}
                className="soothing-btn-sub px-5 py-2.5 text-xs cursor-pointer"
              >
                Close Drawer
              </button>
            </div>
          </aside>
        </div>
      )}

      
      <Modal
        open={showAddForm}
        onClose={() => setShowAddForm(false)}
        title="Create User Story"
        description="Draft a prioritized backlog item backed by research signals."
        size="lg"
      >
        <form onSubmit={handleAddStory} className="mt-4 space-y-4">
          <Field label="Story Title (As a... I want... So that...)">
            <TextInput
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="As a PM, I want backlog items linked to research evidence..."
            />
          </Field>
          <Field label="Description / Acceptance Criteria">
            <TextArea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail story acceptance criteria or engineer scoping rules..."
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Discipline Status">
              <SelectMenu
                value={status}
                onChange={setStatus}
                options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
              />
            </Field>
            <Field label="Scoping Priority">
              <SelectMenu
                value={priority}
                onChange={setPriority}
                options={Object.entries(priorityLabels).map(([value, label]) => ({ value, label }))}
              />
            </Field>
          </div>

          
              <div className="border-t border-foreground/5 pt-4">
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                  Link Supporting Research Evidence (Impacts Priority Score)
                </label>
                
                {researchEntries.length > 0 ? (
                  <div className="mt-2 space-y-2 max-h-40 overflow-y-auto overscroll-contain border border-foreground/10 rounded-2xl p-2.5 bg-foreground/[0.02]">
                    {researchEntries.map((re) => (
                      <label key={re.id} className="flex items-start gap-3 p-2 rounded-xl hover:bg-foreground/[0.02] text-xs cursor-pointer select-none">
                        <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                          <input
                            type="checkbox"
                            checked={selectedResearchIds.includes(re.id)}
                            onChange={() => toggleResearchSelection(re.id)}
                            className="sr-only"
                          />
                          <div className={`size-4 rounded border transition-all flex items-center justify-center ${
                            selectedResearchIds.includes(re.id)
                              ? "bg-soothing-accent border-soothing-accent text-white"
                              : "border-foreground/20 bg-card"
                          }`}>
                            {selectedResearchIds.includes(re.id) && (
                              <svg className="size-2.5 stroke-white stroke-[3px]" fill="none" viewBox="0 0 24 24">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                          </div>
                        </div>
                        <div>
                          <p className="font-bold text-foreground leading-tight font-heading">{re.title}</p>
                          <p className="text-[10px] text-foreground/45 mt-0.5 line-clamp-1">{re.participantDescription}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-foreground/45 italic mt-1">No research entries in vault to link as evidence yet.</p>
                )}
              </div>

          <ModalFooter>
            <ModalCancelButton onClick={() => setShowAddForm(false)} />
            <button type="submit" className="soothing-btn-brand px-5 py-2.5 text-xs cursor-pointer">
              Save User Story
            </button>
          </ModalFooter>
        </form>
      </Modal>
    </section>
  );
}
