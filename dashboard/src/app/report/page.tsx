"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Shield,
  MessageSquare,
  RotateCcw,
  CheckCircle2,
  Clock,
  Send,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  Lock,
  Unlock,
  Paperclip,
  Maximize2,
  Minimize2,
  X,
  ArrowLeft,
  Copy,
  Check,
  RefreshCw,
  Search,
  Filter,
  User,
  ArrowRight,
  Database,
  FileText,
  AlertCircle,
  HelpCircle,
  Hash,
  Server,
  Layers,
  Trash2,
} from "lucide-react";
import { PublicNavbar } from "@/components/PublicNavbar";
import { PublicFooter } from "@/components/PublicFooter";
import { motion, MotionConfig } from "framer-motion";
import { transition, spring } from "@/lib/motion-tokens";
import { LiquidGlass, LiquidButton, LiquidCluster } from "@/components/liquid/LiquidSurface";
import {
  CloseChatConfirmModal,
  DeleteMessageConfirmModal,
  FullscreenChatShell,
  BanUserConfirmModal,
  HeldAttachment,
} from "@/components/ReportChatControls";
import DiscordMarkdown, {
  cleanSystemNotice,
  decodeHtmlEntitiesOnce,
} from "@/components/DiscordMarkdown";
import {
  collapseSystemNotices,
  sortChatMessages,
  formatCountdown,
  formatRelativeTime,
  formatAbsoluteTime,
} from "@/lib/report-session-shared";

interface CurrentUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  isOwner?: boolean;
  isAdmin?: boolean;
  isStaff?: boolean;
}

interface ReportItem {
  id: number;
  report_code: string;
  user_id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  guild_id: string;
  guild_name: string | null;
  bot_target: string;
  category: string;
  title: string;
  incident_date: string | null;
  affected_channels: string | null;
  description: string;
  evidence_links: string | null;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED" | "EXPIRED";
  priority: "LOW" | "NORMAL" | "HIGH" | "CRITICAL";
  assigned_staff_id: string | null;
  assigned_staff_name: string | null;
  admin_notes: string | null;
  discord_thread_id?: string | null;
  attachments_allowed?: boolean;
  user_banned?: boolean;
  session_deadline_at?: string | null;
  session_expired_at?: string | null;
  created_at: string;
  updated_at: string;
  message_count?: number;
  last_message_at?: string;
}

interface ChatMessage {
  id: number;
  report_id: number;
  sender_id: string;
  sender_name: string;
  sender_avatar: string | null;
  sender_role: "OWNER" | "ADMIN" | "STAFF" | "USER";
  message: string;
  is_staff_reply: boolean;
  attachment_url?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  attachment_size?: number | null;
  attachment_status?: string | null;
  attachment_hold_reason?: string | null;
  discord_message_id?: string | null;
  message_type?: string;
  created_at: string;
}

