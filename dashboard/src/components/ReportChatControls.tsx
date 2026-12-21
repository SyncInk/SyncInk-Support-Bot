"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { Lock } from "lucide-react";

/**
 * Shared Cases & chat staff controls used by both the /report owner view
 * and Admin Control Panel -> Reports, so the two surfaces cannot drift.
 */

/**
 * Confirmation modal for closing a case chat. Rendered through a portal
 * to document.body so it always sits above the page (and above the
 * fullscreen chat shell), regardless of transformed ancestors created
 * by the page-transition wrapper in template.tsx.
 */
export function CloseChatConfirmModal({
  reportCode,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  reportCode: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="close-chat-title"
      onClick={() => !busy && onCancel()}
    >
      <div
        className="liquid-glass liquid-glass-panel rounded-3xl max-w-md w-full p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-red-500/10 border border-red-500/25 shrink-0">
            <Lock className="w-5 h-5 text-red-300" />
          </div>
          <div>
            <h3 id="close-chat-title" className="text-base font-bold text-white">
              Close this chat?
            </h3>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Case #{reportCode} will be marked closed. The applicant will no longer
              be able to send messages here, and the linked Discord thread on the support server will
              be archived and locked. You can reopen the chat later if needed.
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200 leading-relaxed">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/10 text-xs font-semibold transition-colors disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-red-500/80 hover:bg-red-500 text-white text-xs font-bold transition-colors disabled:opacity-40 flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{busy ? "Closing..." : "Close Chat"}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Chat container that can go fullscreen. In fullscreen the chat is
 * portalled to document.body: the page-transition wrapper in
 * template.tsx animates a transform, and a transformed ancestor
 * becomes the containing block for position:fixed descendants, which
 * previously made "fullscreen" size to the page wrapper, clip past
 * the right edge, and push the exit button off-screen.
 *
 * Fullscreen also gets: z-index above the navbar/Quick nav, dynamic
 * viewport units, Escape-to-exit, and body scroll-lock.
 */
export function FullscreenChatShell({
  active,
  onExit,
  className,
  fullscreenClassName,
  children,
}: {
  active: boolean;
  onExit: () => void;
  /** Classes for the normal (inline) layout. */
  className: string;
  /** Extra classes applied only in fullscreen (padding, background). */
  fullscreenClassName?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [active, onExit]);

  if (!active || typeof document === "undefined") {
    return <div className={className}>{children}</div>;
  }

  return createPortal(
    <div
      className={`fixed inset-0 z-[80] h-dvh w-dvw flex flex-col overflow-hidden ${fullscreenClassName ?? ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen chat"
    >
      {children}
    </div>,
    document.body
  );
}

/**
 * Confirmation modal for deleting one chat message. Same portal/Esc
 * behaviour as the close-chat modal.
 */
export function DeleteMessageConfirmModal({
  preview,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  preview: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-message-title"
      onClick={() => !busy && onCancel()}
    >
      <div
        className="liquid-glass liquid-glass-panel rounded-2xl max-w-md w-full p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <h3 id="delete-message-title" className="text-base font-semibold text-white">
            Delete this message?
          </h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            It will be removed from this chat and from the linked Discord thread.
            This cannot be undone.
          </p>
          {preview && (
            <div className="mt-3 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-300 line-clamp-3 break-words">
              {preview}
            </div>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200 leading-relaxed">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/10 text-xs font-semibold transition-colors disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-red-500/80 hover:bg-red-500 text-white text-xs font-semibold transition-colors disabled:opacity-40"
          >
            {busy ? "Deleting..." : "Delete message"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Confirmation modal for banning/unbanning the case owner from support. */
export function BanUserConfirmModal({
  username,
  banned,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  username: string;
  banned: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState("Abusive or explicit content in support chat");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog" aria-modal="true" onClick={() => !busy && onCancel()}>
      <div className="liquid-glass liquid-glass-panel rounded-2xl max-w-md w-full p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}>
        <div>
          <h3 className="text-base font-semibold text-white">
            {banned ? `Unban ${username}?` : `Permanently ban ${username} from support?`}
          </h3>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            {banned
              ? "They will be able to open cases and send messages again."
              : "They will not be able to open new cases or send messages/uploads in existing ones. Uploads on their open cases are locked immediately."}
          </p>
        </div>
        {!banned && (
          <input value={reason} onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg bg-black/30 border border-white/10 px-3 py-2 text-xs text-slate-200"
            placeholder="Ban reason" maxLength={500} />
        )}
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">{error}</div>
        )}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button type="button" disabled={busy} onClick={onCancel}
            className="px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/10 text-xs font-semibold disabled:opacity-40">
            Cancel
          </button>
          <button type="button" disabled={busy} onClick={() => onConfirm(reason)}
            className="px-4 py-2 rounded-lg bg-red-500/80 hover:bg-red-500 text-white text-xs font-semibold disabled:opacity-40">
            {busy ? "Working..." : banned ? "Unban user" : "Ban user"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/**
 * Attachment held by the explicit-content filter. Staff see it blurred
 * with approve/reject; everyone else sees only a placeholder (the API
 * also withholds the URL from non-staff).
 */
export function HeldAttachment({
  url,
  name,
  status,
  isStaff,
  onModerate,
}: {
  url?: string | null;
  name?: string | null;
  status: string;
  isStaff: boolean;
  onModerate?: (action: "approve_attachment" | "reject_attachment") => void;
}) {
  const [revealed, setRevealed] = React.useState(false);
  if (status === "REJECTED") {
    return (
      <div className="mt-2.5 pt-2 border-t border-white/[0.1] text-xs text-red-300">
        Attachment removed by staff (explicit content).
      </div>
    );
  }
  return (
    <div className="mt-2.5 pt-2 border-t border-white/[0.1] space-y-2">
      <div className="text-xs text-amber-200">
        Attachment held for staff review by the explicit-content filter{name ? `: ${name}` : ""}.
      </div>
      {isStaff && url && (
        <>
          <img src={url} alt="Held attachment under review"
            className={`max-h-56 max-w-full rounded-xl object-contain bg-black/40 border border-white/15 ${revealed ? "" : "blur-xl"}`} />
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setRevealed((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.09] text-slate-200 border border-white/10">
              {revealed ? "Blur" : "Reveal to review"}
            </button>
            <button type="button" onClick={() => onModerate?.("approve_attachment")}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-400/30">
              Approve
            </button>
            <button type="button" onClick={() => onModerate?.("reject_attachment")}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/25">
              Reject + strike
            </button>
          </div>
        </>
      )}
    </div>
  );
}
