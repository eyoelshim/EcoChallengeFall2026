// Runs in the browser: needed for the clipboard.
"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

/**
 * Shows a challenge's invite link with a button that copies it.
 */
export function InviteLinkCard({ link }: { link: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
      setTimeout(() => setStatus("idle"), 2500);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">Invite to Challenge</h2>
      <p className="text-xs text-slate-500 mt-0.5">
        Share this link. New people request an account with this challenge waiting for them; existing
        participants go straight to joining it.
      </p>
      <div className="mt-4 flex flex-col sm:flex-row gap-2">
        <input
          readOnly
          value={link}
          aria-label="Challenge invite link"
          onFocus={(event) => event.currentTarget.select()}
          className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono text-slate-700"
        />
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors shadow-sm"
        >
          {status === "copied" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          {status === "copied" ? "Copied" : "Copy Link"}
        </button>
      </div>
      {status === "failed" && (
        <p className="mt-2 text-xs text-rose-600">Couldn&apos;t copy automatically. Select the link and copy it.</p>
      )}
    </div>
  );
}