function getAvatarUrl(userId?: string | null, avatarHash?: string | null): string {
  if (userId === "admin" || (avatarHash && (avatarHash.includes("syncink-admin") || avatarHash.includes("admin")))) {
    return "/syncink-admin.jpg";
  }
  if (avatarHash) {
    if (avatarHash.startsWith("http") || avatarHash.startsWith("/")) return avatarHash;
    const isGif = avatarHash.startsWith("a_");
    const ext = isGif ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}?size=128`;
  }
  const idx = Math.abs(parseInt(userId || "0", 10) % 5);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

export default function ReportPortalPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Tab state
  const [activeTab, setActiveTab] = useState<"submit" | "cases">("submit");

  // Reports state
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [userAttachment, setUserAttachment] = useState<File | null>(null);
  const [uploadingUserAttachment, setUploadingUserAttachment] = useState(false);
  const userFileInputRef = useRef<HTMLInputElement>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [session, setSession] = useState<{
    awaiting_user: boolean;
    deadline_at: string | null;
    expired_at: string | null;
  } | null>(null);
  const [chatError, setChatError] = useState("");
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Live clock for the session countdown / relative timestamps
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [isFullscreenChat, setIsFullscreenChat] = useState(false);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  // Staff controls (owner/admin/staff managing cases from this view)
  const [updatingReportStatus, setUpdatingReportStatus] = useState(false);
  const [showCloseChatConfirm, setShowCloseChatConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChatMessage | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [deleteMessageError, setDeleteMessageError] = useState<string | null>(null);
  const [closeChatError, setCloseChatError] = useState<string | null>(null);
  const [staffActionError, setStaffActionError] = useState("");
  const [showBanConfirm, setShowBanConfirm] = useState(false);
  const [banBusy, setBanBusy] = useState(false);
  const [banError, setBanError] = useState<string | null>(null);

  // Guards against stale chat responses landing after a case switch:
  // only the currently selected case may write messages/session state.
  const selectedReportIdRef = useRef<number | null>(null);
  useEffect(() => {
    selectedReportIdRef.current = selectedReport?.id ?? null;
  }, [selectedReport?.id]);

  // Form state
  const [botTarget, setBotTarget] = useState("SyncInk Ticket Bot");
  const [category, setCategory] = useState("DATA_LOSS");
  const [guildId, setGuildId] = useState("");
  const [guildName, setGuildName] = useState("");
  const [title, setTitle] = useState("");
  const [incidentDate, setIncidentDate] = useState("");
  const [affectedChannels, setAffectedChannels] = useState("");
  const [description, setDescription] = useState("");
  const [evidenceLinks, setEvidenceLinks] = useState("");
  const [priority, setPriority] = useState<"NORMAL" | "HIGH" | "CRITICAL">("HIGH");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Ensure the page stays at the top on initial mount
  useEffect(() => {
    if (typeof window !== "undefined" && !window.location.hash) {
      window.scrollTo(0, 0);
    }
  }, []);

  // 1. Fetch current user authentication
  useEffect(() => {
    async function loadUser() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user) {
            setCurrentUser(data.user);
          }
        }
      } catch (err) {
        console.error("Auth check failed:", err);
      } finally {
        setAuthLoading(false);
      }
    }
    loadUser();
  }, []);

  // 2. Fetch reports when user is available or tab changes to cases
  useEffect(() => {
    if (currentUser) {
      fetchReports();
    }
  }, [currentUser, activeTab]);

  // 3. Poll chat messages when a report is selected.
  // Depend on the id only: selectedReport object identity changes on
  // every poll merge, which used to reset the interval constantly.
  const selectedReportId = selectedReport?.id;
  useEffect(() => {
    if (!selectedReportId) return;

    fetchMessages(selectedReportId);
    const interval = setInterval(() => {
      fetchMessages(selectedReportId, true);
    }, 3000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedReportId]);

  // Auto scroll messages strictly within the inner chat container (NEVER scroll the page window)
  useEffect(() => {
    if (chatContainerRef.current && messages.length > 0) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages.length]);

  async function fetchReports() {
    setReportsLoading(true);
    try {
      const res = await fetch("/api/reports");
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
        // Auto-select first report if in cases view and none selected
        if (data.reports?.length > 0 && !selectedReport && activeTab === "cases") {
          setSelectedReport(data.reports[0]);
        }
      }
    } catch (err) {
      console.error("Failed to load reports:", err);
    } finally {
      setReportsLoading(false);
    }
  }

  async function fetchMessages(reportId: number, silent = false) {
    if (!silent) setMessagesLoading(true);
    try {
      const [msgRes, repRes] = await Promise.all([
        fetch(`/api/reports/${reportId}/messages`),
        fetch(`/api/reports/${reportId}`),
      ]);

      // A slower response for a previously selected case must never
      // overwrite the case the user has since switched to.
      if (selectedReportIdRef.current !== reportId) return;

      if (msgRes.ok) {
        const data = await msgRes.json();
        if (selectedReportIdRef.current !== reportId) return;
        setMessages(sortChatMessages(data.messages || []));
        if (data.session) setSession(data.session);
      }

      if (repRes.ok) {
        const repData = await repRes.json();
        if (selectedReportIdRef.current !== reportId) return;
        if (repData.report) {
          setSelectedReport((prev) => (prev && prev.id === reportId ? { ...prev, ...repData.report } : prev));
        }
        if (repData.session) setSession(repData.session);
      }
    } catch (err) {
      console.error("Failed to fetch messages:", err);
    } finally {
      if (!silent) setMessagesLoading(false);
    }
  }

  async function handleSendMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!selectedReport || sendingMessage || uploadingUserAttachment) return;
    if (!newMessage.trim() && !userAttachment) return;

    setSendingMessage(true);
    setChatError("");
    try {
      let attachmentUrl: string | null = null;
      let attachmentName: string | null = null;
      let attachmentType: string | null = null;
      let attachmentSize: number | null = null;

      if (userAttachment) {
        setUploadingUserAttachment(true);
        const fd = new FormData();
        fd.append("file", userAttachment);

        const upRes = await fetch(`/api/reports/${selectedReport.id}/upload`, {
          method: "POST",
          body: fd,
        });

        if (!upRes.ok) {
          const errData = await upRes.json().catch(() => ({}));
          throw new Error(errData.error || "Attachment upload failed");
        }

        const upData = await upRes.json();
        attachmentUrl = upData.attachment_token;
        attachmentName = upData.name;
        attachmentType = upData.type;
        attachmentSize = upData.size;
      }

      const res = await fetch(`/api/reports/${selectedReport.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: newMessage.trim(),
          attachment_token: attachmentUrl,
          attachment_name: attachmentName,
          attachment_type: attachmentType,
          attachment_size: attachmentSize,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.message) {
          setMessages((prev) => sortChatMessages([...prev, data.message]));
          if (data.session) setSession(data.session);
          setNewMessage("");
          setUserAttachment(null);
          if (userFileInputRef.current) userFileInputRef.current.value = "";
        }
      } else {
        const errData = await res.json().catch(() => ({}));
        setChatError(errData.error || "Failed to send message");
        if (errData.code === "session_expired" || errData.code === "chat_closed") {
          fetchMessages(selectedReport.id, true);
        }
      }
    } catch (err: any) {
      setChatError(err?.message || "Failed to send message");
    } finally {
      setSendingMessage(false);
      setUploadingUserAttachment(false);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!currentUser) {
      setFormError("You must sign in with Discord before filing a report.");
      return;
    }

    if (!guildId.trim() || !/^\d{17,20}$/.test(guildId.trim())) {
      setFormError("Please enter a valid Discord Server (Guild) ID (17-20 digits).");
      return;
    }

    if (!title.trim() || title.trim().length < 4) {
      setFormError("Please provide a descriptive title (at least 4 characters).");
      return;
    }

    if (!description.trim() || description.trim().length < 15) {
      setFormError("Please provide detailed description and scope of the loss (at least 15 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guild_id: guildId.trim(),
          guild_name: guildName.trim() || undefined,
          bot_target: botTarget,
          category,
          title: title.trim(),
          incident_date: incidentDate.trim() || undefined,
          affected_channels: affectedChannels.trim() || undefined,
          description: description.trim(),
          evidence_links: evidenceLinks.trim() || undefined,
          priority,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit report.");
      }

      setFormSuccess(`Report #${data.report.report_code} created successfully! Opening recovery workspace...`);
      // Reset form
      setGuildId("");
      setGuildName("");
      setTitle("");
      setIncidentDate("");
      setAffectedChannels("");
      setDescription("");
      setEvidenceLinks("");

      // Refresh reports list and switch to cases view with the new report selected
      await fetchReports();
      setSelectedReport(data.report);
      setActiveTab("cases");
    } catch (err: any) {
      setFormError(err.message || "An error occurred while submitting your report.");
    } finally {
      setSubmitting(false);
    }
  }

  // Staff: close / reopen the selected case. The API authorizes
  // staff/owner and archives+locks (or unarchives+unlocks) the linked
  // Discord thread; on Discord failure it returns an error and leaves
  // the case untouched, which we surface inline.
  async function handleUpdateStatus(reportId: number, newStatus: string): Promise<boolean> {
    setUpdatingReportStatus(true);
    setStaffActionError("");
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.session && selectedReportIdRef.current === reportId) setSession(data.session);
        setSelectedReport((prev) =>
          prev && prev.id === reportId
            ? { ...prev, ...(data.report || {}), status: (data.report?.status || newStatus) as ReportItem["status"] }
            : prev
        );
        setReports((prev) =>
          prev.map((r) =>
            r.id === reportId
              ? { ...r, ...(data.report || {}), status: (data.report?.status || newStatus) as ReportItem["status"] }
              : r
          )
        );
        if (selectedReportIdRef.current === reportId) fetchMessages(reportId, true);
        return true;
      }
      const err = await res.json().catch(() => ({}));
      const message = err.error || "Failed to update status";
      if (newStatus === "CLOSED") {
        setCloseChatError(message);
      } else {
        setStaffActionError(message);
      }
      return false;
    } catch {
      if (newStatus === "CLOSED") {
        setCloseChatError("Network error while closing the chat. Nothing was changed — please try again.");
      } else {
        setStaffActionError("Network error updating the case. Nothing was changed — please try again.");
      }
      return false;
    } finally {
      setUpdatingReportStatus(false);
    }
  }

  async function handleCloseChat() {
    if (!selectedReport) return;
    setCloseChatError(null);
    const ok = await handleUpdateStatus(selectedReport.id, "CLOSED");
    if (ok) setShowCloseChatConfirm(false);
  }

  async function handleDeleteMessage() {
    if (!selectedReport || !deleteTarget) return;
    setDeletingMessage(true);
    setDeleteMessageError(null);
    try {
      const res = await fetch(
        `/api/reports/${selectedReport.id}/messages/${deleteTarget.id}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteMessageError(data.error || "Could not delete that message. Please try again.");
        return;
      }
      setMessages((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
      if (data.warning) setChatError(data.warning);
    } catch {
      setDeleteMessageError("Network error while deleting. The message was not removed — please try again.");
    } finally {
      setDeletingMessage(false);
    }
  }

  // Staff: allow / lock attachment uploads for the selected case.
  async function handleToggleAttachments(reportId: number, allowed: boolean) {
    setStaffActionError("");
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attachments_allowed: allowed }),
      });
      if (res.ok) {
        setSelectedReport((prev) =>
          prev && prev.id === reportId ? { ...prev, attachments_allowed: allowed } : prev
        );
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, attachments_allowed: allowed } : r))
        );
        if (selectedReportIdRef.current === reportId) fetchMessages(reportId, true);
      } else {
        const err = await res.json().catch(() => ({}));
        setStaffActionError(err.error || "Failed to update attachment permission");
      }
    } catch {
      setStaffActionError("Network error updating attachment permission. Nothing was changed — please try again.");
    }
  }

  async function handleModeration(action: string, extra: Record<string, any> = {}) {
    if (!selectedReport) return;
    setStaffActionError("");
    const res = await fetch(`/api/reports/${selectedReport.id}/moderation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Moderation action failed");
    return data;
  }

  async function handleBanToggle(reason: string) {
    if (!selectedReport) return;
    setBanBusy(true);
    setBanError(null);
    try {
      const data = await handleModeration(selectedReport.user_banned ? "unban" : "ban", { reason });
      setSelectedReport((prev) => (prev ? { ...prev, user_banned: Boolean(data.banned) } : prev));
      setShowBanConfirm(false);
      fetchMessages(selectedReport.id, true);
    } catch (e: any) {
      setBanError(e?.message || "Moderation action failed");
    } finally {
      setBanBusy(false);
    }
  }

  async function handleAttachmentModeration(messageId: number, action: "approve_attachment" | "reject_attachment") {
    if (!selectedReport) return;
    try {
      await handleModeration(action, { message_id: messageId });
      fetchMessages(selectedReport.id, true);
    } catch (e: any) {
      setStaffActionError(e?.message || "Attachment moderation failed");
    }
  }

  function handleCopy(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const isStaff = Boolean(
    currentUser?.isOwner ||
    currentUser?.isAdmin ||
    currentUser?.isStaff ||
    currentUser?.id === "admin" ||
    currentUser?.id === "930306512864280607"
  );

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen text-slate-100 flex flex-col font-sans selection:bg-brand-blue selection:text-white relative overflow-x-clip pb-16">
      <PublicNavbar />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring.liquid}
          className="relative border-b border-white/[0.08] pb-7 mb-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-red-300/90 mb-3">
                Incident response &amp; data recovery desk
              </div>
              <h1 className="text-2xl sm:text-4xl font-semibold text-white tracking-tight">
                Data Loss Recovery &amp; Bot Inquiries
              </h1>
              <p className="text-sm sm:text-base text-slate-300/85 max-w-2xl mt-2 leading-relaxed">
                Experiencing missing ticket transcripts, accidental wipe, or technical bot disruptions? Open a recovery inquiry to communicate directly with SyncInk administrators and engineers.
              </p>
            </div>
          </div>

          {/* Liquid Metaball Mode Switcher */}
          <div className="mt-6 border-t border-white/[0.08] pt-5">
            <LiquidCluster
              activeId={activeTab}
              onSelect={(id) => setActiveTab(id as "submit" | "cases")}
              className="p-1 rounded-xl liquid-glass w-fit"
              pillTint="rgba(255, 255, 255, 0.16)"
              items={[
                {
                  id: "submit",
                  label: (
                    <span className="inline-flex items-center gap-2">
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>Submit request</span>
                    </span>
                  ),
                },
                {
                  id: "cases",
                  label: (
                    <span className="inline-flex items-center gap-2">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span>Cases &amp; chat</span>
                      {reports.length > 0 && (
                        <span className="text-[10px] font-mono font-medium text-slate-300 tabular-nums">
                          {reports.length}
                        </span>
                      )}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </motion.div>

        {/* Auth Check Banner */}
        {!authLoading && !currentUser && (
          <LiquidGlass variant="surface" accent="blue" className="mb-8 p-5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1 relative z-10">
              <h3 className="font-semibold text-white text-sm sm:text-base flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-400" />
                <span>Sign in with Discord to submit or view inquiries</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-300/85 max-w-xl leading-relaxed">
                Authentication verifies server administration rights, protects transcript recovery access, and opens private chat with support engineers.
              </p>
            </div>
            <LiquidButton
              href="/api/auth/discord?redirect=/report"
              tone="primary"
              className="w-full sm:w-auto h-10 px-5 rounded-lg font-medium text-xs sm:text-sm shrink-0 relative z-10"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 127.14 96.36">
                <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,45.91,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,45.91,96.12,53,91.08,65.69,84.69,65.69Z" />
              </svg>
              <span>Sign in with Discord</span>
            </LiquidButton>
          </LiquidGlass>
        )}

        {/* ========================================================= */}
        {/* TAB 1: SUBMIT RECOVERY REQUEST */}
        {/* ========================================================= */}
        {activeTab === "submit" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Form Column */}
            <div className="lg:col-span-2 space-y-6">
              <LiquidGlass variant="panel" accent="blue" className="p-6 sm:p-8 rounded-2xl">
                <div className="flex items-center gap-2.5 pb-5 border-b border-white/[0.06]">
                  <RotateCcw className="w-5 h-5 text-blue-400" />
                  <div>
                    <h2 className="text-lg font-bold text-white">Create Recovery Report</h2>
                    <p className="text-xs text-slate-400">Please provide as much verifiable context as possible.</p>
                  </div>
                </div>

                {formError && (
                  <div className="mt-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs sm:text-sm text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{formError}</span>
                  </div>
                )}

                {formSuccess && (
                  <div className="mt-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs sm:text-sm text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>{formSuccess}</span>
                  </div>
                )}

                <form onSubmit={handleSubmitReport} className="mt-6 space-y-5">
                  {/* Bot Target Selector */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      <span className="flex items-center gap-1.5">
                        <span>Target Bot System</span>
                        <span className="text-red-400">*</span>
                      </span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        { name: "SyncInk Ticket Bot", desc: "Tickets, Threads & Transcripts", border: "hover:border-blue-400/50", active: "border-blue-400/60 bg-blue-500/20 shadow-[0_8px_24px_rgba(59,130,246,0.18)]" },
                        { name: "SyncInk Voice Bot", desc: "Dynamic Hubs & Voice Controls", border: "hover:border-cyan-400/50", active: "border-cyan-400/60 bg-cyan-500/20 shadow-[0_8px_24px_rgba(6,182,212,0.18)]" },
                        { name: "SyncInk Radio Bot", desc: "24/7 Radio, Audia AI & Playback", border: "hover:border-purple-400/50", active: "border-purple-400/60 bg-purple-500/20 shadow-[0_8px_24px_rgba(168,85,247,0.18)]" },
                        { name: "SyncInk Support & Security Bot", desc: "Defense Shield & Quarantine Logs", border: "hover:border-indigo-400/50", active: "border-indigo-400/60 bg-indigo-500/20 shadow-[0_8px_24px_rgba(99,102,241,0.18)]" },
                        { name: "All / Ecosystem Incident", desc: "Cross-bot or database anomaly", border: "hover:border-emerald-400/50", active: "border-emerald-400/60 bg-emerald-500/20 shadow-[0_8px_24px_rgba(16,185,129,0.18)]" },
                      ].map((item) => (
                        <button
                          key={item.name}
                          type="button"
                          onClick={() => setBotTarget(item.name)}
                          className={`p-3.5 rounded-2xl border text-left transition-all ${
                            botTarget === item.name
                              ? `liquid-glass backdrop-blur-xl ${item.active} text-white`
                              : `liquid-glass liquid-glass-subtle text-slate-300 ${item.border}`
                          }`}
                        >
                          <div className="font-bold text-xs">{item.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Incident Category */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      <span className="flex items-center gap-1.5">
                        <span>Inquiry Category</span>
                        <span className="text-red-400">*</span>
                      </span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: "DATA_LOSS", label: "Major Data Loss" },
                        { id: "TRANSCRIPT_RECOVERY", label: "Transcript Recovery" },
                        { id: "BOT_OUTAGE", label: "Bot Crash / Outage" },
                        { id: "OTHER", label: "Other Technical Issue" },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategory(cat.id)}
                          className={`py-2.5 px-3 rounded-lg text-xs font-semibold border transition-all text-center ${
                            category === cat.id
                              ? "liquid-glass-btn liquid-btn-primary text-white border-blue-400/50"
                              : "liquid-glass text-slate-300 hover:text-white"
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Guild ID & Guild Name */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                        <span className="flex items-center gap-1.5">
                          <span>Discord Server ID (Guild ID)</span>
                          <span className="text-red-400">*</span>
                        </span>
                      </label>
                      <input
                        type="text"
                        value={guildId}
                        onChange={(e) => setGuildId(e.target.value)}
                        placeholder="e.g. 123456789012345678"
                        required
                        className="w-full px-4 py-2.5 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm font-mono"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">Right-click your server name in Discord → Copy Server ID</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                        Server Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={guildName}
                        onChange={(e) => setGuildName(e.target.value)}
                        placeholder="e.g. SyncInk Official"
                        className="w-full px-4 py-2.5 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  {/* Subject Title */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      <span className="flex items-center gap-1.5">
                        <span>Subject / Summary</span>
                        <span className="text-red-400">*</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Requesting recovery for 12 ticket transcripts from yesterday's migration"
                      required
                      className="w-full px-4 py-2.5 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm"
                    />
                  </div>

                  {/* Date & Affected Channels */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                        Approximate Date &amp; Time of Loss
                      </label>
                      <input
                        type="text"
                        value={incidentDate}
                        onChange={(e) => setIncidentDate(e.target.value)}
                        placeholder="e.g. Yesterday ~6:30 PM UTC"
                        className="w-full px-4 py-2.5 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                        <span className="flex items-center gap-1.5">
                          <span>Affected Channels / Threads</span>
                        </span>
                      </label>
                      <input
                        type="text"
                        value={affectedChannels}
                        onChange={(e) => setAffectedChannels(e.target.value)}
                        placeholder="e.g. #tickets (1520...), ticket-0042"
                        className="w-full px-4 py-2.5 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm font-mono"
                      />
                    </div>
                  </div>

                  {/* Detailed Description */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      <span className="flex items-center gap-1.5">
                        <span>Detailed Incident Notes &amp; Data Lost</span>
                        <span className="text-red-400">*</span>
                      </span>
                    </label>
                    <textarea
                      rows={5}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Please explain what data is missing, what command or event triggered it, any specific users or ticket creators involved, and what you need recovered..."
                      required
                      className="w-full px-4 py-3 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm resize-y"
                    />
                  </div>

                  {/* Evidence / Transcript Hashes */}
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                      <span className="flex items-center gap-1.5">
                        <span>Evidence Links, Transcripts or Screenshot URLs</span>
                      </span>
                    </label>
                    <input
                      type="text"
                      value={evidenceLinks}
                      onChange={(e) => setEvidenceLinks(e.target.value)}
                      placeholder="e.g. https://syncink.site/dashboard/... or Imgur / Discord message links"
                      className="w-full px-4 py-2.5 rounded-2xl liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm"
                    />
                  </div>

                  {/* Priority selector */}
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-slate-400">Urgency Level:</span>
                    <div className="flex items-center gap-2">
                      {(["NORMAL", "HIGH", "CRITICAL"] as const).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPriority(p)}
                          className={`px-3 py-1 rounded-md text-xs font-semibold transition-all border ${
                            priority === p
                              ? p === "CRITICAL"
                                ? "bg-red-500/25 text-red-200 border-red-400/50 backdrop-blur-md"
                                : p === "HIGH"
                                ? "bg-amber-500/25 text-amber-200 border-amber-400/50 backdrop-blur-md"
                                : "bg-blue-500/25 text-blue-200 border-blue-400/50 backdrop-blur-md"
                              : "liquid-glass text-slate-400 hover:text-white"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-4 border-t border-white/[0.08]">
                    <LiquidButton
                      type="submit"
                      tone="primary"
                      disabled={submitting || !currentUser}
                      className="w-full py-3.5 px-6 rounded-lg font-semibold text-sm disabled:opacity-50"
                    >
                      {submitting ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Dispatching Recovery Case...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Submit Report &amp; Open Chat</span>
                        </>
                      )}
                    </LiquidButton>
                  </div>
                </form>
              </LiquidGlass>
            </div>

            {/* Sidebar Guidelines Column */}
            <div className="space-y-6">
              {/* How Recovery Works */}
              <LiquidGlass variant="surface" className="p-6 rounded-2xl space-y-4">
                <div className="flex items-center gap-2 text-blue-400">
                  <Database className="w-4 h-4" />
                  <h3 className="font-bold text-white text-sm">How Data Recovery Works</h3>
                </div>
                <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white">Continuous Archiving:</strong> Ticket Bot message batches, attachments, and thread events are backed up to PostgreSQL.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white">Transcript Retrieval:</strong> If a ticket channel was pruned or closed prematurely, we can export HTML/JSON transcripts directly into your dashboard.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-white">Direct Support Chat:</strong> Staff and administrators communicate directly with you in this chat to review your issue and recover lost data.
                    </span>
                  </li>
                </ul>
              </LiquidGlass>

              {/* Verified Identity Card */}
              {currentUser && (
                <LiquidGlass variant="subtle" className="p-5 rounded-2xl flex items-center gap-3">
                  <div className="relative">
                    <img
                      src={getAvatarUrl(currentUser.id, currentUser.avatar)}
                      alt={currentUser.username}
                      className="w-11 h-11 rounded-xl object-cover border border-white/10"
                    />
                    <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-[#060812]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {currentUser.global_name || currentUser.username}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      ID: {currentUser.id}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-blue-300">
                    {isStaff ? "Staff / Admin" : "Verified"}
                  </span>
                </LiquidGlass>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: RECOVERY CHAT & ACTIVE CASES WORKSPACE */}
        {/* ========================================================= */}
        {activeTab === "cases" && (
          <div>
            {reports.length === 0 && !reportsLoading ? (
              <LiquidGlass variant="panel" className="text-center py-16 px-4 rounded-2xl">
                <RotateCcw className="w-10 h-10 text-slate-400 mx-auto mb-3" />
                <h3 className="text-lg font-bold text-white">No Recovery Reports Filed</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  You have not submitted any data loss recovery inquiries yet. Click below to file a new case.
                </p>
                <LiquidButton
                  onClick={() => setActiveTab("submit")}
                  tone="primary"
                  className="mt-5 px-5 py-2.5 rounded-lg text-xs font-semibold"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Create Recovery Inquiry</span>
                </LiquidButton>
              </LiquidGlass>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[580px] lg:min-h-[640px]">
                {/* Reports Selector Sidebar */}
                <LiquidGlass
                  variant="surface"
                  className={`lg:col-span-4 rounded-2xl p-4 flex flex-col h-[580px] lg:h-[640px] ${
                    mobileShowChat && selectedReport ? "hidden lg:flex" : "flex"
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Your Inquiries ({reports.length})
                    </span>
                    <button
                      onClick={fetchReports}
                      disabled={reportsLoading}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
                      title="Refresh reports"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${reportsLoading ? "animate-spin" : ""}`} />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {reports.map((rep) => {
                      const isSelected = selectedReport?.id === rep.id;
                      const statusColors = {
                        OPEN: "text-red-400",
                        IN_PROGRESS: "text-amber-400",
                        RESOLVED: "text-emerald-400",
                        CLOSED: "text-slate-400",
                        EXPIRED: "text-orange-300",
                      };

                      return (
                        <button
                          key={rep.id}
                          onClick={() => {
                            if (selectedReport?.id !== rep.id) {
                              // Clear the previous case's thread immediately
                              // so it never shows under the new case header.
                              setMessages([]);
                              setSession(null);
                              setChatError("");
                              setStaffActionError("");
                            }
                            selectedReportIdRef.current = rep.id;
                            setSelectedReport(rep);
                            setMobileShowChat(true);
                          }}
                          className={`w-full p-3.5 rounded-2xl border text-left transition-all ${
                            isSelected
                              ? "liquid-glass backdrop-blur-xl bg-blue-500/20 border-blue-400/50 text-white shadow-[0_8px_24px_rgba(59,130,246,0.16)]"
                              : "liquid-glass liquid-glass-subtle text-slate-300 hover:text-white"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-mono text-xs font-bold text-blue-400">
                              #{rep.report_code}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                                (statusColors[rep.status] || statusColors.OPEN).split(" ")[1]
                              }`}
                            >
                              {rep.status.replace("_", " ")}
                            </span>
                          </div>

                          <div className="font-semibold text-xs text-white line-clamp-1 mb-1">
                            {decodeHtmlEntitiesOnce(rep.title)}
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="truncate max-w-[140px]">{rep.bot_target}</span>
                            <span>{new Date(rep.created_at).toLocaleDateString()}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] mt-auto">
                    <LiquidButton
                      onClick={() => setActiveTab("submit")}
                      tone="glass"
                      className="w-full py-2.5 rounded-lg text-xs font-semibold"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>New Inquiry</span>
                    </LiquidButton>
                  </div>
                </LiquidGlass>

                {/* Main Chat Workspace. Fullscreen is portalled to
                    document.body by FullscreenChatShell — the page
                    transition wrapper's transform otherwise traps
                    position:fixed and clips the chat off-screen. */}
                <FullscreenChatShell
                  active={isFullscreenChat}
                  onExit={() => setIsFullscreenChat(false)}
                  fullscreenClassName="bg-[#060916]/95 backdrop-blur-2xl"
                  className={`liquid-glass liquid-glass-panel lg-chromatic rounded-2xl flex flex-col overflow-hidden lg:col-span-8 h-[580px] lg:h-[640px] ${
                    !mobileShowChat && !selectedReport ? "hidden lg:flex" : "flex"
                  }`}
                >
                  {selectedReport ? (
                    <>
                      {/* Case Header */}
                      <div className="p-3.5 sm:p-5 border-b border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-3 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Back Button on Mobile */}
                          <button
                            type="button"
                            onClick={() => setMobileShowChat(false)}
                            className="lg:hidden p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 transition-colors shrink-0"
                            title="Back to inquiries"
                          >
                            <ArrowLeft className="w-4 h-4" />
                          </button>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className="font-mono text-sm font-black text-blue-400">
                                #{selectedReport.report_code}
                              </span>
                              <span className="text-[11px] font-medium text-slate-400">
                                {selectedReport.bot_target}
                              </span>
                              <span className="text-slate-600">·</span>
                              <span className="text-[11px] font-medium text-slate-400">
                                {selectedReport.category.replace(/_/g, " ").toLowerCase()}
                              </span>
                              {selectedReport.attachments_allowed ? (
                                <span className="text-[11px] font-medium text-emerald-300">Uploads allowed</span>
                              ) : (
                                <span className="text-[11px] font-medium text-slate-500">Uploads locked</span>
                              )}
                            </div>
                            <h3 className="font-bold text-xs sm:text-base text-white truncate">
                              {decodeHtmlEntitiesOnce(selectedReport.title)}
                            </h3>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                              <span className="inline-flex items-center gap-1">
                                <Server className="w-3 h-3 text-slate-500" />
                                {selectedReport.guild_name || "Discord server"}
                              </span>
                              <span>•</span>
                              <span title={formatAbsoluteTime(selectedReport.created_at)}>
                                Opened {formatRelativeTime(selectedReport.created_at, nowTick)}
                              </span>
                              {selectedReport.assigned_staff_name && (
                                <>
                                  <span>•</span>
                                  <span className="text-emerald-400 font-semibold">
                                    Assigned: {selectedReport.assigned_staff_name}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Status badge & Fullscreen toggle */}
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setIsFullscreenChat(!isFullscreenChat)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border border-white/10 transition-colors"
                            title={isFullscreenChat ? "Exit Fullscreen" : "Fullscreen Chat"}
                          >
                            {isFullscreenChat ? (
                              <Minimize2 className="w-4 h-4" />
                            ) : (
                              <Maximize2 className="w-4 h-4" />
                            )}
                          </button>
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              selectedReport.status === "RESOLVED"
                                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                                : selectedReport.status === "IN_PROGRESS"
                                ? "bg-amber-500/10 text-amber-400 border-amber-500/25"
                                : selectedReport.status === "EXPIRED"
                                ? "bg-orange-500/10 text-orange-300 border-orange-500/25"
                                : selectedReport.status === "CLOSED"
                                ? "bg-slate-500/10 text-slate-400 border-slate-500/25"
                                : "bg-red-500/10 text-red-400 border-red-500/25"
                            }`}
                          >
                            {selectedReport.status.replace("_", " ")}
                          </span>
                        </div>
                      </div>

                      {/* Staff action bar — owner/admin/staff only.
                          Regular users never see these controls; the
                          API also authorizes staff/owner server-side. */}
                      {isStaff && (
                        <div className="px-3.5 sm:px-5 py-2.5 border-b border-white/[0.08] bg-white/[0.015] flex flex-wrap items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mr-1">
                            Staff
                          </span>
                          {selectedReport.status === "CLOSED" || selectedReport.status === "EXPIRED" ? (
                            <button
                              type="button"
                              disabled={updatingReportStatus}
                              onClick={() => handleUpdateStatus(selectedReport.id, "IN_PROGRESS")}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-400/30 transition-colors disabled:opacity-40 flex items-center gap-1.5"
                              title="Reopen this chat and its Discord thread"
                            >
                              <Unlock className="w-3.5 h-3.5" />
                              <span>{updatingReportStatus ? "Reopening..." : "Reopen Chat"}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={updatingReportStatus}
                              onClick={() => {
                                setCloseChatError(null);
                                setShowCloseChatConfirm(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/25 transition-colors disabled:opacity-40 flex items-center gap-1.5"
                              title="Close this chat and archive + lock its Discord thread"
                            >
                              <Lock className="w-3.5 h-3.5" />
                              <span>Close Chat</span>
                            </button>
                          )}

                          <span className="h-4 w-px bg-white/10 mx-1 hidden sm:inline-block" />

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleAttachments(selectedReport.id, !selectedReport.attachments_allowed)
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border flex items-center gap-1.5 ${
                              selectedReport.attachments_allowed
                                ? "bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
                                : "bg-white/[0.03] hover:bg-white/[0.06] text-slate-400 hover:text-slate-200 border-white/10"
                            }`}
                            title={
                              selectedReport.attachments_allowed
                                ? "Click to lock attachment uploads"
                                : "Click to allow attachment uploads"
                            }
                          >
                            {selectedReport.attachments_allowed ? (
                              <>
                                <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Uploads: Allowed</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5 text-slate-400" />
                                <span>Uploads: Locked</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => { setBanError(null); setShowBanConfirm(true); }}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/25 transition-colors flex items-center gap-1.5"
                            title={selectedReport.user_banned ? "Unban this user from support" : "Permanently ban this user from support"}
                          >
                            <span>{selectedReport.user_banned ? "Unban User" : "Ban User"}</span>
                          </button>

                          {selectedReport.discord_thread_id && (
                            <a
                              href={`https://discord.com/channels/1520457643842342912/${selectedReport.discord_thread_id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/20 text-xs font-medium transition-colors flex items-center gap-1.5"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Discord Thread</span>
                            </a>
                          )}

                          {staffActionError && (
                            <span className="w-full text-xs text-red-300 flex items-start gap-1.5 pt-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{staffActionError}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Chat Messages Body */}
                      <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3.5">
                        {/* Initial system banner */}
                        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-slate-300 flex items-start gap-2.5">
                          <div>
                            <span className="font-semibold text-white">Direct Support Channel:</span> You are connected with the SyncInk technical support team. When additional files or logs are needed, staff will enable attachment uploads for your case.
                          </div>
                        </div>

                        {session?.awaiting_user && session.deadline_at &&
                          selectedReport.status !== "CLOSED" && selectedReport.status !== "EXPIRED" && (
                          <div className="p-3 rounded-xl bg-amber-500/[0.07] border border-amber-400/20 text-xs text-amber-200 flex items-center gap-2.5">
                            <Clock className="w-4 h-4 text-amber-300 shrink-0" />
                            <span>
                              Support is waiting for your reply. This session expires in{" "}
                              <strong className="font-mono text-white">
                                {formatCountdown(session.deadline_at, nowTick)}
                              </strong>{" "}
                              if you don't respond — replying resets the timer.
                            </span>
                          </div>
                        )}

                        {messagesLoading && messages.length === 0 ? (
                          <div className="text-center py-10 text-xs text-slate-500 flex items-center justify-center gap-2">
                            <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
                            <span>Loading case conversation...</span>
                          </div>
                        ) : (
                          collapseSystemNotices(messages).map(({ message: msg, repeatCount }) => {
                            if (msg.message_type === "SYSTEM") {
                              return (
                                <div key={msg.id} className="flex justify-center my-1.5">
                                  <div className="text-[11px] text-slate-400 flex items-center gap-2 text-center">
                                    <span>{cleanSystemNotice(msg.message)}</span>
                                    {repeatCount > 1 && (
                                      <span className="text-[10px] font-medium text-slate-500">
                                        ×{repeatCount}
                                      </span>
                                    )}
                                    <span
                                      className="text-slate-400 text-[10px] ml-1 shrink-0"
                                      title={formatAbsoluteTime(msg.created_at)}
                                    >
                                      {formatRelativeTime(msg.created_at, nowTick)}
                                    </span>
                                    {isStaff && (
                                      <button
                                        type="button"
                                        title="Delete notice"
                                        aria-label="Delete notice"
                                        onClick={() => {
                                          setDeleteMessageError(null);
                                          setDeleteTarget(msg);
                                        }}
                                        className="p-1 rounded-md text-slate-500 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            }

                            const isStaffMsg = msg.is_staff_reply || msg.sender_role !== "USER";
                            const isMe = String(msg.sender_id) === String(currentUser?.id);

                            return (
                              <div
                                key={msg.id}
                                className={`group flex items-start gap-2.5 sm:gap-3 ${isMe ? "justify-end" : "justify-start"}`}
                              >
                                {!isMe && (
                                  <img
                                    src={getAvatarUrl(msg.sender_id, msg.sender_avatar)}
                                    alt={msg.sender_name}
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src =
                                        "https://cdn.discordapp.com/embed/avatars/0.png";
                                    }}
                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-white/10 shrink-0 mt-1"
                                  />
                                )}

                                <div className={`max-w-[88%] sm:max-w-[78%] ${isMe ? "items-end" : "items-start"}`}>
                                  {/* Sender info */}
                                  <div
                                    className={`flex items-center gap-1.5 mb-1 text-[11px] ${
                                      isMe ? "justify-end" : "justify-start"
                                    }`}
                                  >
                                    <span className="font-bold text-white text-[11px]">{msg.sender_name}</span>
                                    {msg.sender_role === "OWNER" && (
                                      <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Owner</span>
                                    )}
                                    {msg.sender_role === "ADMIN" && (
                                      <span className="text-[10px] font-semibold uppercase tracking-wide text-indigo-300">
                                        <span>Admin</span>
                                      </span>
                                    )}
                                    {msg.sender_role === "STAFF" && (
                                      <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-300">
                                        <span>Staff</span>
                                      </span>
                                    )}
                                    <span
                                      className="text-slate-500 text-[10px]"
                                      title={formatAbsoluteTime(msg.created_at)}
                                    >
                                      {formatRelativeTime(msg.created_at, nowTick)}
                                    </span>
                                    {(isStaff || isMe) && (
                                      <button
                                        type="button"
                                        title="Delete message"
                                        aria-label="Delete message"
                                        onClick={() => {
                                          setDeleteMessageError(null);
                                          setDeleteTarget(msg);
                                        }}
                                        className="p-1 rounded-md text-slate-500 hover:text-red-300 hover:bg-red-500/10 opacity-60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>

                                  {/* Bubble */}
                                  <div
                                    className={`p-3 sm:p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                                      isMe
                                        ? "bg-gradient-to-br from-blue-500/85 to-indigo-600/85 backdrop-blur-md border border-blue-300/30 text-white rounded-tr-sm shadow-[0_8px_24px_rgba(37,99,235,0.28)]"
                                        : isStaffMsg
                                        ? "liquid-glass liquid-glass-surface text-slate-100 rounded-tl-sm"
                                        : "liquid-glass liquid-glass-subtle text-slate-200 rounded-tl-sm"
                                    }`}
                                  >
                                    {msg.message && (
                                      <DiscordMarkdown
                                        text={msg.message}
                                        mentionNames={Object.fromEntries(
                                          messages.map((m) => [String(m.sender_id), m.sender_name])
                                        )}
                                      />
                                    )}

                                    {/* Held/rejected attachment (explicit-content filter) */}
                                    {msg.attachment_status && msg.attachment_status !== "APPROVED" && (
                                      <HeldAttachment
                                        url={msg.attachment_url}
                                        name={msg.attachment_name}
                                        status={msg.attachment_status}
                                        isStaff={isStaff}
                                        onModerate={(action) => handleAttachmentModeration(msg.id, action)}
                                      />
                                    )}

                                    {/* Attachment rendering */}
                                    {msg.attachment_url && (!msg.attachment_status || msg.attachment_status === "APPROVED") && (
                                      <div className="mt-2.5 pt-2 border-t border-white/[0.1]">
                                        {/\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(msg.attachment_url) ? (
                                          <a
                                            href={msg.attachment_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="block group"
                                          >
                                            <img
                                              src={msg.attachment_url}
                                              alt={msg.attachment_name || "Attachment"}
                                              className="max-h-56 max-w-full rounded-xl object-contain bg-black/40 border border-white/15 group-hover:opacity-90 transition-opacity"
                                            />
                                            <div className="flex items-center gap-1 text-[10px] text-slate-300 mt-1 group-hover:underline">
                                              <ExternalLink className="w-3 h-3" />
                                              <span className="truncate">{msg.attachment_name || "View image"}</span>
                                            </div>
                                          </a>
                                        ) : (
                                          <a
                                            href={msg.attachment_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            download={msg.attachment_name || "download"}
                                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 text-cyan-300 text-xs font-mono transition-colors"
                                          >
                                            <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate max-w-[180px]">
                                              {msg.attachment_name || "Download File"}
                                            </span>
                                            {msg.attachment_size && (
                                              <span className="text-[10px] text-slate-400">
                                                ({Math.round(msg.attachment_size / 1024)} KB)
                                              </span>
                                            )}
                                          </a>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {isMe && (
                                  <img
                                    src={getAvatarUrl(currentUser?.id, currentUser?.avatar)}
                                    alt="You"
                                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg object-cover border border-white/10 shrink-0 mt-1"
                                  />
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Chat Input & Composer */}
                      {selectedReport.status === "CLOSED" || selectedReport.status === "EXPIRED" ? (
                        <div className="p-4 border-t border-white/[0.08] bg-white/[0.025] backdrop-blur-xl shrink-0">
                          <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-xs text-slate-300">
                            {selectedReport.status === "EXPIRED" ? (
                              <Clock className="w-4 h-4 text-orange-300 shrink-0" />
                            ) : (
                              <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span>
                              {selectedReport.status === "EXPIRED" ? (
                                <>
                                  This chat session <strong className="text-white">expired</strong> after 24 hours
                                  without a reply. If you still need help, please open a new report — staff can
                                  also reopen this case.
                                </>
                              ) : (
                                <>
                                  This chat has been <strong className="text-white">closed</strong> by support staff.
                                  If you still need help, please open a new report.
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      ) : (
                      <form
                        onSubmit={handleSendMessage}
                        className="p-3 sm:p-4 border-t border-white/[0.08] bg-white/[0.025] backdrop-blur-xl flex flex-col gap-2 shrink-0"
                      >
                        {chatError && (
                          <div className="px-3.5 py-2 rounded-2xl bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-start gap-2">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>{chatError}</span>
                          </div>
                        )}

                        {/* Selected file preview pill */}
                        {userAttachment && (
                          <div className="px-3.5 py-1.5 rounded-lg bg-blue-500/15 border border-blue-400/30 backdrop-blur-md flex items-center justify-between text-xs text-blue-200">
                            <div className="flex items-center gap-2 truncate">
                              <Paperclip className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                              <span className="truncate font-medium">{userAttachment.name}</span>
                              <span className="text-[10px] text-blue-300/70 shrink-0">
                                ({Math.round(userAttachment.size / 1024)} KB)
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setUserAttachment(null);
                                if (userFileInputRef.current) userFileInputRef.current.value = "";
                              }}
                              className="p-1 hover:bg-blue-500/20 rounded-md text-blue-300 transition-colors ml-2"
                              title="Remove attachment"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        <div className="flex items-center gap-2">
                          {/* Hidden File Input */}
                          <input
                            type="file"
                            ref={userFileInputRef}
                            onChange={(e) => {
                              if (e.target.files && e.target.files[0]) {
                                setUserAttachment(e.target.files[0]);
                              }
                            }}
                            className="hidden"
                            disabled={!selectedReport.attachments_allowed}
                          />

                          {/* Paperclip Button with Security Permission State */}
                          <button
                            type="button"
                            onClick={() => {
                              if (selectedReport.attachments_allowed) {
                                userFileInputRef.current?.click();
                              }
                            }}
                            disabled={!selectedReport.attachments_allowed || sendingMessage || uploadingUserAttachment}
                            className={`p-2.5 rounded-lg transition-all border shrink-0 flex items-center justify-center ${
                              selectedReport.attachments_allowed
                                ? "liquid-glass text-slate-100 cursor-pointer"
                                : "bg-white/[0.02] text-slate-600 border-white/5 cursor-not-allowed opacity-60"
                            }`}
                            title={
                              selectedReport.attachments_allowed
                                ? "Attach screenshot, logs, or file"
                                : "Attachment uploads locked by support staff. Ask in chat to enable."
                            }
                          >
                            {selectedReport.attachments_allowed ? (
                              <Paperclip className="w-4 h-4 text-blue-400" />
                            ) : (
                              <Lock className="w-4 h-4 text-slate-500" />
                            )}
                          </button>

                          <input
                            type="text"
                            value={newMessage}
                            onChange={(e) => setNewMessage(e.target.value)}
                            placeholder={
                              selectedReport.attachments_allowed
                                ? "Type your reply or attach files... (Press Enter)"
                                : "Type your reply... (Press Enter)"
                            }
                            disabled={sendingMessage || uploadingUserAttachment}
                            className="flex-1 px-4 py-2.5 rounded-lg liquid-glass-input text-white placeholder-slate-400 text-xs sm:text-sm"
                          />

                          <LiquidButton
                            type="submit"
                            tone="primary"
                            disabled={
                              sendingMessage ||
                              uploadingUserAttachment ||
                              (!newMessage.trim() && !userAttachment)
                            }
                            className="px-4 py-2.5 rounded-lg font-semibold text-xs sm:text-sm disabled:opacity-40 shrink-0"
                          >
                            <Send className="w-4 h-4" />
                            <span className="hidden sm:inline">
                              {uploadingUserAttachment ? "Uploading..." : sendingMessage ? "Sending..." : "Send"}
                            </span>
                          </LiquidButton>
                        </div>
                      </form>
                      )}
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-400">
                      <MessageSquare className="w-10 h-10 text-slate-600 mb-2" />
                      <p className="text-sm font-semibold text-white">Select a case on the left to open chat</p>
                      <p className="text-xs text-slate-500 mt-1">Chat history and recovery updates will appear here.</p>
                    </div>
                  )}
                </FullscreenChatShell>
              </div>
            )}
          </div>
        )}
      </main>

      {deleteTarget && (
        <DeleteMessageConfirmModal
          preview={cleanSystemNotice(deleteTarget.message || deleteTarget.attachment_name || "")}
          busy={deletingMessage}
          error={deleteMessageError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteMessage}
        />
      )}

      {isStaff && showCloseChatConfirm && selectedReport && (
        <CloseChatConfirmModal
          reportCode={selectedReport.report_code}
          busy={updatingReportStatus}
          error={closeChatError}
          onCancel={() => setShowCloseChatConfirm(false)}
          onConfirm={handleCloseChat}
        />
      )}

      {isStaff && showBanConfirm && selectedReport && (
        <BanUserConfirmModal
          username={selectedReport.username}
          banned={Boolean(selectedReport.user_banned)}
          busy={banBusy}
          error={banError}
          onCancel={() => setShowBanConfirm(false)}
          onConfirm={handleBanToggle}
        />
      )}

      <PublicFooter />
    </div>
    </MotionConfig>
  );
}
