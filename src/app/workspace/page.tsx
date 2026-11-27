import type { Metadata } from "next";
import { WorkspaceClient } from "@/features/workspace/WorkspaceClient";

export const metadata: Metadata = {
  title: "Workspace",
  description:
    "Mango People collaborative workspace with interactive Directory, Home Bento scratchpad, and upcoming modules.",
};

export default function WorkspacePage() {
  return <WorkspaceClient />;
}
