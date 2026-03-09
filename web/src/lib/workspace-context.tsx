"use client";

// active-workspace context — shared across the workspace pages
import { createContext, useContext } from "react";

export interface WorkspaceSummary {
  id: string;
  name: string;
  sprintName: string;
  sprintEndDate: string;
}

export interface WorkspaceMember {
  id: string;
  name?: string;
  email: string;
  role: "PM" | "SE" | "DESIGNER" | "AI_ENGINEER";
  receivesDigestEmail?: boolean;
}

export interface WorkspaceContextValue {
  workspaceId: string;
  setWorkspaceId: (id: string) => void;
  workspace: WorkspaceSummary | null;
  members: WorkspaceMember[];
  activeUserRole: string | null;
  workspaces: WorkspaceSummary[];
  reload: () => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider = WorkspaceContext.Provider;

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within a WorkspaceProvider");
  }
  return ctx;
}
