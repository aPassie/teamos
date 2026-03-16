"use client";
// workspace shell — top navbar (switcher, section nav, account menu), squad drawer, invite/create modals, live feed

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  Archive,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Crown,
  LogOut,
  Mail,
  Menu,
  Plus,
  RefreshCw,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { DatePicker } from "@/components/date-picker";
import { Field, TextInput } from "@/components/field";
import { Modal, ModalCancelButton, ModalFooter } from "@/components/modal";
import { RoleBadge } from "@/components/role-badge";
import { SelectMenu } from "@/components/select-menu";
import { Tooltip } from "@/components/tooltip";
import { fetchApi } from "@/lib/api";
import { resetDemo } from "@/lib/demo-api";
import { displayName, initials } from "@/lib/people";
import { useOutsideClose } from "@/lib/use-outside-close";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { WorkspaceProvider, type WorkspaceSummary } from "@/lib/workspace-context";

const ACTIVE_WS_KEY = "teamos-active-workspace";

function daysRemaining(date: string) {
  if (!date) return 0;
  const [year, month, day] = date.split("-").map(Number);
  const end = new Date(year, month - 1, day).getTime();
  const today = new Date();
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  return Math.max(0, Math.ceil((end - now) / 86_400_000));
}

function formatSprintEnd(date: string) {
  if (!date) return "";
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("default", { month: "short", day: "numeric", year: "numeric" });
}

