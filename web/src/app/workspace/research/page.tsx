"use client";
// research vault — interview notes list, add-notes modal, ai synthesis of themes/pain-points across entries

import { useEffect, useState } from "react";
import {
  Archive,
  BookOpen,
  Calendar,
  FileText,
  Loader2,
  Paperclip,
  Plus,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { DatePicker } from "@/components/date-picker";
import { Tooltip } from "@/components/tooltip";
import { EmptyState } from "@/components/empty-state";
import { Field, TextArea, TextInput } from "@/components/field";
import { Modal, ModalCancelButton, ModalFooter } from "@/components/modal";
import { PageHeader } from "@/components/page-header";
import { fetchApi } from "@/lib/api";
import { useWorkspace } from "@/lib/workspace-context";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ResearchVaultPage() {
  const { workspaceId } = useWorkspace();
  const [entries, setEntries] = useState<any[]>([]);
  const [synthesis, setSynthesis] = useState<any>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);

  const [title, setTitle] = useState("");
  const [participant, setParticipant] = useState("");
  const [date, setDate] = useState(todayStr());
  const [rawContent, setRawContent] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);

  const loadData = async () => {
    if (!workspaceId) return;
    setIsLoading(true);
    try {
      const entriesData = await fetchApi<any>(`/research?workspaceId=${workspaceId}`);
      setEntries(entriesData.entries || []);

      const synthData = await fetchApi<any>(`/research/synthesis?workspaceId=${workspaceId}`);
      setSynthesis(synthData.synthesis || null);
    } catch (e) {
      console.error("Failed to load research vault data:", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [workspaceId]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUploading(true);
    try {
      let fileUrl: string | undefined = undefined;
      if (attachment) {
        const formData = new FormData();
        formData.append("workspaceId", workspaceId);
        formData.append("fileName", attachment.name);
        formData.append("contentType", attachment.type || "application/octet-stream");
        formData.append("contentLength", attachment.size.toString());
        formData.append("file", attachment);

        const uploadRes = await fetchApi<{ fileUrl: string }>("/research/uploads", {
          method: "POST",
          body: formData,
        });
        fileUrl = uploadRes.fileUrl;
      }

      await fetchApi("/research", {
        method: "POST",
        body: JSON.stringify({
          workspaceId,
          title,
          date,
          participantDescription: participant,
          rawContent,
          fileUrl,
        }),
      });

      setTitle("");
      setParticipant("");
      setRawContent("");
      setAttachment(null);
      setShowAddForm(false);
      
      loadData();
    } catch (e) {
      alert("Failed to save research: " + e);
    } finally {
      setIsUploading(false);
    }
  };

  const triggerSynthesis = async () => {
    setIsSynthesizing(true);
    try {
      const data = await fetchApi<any>("/research/synthesize", {
        method: "POST",
        body: JSON.stringify({ workspaceId }),
      });
      if (data.ok) {
        loadData();
      }
    } catch (e) {
      alert("AI synthesis failed: " + e);
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <section className="min-w-0 px-8 py-6 text-foreground">
      <PageHeader eyebrow="Evidence Repository" title="User Research Vault">
        <button
          onClick={() => setShowAddForm(true)}
          className="soothing-btn-brand h-10 px-5 cursor-pointer"
        >
          <Plus size={16} className="inline mr-1 -mt-0.5" />
          Add Interview Notes
        </button>
      </PageHeader>

      
      <div className="grid gap-6 py-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        
        <div className="space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-foreground/45 font-heading">Research Logs ({entries.length})</h2>
          
          {isLoading ? (
            <div className="space-y-3 animate-fade-in-up">
              {[1, 2, 3].map((n) => (
                <div key={n} className="cyber-card p-5 space-y-4 animate-pulse">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2 w-1/2">
                      <div className="size-4 rounded-full bg-foreground/10"></div>
                      <div className="h-4 bg-foreground/10 rounded w-full"></div>
                    </div>
                    <div className="h-5 bg-foreground/5 rounded-full w-20"></div>
                  </div>
                  <div className="h-3.5 bg-foreground/10 rounded w-1/3"></div>
                  <div className="space-y-2 p-4 rounded-2xl border border-foreground/5 bg-foreground/[0.01]">
                    <div className="h-3 bg-foreground/5 rounded w-full"></div>
                    <div className="h-3 bg-foreground/5 rounded w-5/6"></div>
                    <div className="h-3 bg-foreground/5 rounded w-2/3"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : entries.length > 0 ? (
            <div className="space-y-3">
              {entries.map((entry) => (
                <article key={entry.id} className="cyber-card p-5 animate-fade-in-up">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <BookOpen size={16} className="text-[#7e9bb0]" />
                      <h3 className="text-sm font-bold text-foreground/80 font-heading">{entry.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-foreground/40 font-semibold bg-foreground/5 px-2.5 py-1 rounded-full border border-foreground/5">
                      <Calendar size={13} className="inline mr-1 -mt-0.5" />
                      <span>{entry.entryDate}</span>
                    </div>
                  </div>
                  
                  <div className="mt-2.5 flex items-center gap-1.5 text-xs font-semibold text-soothing-designer">
                    <UserCheck size={13} />
                    <span>Participant: {entry.participantDescription}</span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-foreground/75 bg-foreground/[0.01] p-4 rounded-2xl border border-foreground/5 italic font-sans">
                    &ldquo;{entry.rawContent}&rdquo;
                  </p>

                  {entry.fileUrl && (
                    <a
                      href={entry.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-soothing-accent hover:text-soothing-accent/80"
                    >
                      <Paperclip size={14} />
                      View attached transcript
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState icon={Archive} title="Vault is empty" description="No transcripts or notes uploaded yet." />
          )}
        </div>

        
        <aside className="space-y-4">
          <section className="cyber-card p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-soothing-accent" />
                <h2 className="text-xs font-bold font-heading text-foreground uppercase tracking-wide">AI Synthesis</h2>
              </div>
              {synthesis?.stale && (
                <span className="text-[9px] uppercase font-extrabold tracking-wider bg-orange-500/10 border border-orange-500/20 text-orange-500 px-2.5 py-0.5 rounded-full">
                  Stale
                </span>
              )}
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-foreground/45 font-medium">
              Let AI analyze all raw transcripts inside the vault and synthesize top recurring pain points, observed user workarounds, and How Might We statements.
            </p>

            <Tooltip label="Demo: AI synthesis is generated locally — no live model call." className="mt-4 w-full">
              <button
                disabled={isSynthesizing || entries.length === 0 || isLoading}
                onClick={triggerSynthesis}
                className="flex w-full h-10 items-center justify-center gap-2 soothing-btn-brand disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSynthesizing ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Synthesizing vault data...
                  </>
                ) : (
                  <>
                    <Sparkles size={15} />
                    Synthesize vault data
                  </>
                )}
              </button>
            </Tooltip>

            
            {isLoading ? (
              <div className="mt-6 space-y-5 border-t border-foreground/5 pt-4 animate-pulse">
                <div>
                  <div className="h-3.5 bg-foreground/10 rounded w-20 mb-2"></div>
                  <div className="space-y-2">
                    <div className="h-14 bg-foreground/5 rounded-2xl"></div>
                    <div className="h-14 bg-foreground/5 rounded-2xl"></div>
                  </div>
                </div>
                <div>
                  <div className="h-3.5 bg-foreground/10 rounded w-24 mb-2"></div>
                  <div className="space-y-1.5">
                    <div className="h-3 bg-foreground/5 rounded w-full"></div>
                    <div className="h-3 bg-foreground/5 rounded w-5/6"></div>
                  </div>
                </div>
              </div>
            ) : synthesis ? (
              <div className="mt-6 space-y-5 border-t border-foreground/5 pt-4">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-foreground/45 font-heading">Top Pain Points</p>
                  <div className="mt-2 space-y-2.5">
                    {synthesis.output?.painPoints?.map((pp: any, idx: number) => (
                      <div key={idx} className="p-3.5 rounded-2xl bg-foreground/[0.01] border border-foreground/5 text-xs">
                        <div className="flex justify-between font-bold text-foreground/80 font-heading">
                          <span>{pp.title}</span>
                          <span className="text-[9px] font-extrabold uppercase tracking-wider bg-foreground/5 px-2.5 py-0.5 rounded-full text-foreground/45">{pp.frequency} mentions</span>
                        </div>
                        <p className="mt-1 text-foreground/45 leading-normal font-medium">{pp.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-foreground/45 font-heading">Observed Workarounds</p>
                  <ul className="mt-2 space-y-1.5 list-disc list-inside text-xs text-foreground/75 leading-relaxed font-semibold">
                    {synthesis.output?.workarounds?.map((wa: string, idx: number) => (
                      <li key={idx} className="marker:text-soothing-designer">{wa}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-foreground/45 font-heading">How Might We</p>
                  <div className="mt-2 space-y-2">
                    {synthesis.output?.howMightWe?.map((hmw: string, idx: number) => (
                      <div key={idx} className="p-3.5 bg-soothing-designer/5 border border-soothing-designer/20 rounded-2xl text-xs text-soothing-designer leading-normal font-bold">
                        &ldquo;{hmw}&rdquo;
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-[9px] text-foreground/40 border-t border-foreground/5 pt-3 font-semibold">
                  Last synthesized: {new Date(synthesis.generatedAt).toLocaleString()}
                </p>
              </div>
            ) : (
              <div className="mt-6 border-t border-foreground/5 pt-8 text-center text-xs text-foreground/45">
                <FileText className="mx-auto size-7 text-foreground/10" />
                <p className="mt-2">No synthesis generated for this workspace yet.</p>
              </div>
            )}
          </section>
        </aside>
      </div>

      
      <Modal
        open={showAddForm}
        onClose={() => setShowAddForm(false)}
        title="Add Research Notes"
        description="Paste insights or transcripts from a user interview."
        size="lg"
      >
        <form onSubmit={handleAddEntry} className="mt-4 space-y-4">
          <Field label="Interview Title">
            <TextInput
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Beta Customer Onboarding Session 04"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Participant Description">
              <TextInput
                type="text"
                required
                value={participant}
                onChange={(e) => setParticipant(e.target.value)}
                placeholder="e.g. Senior PM at 50-person SaaS team"
              />
            </Field>
            <Field label="Interview Date">
              <DatePicker value={date} onChange={setDate} align="end" />
            </Field>
          </div>

          <Field label="Raw Interview Notes or Quote Insights">
            <TextArea
              required
              rows={4}
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              placeholder="Paste direct quotes or descriptive transcript fragments here..."
            />
          </Field>

          <Field label="Attach transcript (optional)">
            <input
              type="file"
              accept=".pdf,.doc,.docx,.txt,.rtf"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              className="block w-full rounded-2xl border border-foreground/10 bg-foreground/[0.02] px-4 py-2 text-sm text-foreground file:mr-4 file:rounded-full file:border-0 file:bg-foreground/10 file:px-3 file:py-1 file:text-xs file:font-bold file:text-foreground/60"
            />
            {attachment && (
              <p className="mt-1 text-[11px] text-foreground/45">
                Selected: {attachment.name} ({(attachment.size / 1024 / 1024).toFixed(1)} MB)
              </p>
            )}
          </Field>

          <ModalFooter>
            <ModalCancelButton onClick={() => setShowAddForm(false)} />
            <button
              type="submit"
              disabled={isUploading}
              className="soothing-btn-brand px-5 py-2.5 text-xs cursor-pointer"
            >
              {isUploading ? "Uploading..." : "Save Entry"}
            </button>
          </ModalFooter>
        </form>
      </Modal>
    </section>
  );
}
