import { Suspense } from "react";
import type { Metadata } from "next";
import { OAuthAuthorizeClient } from "@/features/workspace/OAuthAuthorizeClient";

export const metadata: Metadata = {
  title: "Authorize Mango MCP",
  description: "Connect ChatGPT, Claude, or external MCP clients to Mango People.",
};

export default function OAuthAuthorizePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-4">
          <div className="h-64 w-full max-w-md animate-pulse rounded-3xl bg-[var(--bg-surface)]" />
        </div>
      }
    >
      <OAuthAuthorizeClient />
    </Suspense>
  );
}