const WS_ACCENTS = ["#fff35a", "#34d399", "#a78bfa", "#60a5fa", "#fb923c"];
const wsAccent = (i: number) => WS_ACCENTS[((i % WS_ACCENTS.length) + WS_ACCENTS.length) % WS_ACCENTS.length];
const wsInitial = (name?: string) => (name?.trim()?.[0] ?? "·").toUpperCase();

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [workspaceId, setWorkspaceIdState] = useState("");
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspace, setWorkspace] = useState<WorkspaceSummary | null>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [activeUserRole, setActiveUserRole] = useState<string | null>(null);

  const setWorkspaceId = (id: string) => {
    setWorkspaceIdState(id);
    try {
      localStorage.setItem(ACTIVE_WS_KEY, id);
    } catch {}
  };
  
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("SE");

  const inviteRoleLabels: Record<string, string> = {
    PM: "Product Manager (PM)",
    SE: "Software Engineer (SE)",
    DESIGNER: "Interaction Designer",
    AI_ENGINEER: "AI Engineer",
  };
  const [showCreateWorkspaceModal, setShowCreateWorkspaceModal] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsSprint, setNewWsSprint] = useState("");
  const [newWsSprintEnd, setNewWsSprintEnd] = useState("");

  const [showSquadDrawer, setShowSquadDrawer] = useState(false);
  useScrollLock(showSquadDrawer);

  const [showWsDropdown, setShowWsDropdown] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const wsMenuRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  useOutsideClose(wsMenuRef, () => setShowWsDropdown(false), showWsDropdown);
  useOutsideClose(profileMenuRef, () => setShowProfileMenu(false), showProfileMenu);
  useOutsideClose(mobileNavRef, () => setShowMobileNav(false), showMobileNav);
  const [me, setMe] = useState<{
    user: { id: string; name: string; email: string };
    orgRole: string;
    organization: { id: string; name: string; plan: "GROWTH" | "ENTERPRISE" };
  } | null>(null);
  const [pendingInvites, setPendingInvites] = useState<any[]>([]);

  const loadAccount = async () => {
    try {
      const meData = await fetchApi<any>("/me");
      setMe(meData);
      const org = await fetchApi<any>("/organization");
      setPendingInvites(org.invitations || []);
    } catch (e) {
      console.error("Failed to load account:", e);
    }
  };

  const planLabel = (p?: string) => (p === "ENTERPRISE" ? "Enterprise" : "Growth");

  const loadWorkspaces = async () => {
    try {
      const data = await fetchApi<{ workspaces: WorkspaceSummary[] }>("/workspaces");
      const list = data.workspaces || [];
      setWorkspaces(list);
      if (list.length > 0) {
        let active = "";
        try {
          active = localStorage.getItem(ACTIVE_WS_KEY) || "";
        } catch {}
        if (!list.some((w) => w.id === active)) active = list[0].id;
        setWorkspaceId(active);
      }
    } catch (e) {
      console.error("Failed to load workspaces:", e);
    }
  };

  useEffect(() => {
    loadWorkspaces();
    loadAccount();
  }, []);

  useEffect(() => {
    if (workspace && workspace.name) {
      document.title = `${workspace.name} | TeamOS Dashboard`;
    }
  }, [workspace]);

  const loadWorkspace = async (id: string) => {
    try {
      const data = await fetchApi<any>(`/workspaces/${id}`);
      if (data.workspace) {
        setWorkspace(data.workspace);
        setMembers(data.members || []);
        setActiveUserRole(data.activeUserRole);
      }
    } catch (e) {
      console.error("Failed to load workspace details:", e);
    }
  };

  useEffect(() => {
    if (workspaceId) loadWorkspace(workspaceId);
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId) return;
    if (process.env.NEXT_PUBLIC_DEMO !== "0") return;
    const defaultDoUrl = "http://localhost:8788";
    const baseDoUrl = process.env.NEXT_PUBLIC_REALTIME_URL || defaultDoUrl;
    const sseUrl = `${baseDoUrl}/events?workspaceId=${workspaceId}`;

    console.log("Layout connecting to Durable Object SSE at:", sseUrl);
    let es: EventSource;
    let reconnectTimeout: any;

    const connect = () => {
      try {
        es = new EventSource(sseUrl);

        es.onopen = () => {
          console.log("Layout SSE connected successfully!");
        };

        es.onerror = () => {
          console.warn("Layout SSE connection error, reconnecting...");
          if (es) es.close();
          reconnectTimeout = setTimeout(connect, 5000);
        };

        es.addEventListener("message", (event: MessageEvent) => {
          try {
            const data = JSON.parse(event.data);
            const customEvent = new CustomEvent("workspace-event", { detail: data });
            window.dispatchEvent(customEvent);
          } catch (e) {
            console.error("Layout SSE event parse error:", e);
          }
        });
      } catch (err) {
        console.error("Layout SSE failed to connect:", err);
      }
    };

    connect();

    return () => {
      if (es) es.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, [workspaceId]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetchApi("/organization/invitations", {
        method: "POST",
        body: JSON.stringify({
          workspaceId,
          email: inviteEmail,
          workspaceRole: inviteRole,
        }),
      });
      setInviteEmail("");
      setShowInviteModal(false);
      loadAccount();
    } catch (e) {
      alert("Failed to invite teammate: " + String(e).replace(/^Error:\s*/, ""));
    }
  };

  const acceptInvite = async (id: string) => {
    try {
      await fetchApi(`/invitations/${id}/accept`, { method: "POST" });
      await loadAccount();
      loadWorkspace(workspaceId);
    } catch (e) {
      alert("Failed to accept invite: " + String(e).replace(/^Error:\s*/, ""));
    }
  };

  const revokeInvite = async (id: string) => {
    try {
      await fetchApi(`/invitations/${id}/revoke`, { method: "POST" });
      loadAccount();
    } catch (e) {
      alert("Failed to revoke invite: " + String(e).replace(/^Error:\s*/, ""));
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = await fetchApi<any>("/workspaces", {
        method: "POST",
        body: JSON.stringify({
          name: newWsName,
          sprintName: newWsSprint,
          sprintEndDate: newWsSprintEnd,
        }),
      });
      if (data.workspaceId) {
        await loadWorkspaces();
        loadAccount();
        setWorkspaceId(data.workspaceId);
        setShowCreateWorkspaceModal(false);
        setNewWsName("");
        setNewWsSprint("");
      }
    } catch (e) {
      alert("Failed to create workspace: " + String(e).replace(/^Error:\s*/, ""));
    }
  };

  const nav = [
    { label: "Standups", icon: Activity, href: "/workspace", active: pathname === "/workspace" },
    { label: "Research", icon: Archive, href: "/workspace/research", active: pathname.startsWith("/workspace/research") },
    { label: "Backlog", icon: ClipboardList, href: "/workspace/backlog", active: pathname.startsWith("/workspace/backlog") },
    { label: "Digest", icon: Mail, href: "/workspace/digest", active: pathname.startsWith("/workspace/digest") },
  ];

  return (
    <div className="workspace-shell min-h-screen text-foreground relative flex flex-col justify-between">
      <header className="workspace-command-bar">
        
        <div className="workspace-island relative min-w-0" ref={wsMenuRef}>
          <button
              onClick={() => setShowWsDropdown(!showWsDropdown)}
              className="workspace-switcher"
              data-open={showWsDropdown}
            >
              <div
                className="workspace-switcher-mark"
                style={{ background: wsAccent(Math.max(0, workspaces.findIndex((w) => w.id === workspaceId))) }}
              >
                <span className="font-heading text-[13px] font-black text-[#111]">{wsInitial(workspace?.name)}</span>
              </div>
              <span className="workspace-switcher-name">{workspace?.name ?? "Loading…"}</span>
              <ChevronDown size={14} strokeWidth={2.8} className={`workspace-switcher-chevron ${showWsDropdown ? "rotate-180" : ""}`} />
            </button>

            {showWsDropdown && (
              <>
                <div className="absolute left-0 top-16 z-50 w-80 overflow-hidden rounded-[26px] border border-white/12 bg-[#0c0c0c] p-2.5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.6)] animate-fade-in-up">
                  <div className="flex items-center justify-between px-3 pb-2 pt-1.5">
                    <p className="text-[9px] font-black uppercase tracking-[0.18em] text-white/40 font-heading">Workspaces</p>
                    <span className="rounded-full border border-white/12 px-2 py-0.5 text-[9px] font-bold text-white/45">{workspaces.length}</span>
                  </div>

                  <div className="space-y-1">
                    {workspaces.length === 0 && (
                      <p className="px-3 py-3 text-[11px] text-white/38">No workspaces yet.</p>
                    )}
                    {workspaces.map((ws, i) => {
                      const accent = wsAccent(i);
                      const active = workspaceId === ws.id;
                      return (
                        <button
                          key={ws.id}
                          onClick={() => {
                            setWorkspaceId(ws.id);
                            setShowWsDropdown(false);
                          }}
                          className={`group flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                            active ? "" : "border-transparent hover:bg-white/[0.05]"
                          }`}
                          style={active ? { borderColor: `${accent}55`, background: `${accent}14` } : undefined}
                        >
                          <span
                            className="grid size-9 shrink-0 place-items-center rounded-xl font-heading text-[13px] font-black"
                            style={{ background: active ? accent : `${accent}22`, color: active ? "#111" : accent }}
                          >
                            {wsInitial(ws.name)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-extrabold text-white">{ws.name}</span>
                            <span className="mt-0.5 block truncate text-[10px] text-white/42">{ws.sprintName || "No active sprint"}</span>
                          </span>
                          {active ? (
                            <span className="grid size-5 shrink-0 place-items-center rounded-full" style={{ background: accent, color: "#111" }}>
                              <Check size={12} strokeWidth={3} />
                            </span>
                          ) : (
                            <ChevronRight size={15} className="shrink-0 text-white/25 transition group-hover:text-white/55" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => {
                      setShowWsDropdown(false);
                      setShowCreateWorkspaceModal(true);
                    }}
                    className="mt-1.5 flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/15 p-2.5 text-left transition-all hover:border-[#fff35a]/50 hover:bg-[#fff35a]/[0.06]"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-[#fff35a]/35 text-[#fff35a]">
                      <Plus size={16} strokeWidth={2.5} />
                    </span>
                    <span className="text-[12px] font-extrabold text-white/80">Create workspace</span>
                  </button>
                </div>
              </>
            )}
          </div>

        
        <nav className="workspace-island workspace-route-dock hidden lg:grid" aria-label="Workspace sections">
          {nav.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={item.active ? "workspace-route-tab workspace-route-tab-active" : "workspace-route-tab"}
            >
              <item.icon size={13} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        
        <div className="flex items-center gap-3">
        
        <div className="workspace-island workspace-command-actions hidden items-center lg:flex">
          {workspace?.sprintEndDate && (
            <Tooltip
              label={`${workspace.sprintName} — ${daysRemaining(workspace.sprintEndDate)} days left (ends ${formatSprintEnd(workspace.sprintEndDate)})`}
              side="bottom"
            >
              <div className="workspace-sprint-chip">
                <CalendarDays size={13} />
                <span>{daysRemaining(workspace.sprintEndDate)}D LEFT</span>
              </div>
            </Tooltip>
          )}

          <button
            onClick={() => setShowSquadDrawer(true)}
            className="workspace-squad-button"
            title="Squad Details"
          >
            <Users size={14} />
            <span>SQUAD ({members.length})</span>
          </button>
        </div>

        
        <div className="workspace-island relative" ref={profileMenuRef}>
          <Tooltip label="You're exploring the live demo — sample data, saved only in your browser." side="bottom">
            <button
              onClick={() => setShowProfileMenu((v) => !v)}
              className="grid size-11 place-items-center rounded-full border border-white/12 bg-white/[0.06] font-heading text-[12px] font-black text-white transition-colors hover:bg-white/[0.1]"
              aria-label="Account menu"
              aria-expanded={showProfileMenu}
            >
              {initials({ name: me?.user.name, email: me?.user.email })}
            </button>
          </Tooltip>

          {showProfileMenu && (
            <>
              <div className="absolute right-0 top-16 z-50 w-72 overflow-hidden rounded-[24px] border border-white/12 bg-[#0c0c0c] p-2.5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.6)] animate-fade-in-up">
                
                <div className="flex items-center gap-3 rounded-2xl border border-white/8 bg-white/[0.03] p-3">
                  <Avatar name={me?.user.name} email={me?.user.email} variant="accent" size={40} className="font-black" />
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold">{me?.user.name ?? "You"}</p>
                    <p className="truncate text-[11px] text-white/45">{me?.user.email ?? ""}</p>
                  </div>
                </div>

                
                <div className="mt-2 flex items-center justify-between gap-2 rounded-2xl border border-white/8 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Building2 size={14} className="shrink-0 text-white/45" />
                    <span className="truncate text-[12px] font-bold text-white/80">{me?.organization.name ?? "Organization"}</span>
                  </div>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#fff35a]/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#fff35a]">
                    {me?.orgRole === "OWNER" && <Crown size={10} />}
                    {planLabel(me?.organization.plan)}
                  </span>
                </div>

                
                <div className="mt-2 space-y-0.5">
                  <button
                    onClick={() => {
                      if (confirm("Reset all demo data back to the seeded state?")) {
                        resetDemo();
                        window.location.reload();
                      }
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] font-bold text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    <RefreshCw size={15} className="text-white/45" />
                    Reset demo data
                  </button>
                </div>

                <div className="mt-2 border-t border-white/8 pt-2">
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      router.push("/");
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[12px] font-bold text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white"
                  >
                    <LogOut size={15} className="text-white/40" />
                    Exit demo
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        
        <div className="workspace-island relative lg:hidden" ref={mobileNavRef}>
          <button
            onClick={() => setShowMobileNav(!showMobileNav)}
            className="grid size-11 place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
            aria-label="Open menu"
            aria-expanded={showMobileNav}
          >
            <Menu size={18} />
          </button>

          {showMobileNav && (
            <>
              <div className="absolute right-0 top-16 z-50 w-64 overflow-hidden rounded-[24px] border border-white/12 bg-[#0c0c0c] p-2.5 text-white shadow-[0_24px_70px_rgba(0,0,0,0.6)] animate-fade-in-up">
                <div className="space-y-1">
                  {nav.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setShowMobileNav(false)}
                      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-extrabold uppercase tracking-wide transition-all ${
                        item.active ? "bg-[#fff35a] text-[#070707]" : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <item.icon size={15} />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </div>
                <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
                  <button
                    onClick={() => {
                      setShowMobileNav(false);
                      setShowSquadDrawer(true);
                    }}
                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-[13px] font-extrabold text-white/70 transition-all hover:bg-white/[0.06] hover:text-white"
                  >
                    <Users size={15} />
                    <span>Squad ({members.length})</span>
                  </button>
                  {workspace?.sprintEndDate && (
                    <div className="flex items-center gap-3 px-3 py-2 text-[12px] font-bold text-white/45">
                      <CalendarDays size={15} />
                      <span>{daysRemaining(workspace.sprintEndDate)} days left</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1500px] mx-auto pt-24 pb-12 px-4 sm:px-8 min-w-0 transition-all duration-300 relative lg:pt-28">
        <WorkspaceProvider
          value={{
            workspaceId,
            setWorkspaceId,
            workspace,
            members,
            activeUserRole,
            workspaces,
            reload: () => loadWorkspace(workspaceId),
          }}
        >
          {children}
        </WorkspaceProvider>
      </main>

      
      {showSquadDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-in fade-in duration-150 p-4">
          <div className="absolute inset-0 -z-10" onClick={() => setShowSquadDrawer(false)}></div>
          
          <aside className="w-full max-w-xs h-full overflow-y-auto overscroll-contain bg-card border border-foreground/10 p-6 flex flex-col justify-between shadow-2xl rounded-[2rem] animate-slide-in-sharp text-foreground">
            <div>
              <div className="flex items-center justify-between border-b border-foreground/5 pb-4">
                <div className="flex items-center gap-2">
                  <Users size={18} className="text-soothing-accent" />
                  <h2 className="text-sm font-extrabold font-heading uppercase tracking-tight">Squad Deck</h2>
                </div>
                <button 
                  onClick={() => setShowSquadDrawer(false)}
                  className="p-1 rounded-full hover:bg-foreground/5 border border-transparent hover:border-foreground/5 text-foreground/45 hover:text-foreground/80 transition-all cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-foreground/45 font-heading">Teammates ({members.length})</p>
                  <button 
                    onClick={() => {
                      setShowSquadDrawer(false);
                      setShowInviteModal(true);
                    }}
                    className="text-[10px] font-black text-soothing-accent hover:text-soothing-accent-hover transition-colors uppercase tracking-wider"
                  >
                    + INVITE
                  </button>
                </div>
                <div className="space-y-1">
                  {members.map((member) => (
                    <div key={member.id} className="flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-foreground/[0.02] border border-transparent hover:border-foreground/5 transition-all">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={member.name} email={member.email} size={28} />
                        <span className="text-xs font-semibold text-foreground/80 truncate max-w-[110px]">{displayName(member)}</span>
                      </div>
                      <RoleBadge role={member.role} />
                    </div>
                  ))}
                </div>

                
                {pendingInvites.filter((i) => i.workspaceId === workspaceId).length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-foreground/35 font-heading">Pending</p>
                    {pendingInvites
                      .filter((i) => i.workspaceId === workspaceId)
                      .map((inv) => (
                        <div key={inv.id} className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-soothing-accent/25 bg-soothing-accent/[0.04] p-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex size-7 shrink-0 items-center justify-center rounded-full border border-foreground/5 text-foreground/40">
                              <Mail size={12} />
                            </div>
                            <span className="truncate text-[11px] font-semibold text-foreground/70 max-w-[120px]">{inv.email}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              onClick={() => acceptInvite(inv.id)}
                              title="Simulate accepting (demo)"
                              className="rounded-full border border-soothing-se/30 bg-soothing-se/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-soothing-se hover:bg-soothing-se/15"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => revokeInvite(inv.id)}
                              title="Revoke"
                              className="flex size-6 items-center justify-center rounded-full text-foreground/35 hover:text-soothing-ai"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            
            {activeUserRole && (
              <div className="pt-4 border-t border-foreground/5">
                <div className="flex items-center justify-between bg-foreground/[0.01] border border-foreground/5 p-2.5 rounded-xl text-[10px] font-bold uppercase tracking-wider text-foreground/45">
                  <span>My Active Role</span>
                  <span className="text-foreground bg-foreground/5 border border-foreground/5 px-2 py-0.5 rounded-md">{activeUserRole}</span>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      
      <Modal
        open={showInviteModal}
        onClose={() => setShowInviteModal(false)}
        title="Invite teammate"
        description="Add a new teammate to this sprint workspace."
      >
        <form onSubmit={handleInvite} className="mt-4 space-y-4">
          <Field label="Email Address">
            <TextInput
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="name@company.com"
            />
          </Field>
          <Field label="Discipline Role">
            <SelectMenu
              value={inviteRole}
              onChange={setInviteRole}
              options={Object.entries(inviteRoleLabels).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          <ModalFooter>
            <ModalCancelButton onClick={() => setShowInviteModal(false)} />
            <button type="submit" className="soothing-btn-brand px-5 py-2.5 text-xs cursor-pointer">
              Invite member
            </button>
          </ModalFooter>
        </form>
      </Modal>

      
      <Modal
        open={showCreateWorkspaceModal}
        onClose={() => setShowCreateWorkspaceModal(false)}
        title="Create new workspace"
        description="Spin up an opinionated product dashboard for your squad."
      >
        <form onSubmit={handleCreateWorkspace} className="mt-4 space-y-4">
          <Field label="Workspace Name">
            <TextInput
              type="text"
              required
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g. Atlas Product Team"
            />
          </Field>
          <Field label="Sprint Name (optional)">
            <TextInput
              type="text"
              value={newWsSprint}
              onChange={(e) => setNewWsSprint(e.target.value)}
              placeholder="e.g. Sprint 01: Onboarding Funnel"
            />
          </Field>
          <Field label="Sprint End Date (optional)">
            <DatePicker value={newWsSprintEnd} onChange={setNewWsSprintEnd} />
          </Field>
          <p className="-mt-1 text-[11px] text-foreground/40">
            Leave the sprint blank to run this workspace without one — no countdown will show.
          </p>
          <ModalFooter>
            <ModalCancelButton onClick={() => setShowCreateWorkspaceModal(false)} />
            <button type="submit" className="soothing-btn-brand px-5 py-2.5 text-xs cursor-pointer">
              Create workspace
            </button>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}
