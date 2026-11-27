import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceClient } from "@/features/workspace/WorkspaceClient";

export const metadata: Metadata = {
  title: "Workspace",
  description:
    "Mango People collaborative workspace with Home Bento, Mango Space CRM, Directory, Notes & Docs, and Calendar & Files.",
};

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--bg-canvas)] p-6">
          <div className="mx-auto max-w-7xl animate-pulse space-y-4">
            <div className="h-16 rounded-2xl bg-[var(--bg-surface)]" />
            <div className="h-72 rounded-3xl bg-[var(--bg-surface)]" />
          </div>
        </div>
      }
    >
      <WorkspaceClient />
    </Suspense>
  );
}
