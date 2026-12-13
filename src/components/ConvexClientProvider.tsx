"use client";

import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { ReactNode } from "react";
import { api } from "../../convex/_generated/api";

const url = process.env.NEXT_PUBLIC_CONVEX_URL;
// One client per browser tab, created at module load (not during render).
const convex = url ? new ConvexReactClient(url) : null;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  if (!convex) {
    return (
      <div className="flex min-h-screen items-center justify-center p-8 text-center text-ink-2">
        <p>
          NEXT_PUBLIC_CONVEX_URL is not set. Run <code className="measured">npx convex dev</code> once to create it.
        </p>
      </div>
    );
  }
  return (
    <ConvexAuthProvider
      client={convex}
      api={{ refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, isAuthenticated: api.auth.isAuthenticated }}
    >
      {children}
    </ConvexAuthProvider>
  );
}
