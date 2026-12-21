"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Shield,
  Users,
  Settings,
  History,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Unlock,
  Paperclip,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
  RefreshCw,
  Search,
  ExternalLink,
  ChevronRight,
  Sliders,
  Server,
  Activity,
  Layers,
  ArrowLeft,
  LifeBuoy,
  MessageSquare,
  Clock,
  Send,
  Database,
  FileText,
  AlertCircle,
  Check,
  ChevronDown,
  X,
  User as UserIcon,
  Filter,
  Copy,
} from "lucide-react";
import { MotionConfig } from "framer-motion";
import { PublicNavbar } from "@/components/PublicNavbar";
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

interface AdminRole {
  id: number;
  user_id: string;
  username: string;
  role: string;
  granted_by: string;
  granted_by_name: string;
  notes: string | null;
  created_at: string;
}

interface AuditLog {
  id: number;
  actor_id: string;
  actor_name: string;
  action: string;
  target_id: string | null;
  target_name: string | null;
  details: any;
  created_at: string;
}

interface AdminReportItem {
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

interface AdminChatMessage {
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

export default function OwnerControlPanel() {
  const [activeTab, setActiveTab] = useState<"overview" | "reports" | "roles" | "audit" | "settings">("reports");
  const [isFullscreenChat, setIsFullscreenChat] = useState(false);
  const [showCaseDetails, setShowCaseDetails] = useState(false);

  // State
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState<boolean | null>(null);

  // Overview data
  const [overview, setOverview] = useState<any>(null);

  // Roles data
  const [roles, setRoles] = useState<AdminRole[]>([]);
  const [roleSearch, setRoleSearch] = useState("");
  const [newUserId, setNewUserId] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newRole, setNewRole] = useState("staff");
  const [newNotes, setNewNotes] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Audit Logs data
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Settings data
  const [appSettings, setAppSettings] = useState<Record<string, string>>({
    recruitment_enabled: "true",
    staff_apply_channel: "1538896833852481556",
    developer_apply_channel: "1538896901007736872",
    support_server_invite: "https://discord.gg/PmxfJwmQuB",
    telemetry_mode: "LIVE",
  });
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Reports & Recovery Desk state
  const [reports, setReports] = useState<AdminReportItem[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportStats, setReportStats] = useState({
    total: 0,
    open: 0,
    in_progress: 0,
    resolved: 0,
    closed: 0,
    expired: 0,
  });
  const [reportFilterStatus, setReportFilterStatus] = useState<string>("ALL");
  const [reportFilterCategory, setReportFilterCategory] = useState<string>("ALL");
  const [reportSearch, setReportSearch] = useState<string>("");
  const [selectedReport, setSelectedReport] = useState<AdminReportItem | null>(null);
  // Guards against stale chat responses landing after a case switch.
  const selectedReportIdRef = useRef<number | null>(null);
  useEffect(() => {
    selectedReportIdRef.current = selectedReport?.id ?? null;
  }, [selectedReport?.id]);
  const [reportMessages, setReportMessages] = useState<AdminChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [adminNotesDraft, setAdminNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [updatingReportStatus, setUpdatingReportStatus] = useState(false);
  const [showCloseChatConfirm, setShowCloseChatConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deletingMessage, setDeletingMessage] = useState(false);
  const [deleteMessageError, setDeleteMessageError] = useState<string | null>(null);
  const [closeChatError, setCloseChatError] = useState<string | null>(null);
  const [showBanConfirm, setShowBanConfirm] = useState(false);
  const [banBusy, setBanBusy] = useState(false);
  const [banError, setBanError] = useState<string | null>(null);
  const [copiedGuildId, setCopiedGuildId] = useState(false);
  const [session, setSession] = useState<{
    awaiting_user: boolean;
    deadline_at: string | null;
    expired_at: string | null;
  } | null>(null);
  const [chatError, setChatError] = useState("");
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [adminAttachment, setAdminAttachment] = useState<File | null>(null);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const adminFileInputRef = useRef<HTMLInputElement>(null);
  const adminChatContainerRef = useRef<HTMLDivElement>(null);

  // 1. Initial Load & Auth Check
  useEffect(() => {
    async function loadData() {
      try {
        const res = await fetch("/api/admin/overview");
        if (res.status === 403 || res.status === 401) {
          setAuthorized(false);
          setLoading(false);
          return;
        }

        const data = await res.json();
        setOverview(data);
        setAuthorized(true);

        // Fetch additional tabs data
        fetchRoles();
        fetchAuditLogs();
        fetchSettings();
        fetchReports(false);
      } catch (err) {
        setAuthorized(false);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  async function fetchRoles() {
    try {
      const res = await fetch("/api/admin/roles");
      if (res.ok) {
        const data = await res.json();
        setRoles(data.roles || []);
      }
    } catch {}
  }

  async function fetchAuditLogs() {
    try {
      const res = await fetch("/api/admin/audit-logs");
      if (res.ok) {
        const data = await res.json();
        setAuditLogs(data.logs || []);
      }
    } catch {}
  }

  async function fetchSettings() {
    try {
      const res = await fetch("/api/admin/settings");
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setAppSettings(data.settings);
        }
      }
    } catch {}
  }

  // Reports fetching
  async function fetchReports(showLoading = false) {
    if (showLoading) setReportsLoading(true);
    try {
      const params = new URLSearchParams();
      if (reportFilterStatus !== "ALL") params.set("status", reportFilterStatus);
      if (reportFilterCategory !== "ALL") params.set("category", reportFilterCategory);
      if (reportSearch.trim()) params.set("search", reportSearch.trim());
      params.set("limit", "100");

      const res = await fetch(`/api/reports?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
        if (data.stats) setReportStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to fetch reports:", err);
    } finally {
      if (showLoading) setReportsLoading(false);
    }
  }

  useEffect(() => {
    if (activeTab === "reports") {
      fetchReports(true);
    }
  }, [activeTab, reportFilterStatus, reportFilterCategory]);

  // Load chat messages for selected report
  async function fetchReportMessages(reportId: number, silent = false) {
    if (!silent) setMessagesLoading(true);
    try {
      const res = await fetch(`/api/reports/${reportId}/messages`);
      if (res.ok) {
        const data = await res.json();
        if (selectedReportIdRef.current !== reportId) return;
        setReportMessages(sortChatMessages(data.messages || []));
        if (data.session) setSession(data.session);
        if (data.report_status) {
          setSelectedReport((prev) =>
            prev && prev.id === reportId
              ? { ...prev, status: data.report_status }
              : prev
          );
        }
      }
    } catch (err) {
      console.error("Failed to fetch messages:", err);
    } finally {
      if (!silent) setMessagesLoading(false);
    }
  }

  function handleSelectReport(report: AdminReportItem) {
    if (selectedReport?.id !== report.id) {
      setReportMessages([]);
      setSession(null);
      setChatError("");
    }
    selectedReportIdRef.current = report.id;
    setSelectedReport(report);
    setAdminNotesDraft(report.admin_notes || "");
    fetchReportMessages(report.id, false);
    fetch(`/api/reports/${report.id}/moderation`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && selectedReportIdRef.current === report.id) {
          setSelectedReport((prev) => (prev && prev.id === report.id ? { ...prev, user_banned: Boolean(data.banned) } : prev));
        }
      })
      .catch(() => {});
  }

  // Polling for chat messages when a report is selected.
  // Depend on the id only so poll merges don't reset the interval.
  const selectedReportId = selectedReport?.id;
  useEffect(() => {
    if (!selectedReportId) return;
    const interval = setInterval(() => {
      fetchReportMessages(selectedReportId, true);
    }, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedReportId]);

  // Auto-scroll chat strictly within the admin chat container (NEVER scroll the page window)
  useEffect(() => {
    if (adminChatContainerRef.current && reportMessages.length > 0) {
      adminChatContainerRef.current.scrollTop = adminChatContainerRef.current.scrollHeight;
    }
  }, [reportMessages.length]);

  async function handleModeration(action: string, extra: Record<string, any> = {}) {
    if (!selectedReport) return;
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
      fetchReportMessages(selectedReport.id, true);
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
      fetchReportMessages(selectedReport.id, true);
    } catch (e: any) {
      setChatError(e?.message || "Attachment moderation failed");
    }
  }

  // Toggle attachment permission for this case
  async function handleToggleAttachments(reportId: number, allowed: boolean) {
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attachments_allowed: allowed }),
      });

      if (res.ok) {
        if (selectedReport && selectedReport.id === reportId) {
          setSelectedReport((prev) => (prev ? { ...prev, attachments_allowed: allowed } : null));
          await fetchReportMessages(reportId, true);
        }
        fetchReports(false);
      } else {
        const err = await res.json();
        alert(err.error || "Failed to update attachment permission");
      }
    } catch {
      alert("Error updating attachment permission");
    }
  }

  // Send admin reply in chat with optional attachment
  async function handleSendAdminReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReport || sendingChat) return;
    if (!chatInput.trim() && !adminAttachment) return;

    setSendingChat(true);
    setChatError("");
    try {
      let attachmentUrl: string | null = null;
      let attachmentName: string | null = null;
      let attachmentType: string | null = null;
      let attachmentSize: number | null = null;

      if (adminAttachment) {
        setUploadingAttachment(true);
        const fd = new FormData();
        fd.append("file", adminAttachment);

        const upRes = await fetch(`/api/reports/${selectedReport.id}/upload`, {
          method: "POST",
          body: fd,
        });

        if (!upRes.ok) {
          const errData = await upRes.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to upload file");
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
          message: chatInput.trim(),
          attachment_token: attachmentUrl,
          attachment_name: attachmentName,
          attachment_type: attachmentType,
          attachment_size: attachmentSize,
        }),
      });

      if (res.ok) {
        setChatInput("");
        setAdminAttachment(null);
        if (adminFileInputRef.current) adminFileInputRef.current.value = "";
        await fetchReportMessages(selectedReport.id, true);
        fetchReports(false);
      } else {
        const err = await res.json().catch(() => ({}));
        setChatError(err.error || "Failed to send message");
        if (err.code === "session_expired" || err.code === "chat_closed") {
          fetchReportMessages(selectedReport.id, true);
        }
      }
    } catch (err: any) {
      setChatError(err?.message || "Network error sending message");
    } finally {
      setSendingChat(false);
      setUploadingAttachment(false);
    }
  }

  // Update report status / priority
  async function handleUpdateStatus(reportId: number, newStatus: string, newPriority?: string) {
    setUpdatingReportStatus(true);
    try {
      const body: any = { status: newStatus };
      if (newPriority) body.priority = newPriority;

      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.session) setSession(data.session);
        if (selectedReport && selectedReport.id === reportId) {
          setSelectedReport((prev) =>
            prev
              ? {
                  ...prev,
                  ...(data.report || {}),
                  status: (data.report?.status || newStatus) as any,
                  ...(newPriority ? { priority: newPriority as any } : {}),
                }
              : null
          );
          fetchReportMessages(reportId, true);
        }
        fetchReports(false);
        return true;
      } else {
        const err = await res.json().catch(() => ({}));
        const message = err.error || "Failed to update status";
        if (newStatus === "CLOSED") {
          setCloseChatError(message);
        } else {
          alert(message);
        }
        return false;
      }
    } catch {
      if (newStatus === "CLOSED") {
        setCloseChatError("Network error while closing the chat. Nothing was changed — please try again.");
      } else {
        alert("Error updating report status");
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
      setReportMessages((prev: any[]) => prev.filter((m) => m.id !== deleteTarget.id));
      setDeleteTarget(null);
      if (data.warning) setChatError(data.warning);
    } catch {
      setDeleteMessageError("Network error while deleting. The message was not removed — please try again.");
    } finally {
      setDeletingMessage(false);
    }
  }

  // Save internal notes
  async function handleSaveAdminNotes(reportId: number) {
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admin_notes: adminNotesDraft }),
      });

      if (res.ok) {
        if (selectedReport && selectedReport.id === reportId) {
          setSelectedReport((prev) => (prev ? { ...prev, admin_notes: adminNotesDraft } : null));
        }
        fetchReports(false);
        alert("Internal recovery notes saved.");
      } else {
        const err = await res.json();
        alert(err.error || "Failed to save notes");
      }
    } catch {
      alert("Error saving notes");
    } finally {
      setSavingNotes(false);
    }
  }

  // Handle Role Assignment
  async function handleAssignRole(e: React.FormEvent) {
    e.preventDefault();
    setRoleFeedback(null);
    setAssigning(true);

    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: newUserId,
          username: newUsername,
          role: newRole,
          notes: newNotes,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setRoleFeedback({ type: "success", message: data.message || "Role assigned successfully." });
        setNewUserId("");
        setNewUsername("");
        setNewNotes("");
        fetchRoles();
        fetchAuditLogs();
      } else {
        setRoleFeedback({ type: "error", message: data.error || "Failed to assign role." });
      }
    } catch (err: any) {
      setRoleFeedback({ type: "error", message: err.message || "Network error" });
    } finally {
      setAssigning(false);
    }
  }

  // Handle Role Revocation
  async function handleRevokeRole(userId: string, username: string) {
    if (!confirm(`Are you sure you want to revoke all administrative permissions for ${username} (${userId})?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/roles?userId=${userId}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (res.ok) {
        fetchRoles();
        fetchAuditLogs();
      } else {
        alert(data.error || "Failed to revoke role");
      }
    } catch (err) {
      alert("Failed to send revocation request");
    }
  }

  // Handle Settings Save
  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSettingsFeedback(null);
    setSavingSettings(true);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings: appSettings }),
      });

      const data = await res.json();
      if (res.ok) {
        setSettingsFeedback({ type: "success", message: "Ecosystem settings saved successfully." });
        fetchAuditLogs();
      } else {
        setSettingsFeedback({ type: "error", message: data.error || "Failed to save settings." });
      }
    } catch (err: any) {
      setSettingsFeedback({ type: "error", message: err.message || "Network error" });
    } finally {
      setSavingSettings(false);
    }
  }

  if (loading) {
    return (
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans relative">
        <PublicNavbar />
        <main className="flex-1 flex items-center justify-center p-6">
          <LiquidGlass variant="modal" accent="amber" className="max-w-md w-full rounded-2xl p-8 text-center space-y-4">
            <div className="relative w-14 h-14 mx-auto flex items-center justify-center">
              <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-purple-600/30 to-blue-600/30 animate-pulse" />
              <RefreshCw className="w-7 h-7 text-purple-400 animate-spin relative z-10" />
            </div>
            <div className="space-y-1 min-w-0 max-w-full">
              <h3 className="text-base font-bold text-white tracking-wide">Syncing Credentials</h3>
              <p className="text-xs text-slate-400">Verifying session permissions...</p>
            </div>
          </LiquidGlass>
        </main>
        <footer className="py-6 border-t border-white/[0.06] text-center text-xs text-slate-500">
          © 2026 SyncInk Console. All rights reserved.
        </footer>
      </div>
      </MotionConfig>
    );
  }

  if (authorized === false) {
    return (
      <MotionConfig reducedMotion="user">
      <div className="min-h-screen text-slate-100 flex flex-col font-sans relative">
        <PublicNavbar />
        <main className="flex-1 flex items-center justify-center px-4 py-20">
          <LiquidGlass variant="modal" accent="neutral" className="max-w-md w-full text-center rounded-2xl p-8 space-y-5">
            <div className="w-14 h-14 rounded-2xl liquid-glass liquid-glass-pill flex items-center justify-center mx-auto text-slate-300">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-bold text-white tracking-tight">404 — Page Not Found</h1>
              <p className="text-xs text-slate-400 leading-relaxed max-w-xs mx-auto">
                The requested URL or console could not be found on this server.
              </p>
            </div>
            <div className="pt-2">
              <LiquidButton
                href="/dashboard"
                tone="glass"
                className="px-5 py-2.5 rounded-lg text-xs font-semibold"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Multi-Bot Console</span>
              </LiquidButton>
            </div>
          </LiquidGlass>
        </main>
        <footer className="py-6 border-t border-white/[0.06] text-center text-xs text-slate-500">
          © 2026 SyncInk Console. All rights reserved.
        </footer>
      </div>
      </MotionConfig>
    );
  }

  const ecosystemServices: any[] = [...(overview?.services || [])];
  if (!ecosystemServices.some((srv: any) => /radio|audia/i.test(srv?.name || ""))) {
    ecosystemServices.push({
      name: "SyncInk Radio · Audia AI",
      status: "EXTERNAL",
      version: "—",
      type: "24/7 Radio & Audia AI (separate service)",
    });
  }

  const filteredRoles = roles.filter(
    (r) =>
      !roleSearch ||
      r.username.toLowerCase().includes(roleSearch.toLowerCase()) ||
      r.user_id.includes(roleSearch) ||
      r.role.toLowerCase().includes(roleSearch.toLowerCase())
  );

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen text-slate-100 flex flex-col font-sans selection:bg-amber-500/30 selection:text-white relative pb-12">
      <PublicNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Header Banner */}
        <div className="flex flex-col gap-5 border-b border-white/[0.08] pb-6 mb-8">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-300/90 mb-2">
              Owner administration
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Owner Control Panel
            </h1>
            <p className="text-xs sm:text-sm text-slate-300/85 mt-1">
              Protected governance hub for ecosystem access, data loss recovery desk, role assignments, audit logs, and website settings.
            </p>
          </div>

          {/* Liquid Metaball Navigation Tabs */}
          <LiquidCluster
            activeId={activeTab}
            onSelect={(id) => setActiveTab(id as any)}
            className="p-1 rounded-xl liquid-glass w-fit max-w-full self-start"
            pillTint="rgba(245, 158, 11, 0.42)"
            scrollable
            items={[
              { id: "reports", label: "Recovery Desk", icon: LifeBuoy, badge: reportStats.open },
              { id: "roles", label: "Access & Roles", icon: Users },
              { id: "audit", label: "Audit Logs", icon: History },
              { id: "settings", label: "Settings", icon: Settings },
              { id: "overview", label: "System Status", icon: Layers },
            ].map((tab) => {
              const Icon = tab.icon;
              return {
                id: tab.id,
                label: (
                  <span className="inline-flex items-center gap-2 whitespace-nowrap">
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    {typeof tab.badge === "number" && tab.badge > 0 && (
                      <span className="text-[10px] font-semibold text-amber-200 tabular-nums">
                        {tab.badge}
                      </span>
                    )}
                  </span>
                ),
              };
            })}
          />
        </div>

        {/* ========================================================= */}
        {/* TAB 1: OVERVIEW */}
        {/* ========================================================= */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Metric Strips */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="liquid-glass liquid-glass-surface rounded-xl p-5">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Total Applications
                </span>
                <div className="text-3xl font-black text-white mt-1">
                  {overview?.appStats?.total || 0}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Staff & Developer Submissions
                </div>
              </div>

              <div className="liquid-glass liquid-glass-surface rounded-xl p-5">
                <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">
                  Open Recovery Cases
                </span>
                <div className="text-3xl font-black text-amber-300 mt-1">
                  {reportStats.open}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Data Loss & Incident Reports
                </div>
              </div>

              <div className="liquid-glass liquid-glass-surface rounded-xl p-5">
                <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
                  Authorized Staff
                </span>
                <div className="text-3xl font-black text-blue-300 mt-1">
                  {overview?.adminCount || 1}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Role-Managed Identities
                </div>
              </div>

              <div className="liquid-glass liquid-glass-surface rounded-xl p-5">
                <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                  Resolved Incidents
                </span>
                <div className="text-3xl font-black text-emerald-300 mt-1">
                  {reportStats.resolved}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Successfully Restored Cases
                </div>
              </div>
            </div>

            {/* Ecosystem Status */}
            <div className="w-full liquid-glass liquid-glass-surface rounded-2xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.06] mb-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  <span>Active Bot Ecosystem Health</span>
                </h3>
                <span className="text-[11px] font-medium text-emerald-300">
                  Live + external services
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                  {ecosystemServices.map((srv: any) => (
                    <div
                      key={srv.name}
                      className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.05] flex items-center justify-between"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{srv.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{srv.type}</div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                            srv.status === "ONLINE" ? "text-emerald-400" : "text-slate-400"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              srv.status === "ONLINE" ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                            }`}
                          />
                          {srv.status}
                        </span>
                        <div className="text-[10px] text-slate-500 font-mono">{srv.version}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            {/* Recent Audit Log Preview */}
            <div className="liquid-glass liquid-glass-surface rounded-2xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/[0.06] mb-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-400" />
                  <span>Recent Administrative Activity</span>
                </h3>
                <button
                  onClick={() => setActiveTab("audit")}
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300"
                >
                  View All Logs →
                </button>
              </div>

              {(overview?.recentAudits || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No recent actions logged.</p>
              ) : (
                <div className="space-y-2">
                  {overview.recentAudits.slice(0, 5).map((log: any) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-300 border border-amber-500/20">
                          {log.action}
                        </span>
                        <span className="text-slate-300 font-medium">
                          by <strong className="text-white">{log.actor_name}</strong>
                        </span>
                        {log.target_name && (
                          <span className="text-slate-400">
                            → {log.target_name} ({log.target_id})
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: DATA LOSS RECOVERY DESK & CHAT SYSTEM */}
        {/* ========================================================= */}
        {activeTab === "reports" && (
          <div className="space-y-6">
            {/* If a report is selected: Focused Recovery Workspace */}
            {selectedReport ? (
              <div className="space-y-6">
                {/* Clean Report Header & Action Bar */}
                <div className="liquid-glass liquid-glass-surface rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        onClick={() => setSelectedReport(null)}
                        className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white text-xs font-semibold border border-white/10 flex items-center gap-1.5 transition-colors shrink-0"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back</span>
                      </button>

                      <img
                        src={getAvatarUrl(selectedReport.user_id, selectedReport.avatar)}
                        alt={selectedReport.username}
                        className="w-9 h-9 rounded-xl object-cover border border-white/10 shrink-0"
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-slate-400">
                            #{selectedReport.report_code}
                          </span>
                          <h2 className="text-sm sm:text-base font-bold text-white truncate">
                            {decodeHtmlEntitiesOnce(selectedReport.title)}
                          </h2>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          Submitter: <strong className="text-slate-200">{selectedReport.username}</strong> • {selectedReport.guild_name || "Discord server"} • Opened{" "}
                          <span title={formatAbsoluteTime(selectedReport.created_at)}>
                            {formatRelativeTime(selectedReport.created_at, nowTick)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Status & Priority */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-semibold uppercase tracking-wide ${
                          selectedReport.status === "EXPIRED"
                            ? "text-orange-300"
                            : selectedReport.status === "CLOSED"
                            ? "text-slate-400"
                            : selectedReport.status === "RESOLVED"
                            ? "text-emerald-300"
                            : selectedReport.status === "IN_PROGRESS"
                            ? "text-violet-200"
                            : "text-amber-300"
                        }`}
                      >
                        {selectedReport.status.replace("_", " ")}
                      </span>
                      <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                        {selectedReport.priority}
                      </span>
                    </div>
                  </div>

                  {/* Clean Action Bar: State Controls, Attachment Toggle, Discord Thread, Details, Fullscreen */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/[0.06]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        disabled={updatingReportStatus || selectedReport.status === "IN_PROGRESS"}
                        onClick={() => handleUpdateStatus(selectedReport.id, "IN_PROGRESS")}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-white/10 transition-colors disabled:opacity-40"
                      >
                        In Progress
                      </button>
                      <button
                        disabled={updatingReportStatus || selectedReport.status === "RESOLVED"}
                        onClick={() => handleUpdateStatus(selectedReport.id, "RESOLVED")}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 transition-colors disabled:opacity-40"
                      >
                        Resolved
                      </button>
                      {selectedReport.status === "CLOSED" || selectedReport.status === "EXPIRED" ? (
                        <button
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

                      {/* Attachment Toggle */}
                      <button
                        type="button"
                        onClick={() => handleToggleAttachments(selectedReport.id, !selectedReport.attachments_allowed)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border flex items-center gap-1.5 ${
                          selectedReport.attachments_allowed
                            ? "bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-300 border-emerald-500/25"
                            : "bg-white/[0.03] hover:bg-white/[0.06] text-slate-400 hover:text-slate-200 border-white/10"
                        }`}
                        title={selectedReport.attachments_allowed ? "Click to lock attachment uploads" : "Click to allow attachment uploads"}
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

                      {/* Discord Thread Link */}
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
                    </div>

                    <div className="flex items-center gap-2">
                      {/* Toggle Case Details */}
                      <button
                        type="button"
                        onClick={() => setShowCaseDetails(!showCaseDetails)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 text-xs font-medium border border-white/10 transition-colors flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-slate-400" />
                        <span>{showCaseDetails ? "Hide Details" : "Case Details"}</span>
                      </button>

                      {/* Fullscreen Toggle */}
                      <button
                        type="button"
                        onClick={() => setIsFullscreenChat(!isFullscreenChat)}
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white text-xs font-medium border border-white/10 transition-colors flex items-center gap-1.5"
                        title="Fullscreen Chat"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Fullscreen</span>
                      </button>
                    </div>
                  </div>

                  {/* Collapsible Details Drawer */}
                  {showCaseDetails && (
                    <div className="pt-3 border-t border-white/[0.06] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="space-y-2 bg-black/25 p-3.5 rounded-xl border border-white/5">
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Case Parameters</div>
                        <div className="flex justify-between"><span className="text-slate-400">Server:</span><span className="text-white font-medium">{selectedReport.guild_name || "Discord server"}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Server ID:</span><code className="font-mono text-slate-300">{selectedReport.guild_id}</code></div>
                        <div className="flex justify-between"><span className="text-slate-400">Target Bot:</span><span className="text-white font-medium">{selectedReport.bot_target}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Category:</span><span className="text-white font-medium">{selectedReport.category.replace(/_/g, " ")}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Incident Date:</span><span className="text-white font-medium">{selectedReport.incident_date || "N/A"}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Affected Channels:</span><span className="text-white font-medium truncate max-w-[200px]">{selectedReport.affected_channels || "None noted"}</span></div>
                        {selectedReport.evidence_links && (
                          <div>
                            <span className="text-slate-400 block mb-0.5">Evidence Links:</span>
                            <span className="text-cyan-300 font-mono text-[11px] break-all">{decodeHtmlEntitiesOnce(selectedReport.evidence_links)}</span>
                          </div>
                        )}
                        <div>
                          <span className="text-slate-400 block mb-0.5">Incident Statement:</span>
                          <DiscordMarkdown text={selectedReport.description} className="text-slate-300 leading-relaxed" />
                        </div>
                      </div>

                      <div className="space-y-2 bg-black/25 p-3.5 rounded-xl border border-white/5 flex flex-col">
                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Internal Staff Notes</div>
                        <textarea
                          rows={4}
                          value={adminNotesDraft}
                          onChange={(e) => setAdminNotesDraft(e.target.value)}
                          placeholder="Internal recovery notes (visible to staff/owner only)..."
                          className="w-full liquid-glass-input rounded-2xl p-2.5 text-xs text-white placeholder-slate-400 resize-none flex-1"
                        />
                        <button
                          onClick={() => handleSaveAdminNotes(selectedReport.id)}
                          disabled={savingNotes}
                          className="self-end px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-200 text-xs font-semibold border border-white/10 transition-colors disabled:opacity-50"
                        >
                          {savingNotes ? "Saving..." : "Save Notes"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Support Desk Chat. Fullscreen is portalled to
                    document.body by FullscreenChatShell — the page
                    transition wrapper's transform otherwise traps
                    position:fixed and clips the chat off-screen. */}
                <FullscreenChatShell
                  active={isFullscreenChat}
                  onExit={() => setIsFullscreenChat(false)}
                  fullscreenClassName="bg-[#050711]/95 backdrop-blur-2xl p-4 sm:p-6"
                  className="liquid-glass liquid-glass-panel lg-chromatic rounded-2xl flex flex-col h-[680px] overflow-hidden"
                >
                  {/* Chat Desk Header */}
                  <div className="p-3.5 sm:p-4 border-b border-white/[0.08] bg-white/[0.03] backdrop-blur-xl flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={getAvatarUrl(selectedReport.user_id, selectedReport.avatar)}
                        alt={selectedReport.username}
                        className="w-8 h-8 rounded-xl object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                          Support Desk Channel
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate">
                          Direct communication with {selectedReport.username}
                          {selectedReport.status === "CLOSED" && (
                            <span className="ml-2 text-slate-400 font-semibold uppercase text-[10px] tracking-wide">
                              Closed
                            </span>
                          )}
                          {selectedReport.status === "EXPIRED" && (
                            <span className="ml-2 text-orange-300 font-semibold uppercase text-[10px] tracking-wide">
                              Expired
                            </span>
                          )}
                          {session?.awaiting_user && session.deadline_at &&
                            selectedReport.status !== "CLOSED" && selectedReport.status !== "EXPIRED" && (
                            <span className="ml-2 inline-flex items-center gap-1 text-amber-300 font-semibold">
                              <Clock className="w-3 h-3" />
                              User reply due in{" "}
                              <span className="font-mono">{formatCountdown(session.deadline_at, nowTick)}</span>
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => fetchReportMessages(selectedReport.id, false)}
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
                        title="Refresh Messages"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${messagesLoading ? "animate-spin" : ""}`} />
                      </button>

                      {isFullscreenChat ? (
                        <button
                          onClick={() => setIsFullscreenChat(false)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 hover:text-white text-xs font-semibold border border-white/10 transition-colors flex items-center gap-1.5"
                          title="Exit Fullscreen"
                        >
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span>Exit Fullscreen</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => setIsFullscreenChat(true)}
                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors"
                          title="Fullscreen"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Messages Body */}
                  <div ref={adminChatContainerRef} className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3.5">
                    {messagesLoading && reportMessages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-slate-500 text-xs gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-slate-400" />
                        <span>Loading conversation history...</span>
                      </div>
                    ) : reportMessages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-slate-500 text-xs space-y-2">
                        <MessageSquare className="w-8 h-8 text-slate-600" />
                        <p>No messages yet in this incident thread.</p>
                      </div>
                    ) : (
                      collapseSystemNotices(reportMessages).map(({ message: msg, repeatCount }) => {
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
                                  className="text-slate-500 text-[10px] ml-1 shrink-0"
                                  title={formatAbsoluteTime(msg.created_at)}
                                >
                                  {formatRelativeTime(msg.created_at, nowTick)}
                                </span>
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
                              </div>
                            </div>
                          );
                        }

                        const isStaff = msg.is_staff_reply || msg.sender_role === "OWNER" || msg.sender_role === "ADMIN" || msg.sender_role === "STAFF";

                        return (
                          <div
                            key={msg.id}
                            className={`group flex items-start gap-2.5 sm:gap-3 ${isStaff ? "justify-end" : "justify-start"}`}
                          >
                            {!isStaff && (
                              <img
                                src={getAvatarUrl(msg.sender_id, msg.sender_avatar)}
                                alt={msg.sender_name}
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    "https://cdn.discordapp.com/embed/avatars/0.png";
                                }}
                                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl object-cover border border-white/10 shrink-0 mt-0.5"
                              />
                            )}

                            <div className={`max-w-[85%] sm:max-w-[78%] ${isStaff ? "items-end" : "items-start"} flex flex-col`}>
                              <div className={`flex items-center gap-1.5 mb-1 text-[11px] ${isStaff ? "justify-end" : "justify-start"}`}>
                                <span className="font-bold text-white text-[11px]">{msg.sender_name}</span>

                                {msg.sender_role === "OWNER" ? (
                                  <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Owner</span>
                                ) : msg.sender_role === "ADMIN" ? (
                                  <span className="text-[10px] font-semibold uppercase tracking-wide text-blue-300">Admin</span>
                                ) : msg.sender_role === "STAFF" ? (
                                  <span className="text-[10px] font-semibold uppercase tracking-wide text-purple-300">Staff</span>
                                ) : (
                                  <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                                    User
                                  </span>
                                )}

                                <span
                                  className="text-[10px] text-slate-500 ml-1"
                                  title={formatAbsoluteTime(msg.created_at)}
                                >
                                  {formatRelativeTime(msg.created_at, nowTick)}
                                </span>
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
                              </div>

                              <div
                                className={`p-3 sm:p-3.5 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                                  isStaff
                                    ? "bg-[#161a2c] border border-white/10 text-slate-100 rounded-tr-none shadow-sm"
                                    : "bg-white/[0.04] border border-white/[0.08] text-slate-200 rounded-tl-none"
                                }`}
                              >
                                {msg.message && (
                                  <DiscordMarkdown
                                    text={msg.message}
                                    mentionNames={Object.fromEntries(
                                      reportMessages.map((m) => [String(m.sender_id), m.sender_name])
                                    )}
                                  />
                                )}

                                {msg.attachment_status && msg.attachment_status !== "APPROVED" && (
                                  <HeldAttachment
                                    url={msg.attachment_url}
                                    name={msg.attachment_name}
                                    status={msg.attachment_status}
                                    isStaff={true}
                                    onModerate={(action) => handleAttachmentModeration(msg.id, action)}
                                  />
                                )}

                                {msg.attachment_url && (!msg.attachment_status || msg.attachment_status === "APPROVED") && (
                                  <div className="mt-2.5 pt-2 border-t border-white/[0.08]">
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
                                        <div className="flex items-center gap-1 text-[10px] text-slate-400 mt-1 group-hover:text-blue-300">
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
                                        <span className="truncate max-w-[200px]">{msg.attachment_name || "Download File"}</span>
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

                            {isStaff && (
                              <img
                                src={getAvatarUrl(msg.sender_id, msg.sender_avatar)}
                                alt={msg.sender_name}
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src =
                                    "https://cdn.discordapp.com/embed/avatars/0.png";
                                }}
                                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl object-cover border border-white/10 shrink-0 mt-0.5"
                              />
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Clean Perfectly Aligned Chat Composer */}
                  {selectedReport.status === "CLOSED" || selectedReport.status === "EXPIRED" ? (
                    <div className="p-4 bg-white/[0.025] backdrop-blur-xl border-t border-white/[0.08] shrink-0">
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3">
                        <div className="flex items-center gap-2.5 text-xs text-slate-300">
                          {selectedReport.status === "EXPIRED" ? (
                            <Clock className="w-4 h-4 text-orange-300 shrink-0" />
                          ) : (
                            <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span>
                            {selectedReport.status === "EXPIRED" ? (
                              <>
                                This session <strong className="text-white">expired</strong> after 24 hours without
                                a user reply. The Discord thread has been archived and locked. Reopening starts a
                                fresh 24-hour response window.
                              </>
                            ) : (
                              <>
                                This chat is <strong className="text-white">closed</strong>. The Discord thread has been
                                archived and locked, and no new messages can be sent.
                              </>
                            )}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={updatingReportStatus}
                          onClick={() => handleUpdateStatus(selectedReport.id, "IN_PROGRESS")}
                          className="px-3.5 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 text-violet-200 border border-violet-400/30 text-xs font-semibold transition-colors disabled:opacity-40 shrink-0"
                        >
                          {updatingReportStatus ? "Reopening..." : "Reopen Chat"}
                        </button>
                      </div>
                    </div>
                  ) : (
                  <form
                    onSubmit={handleSendAdminReply}
                    className="p-3 sm:p-4 bg-white/[0.025] backdrop-blur-xl border-t border-white/[0.08] flex flex-col gap-2 shrink-0"
                  >
                    {chatError && (
                      <div className="px-3.5 py-2 rounded-2xl bg-red-500/10 border border-red-500/25 text-xs text-red-200 flex items-start gap-2">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{chatError}</span>
                      </div>
                    )}

                    {/* Attachment preview chip if selected */}
                    {adminAttachment && (
                      <div className="px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between text-xs text-slate-200">
                        <div className="flex items-center gap-2 truncate">
                          <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate font-medium">{adminAttachment.name}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            ({Math.round(adminAttachment.size / 1024)} KB)
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminAttachment(null);
                            if (adminFileInputRef.current) adminFileInputRef.current.value = "";
                          }}
                          className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-white transition-colors ml-2"
                          title="Remove attachment"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg liquid-glass-input">
                      {/* Hidden file input */}
                      <input
                        type="file"
                        ref={adminFileInputRef}
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setAdminAttachment(e.target.files[0]);
                          }
                        }}
                        className="hidden"
                      />

                      {/* Paperclip Button */}
                      <button
                        type="button"
                        onClick={() => adminFileInputRef.current?.click()}
                        disabled={sendingChat || uploadingAttachment}
                        className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0 flex items-center justify-center"
                        title="Attach file or screenshot"
                      >
                        <Paperclip className="w-4 h-4" />
                      </button>

                      {/* Input Box */}
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Type official reply or transcript recovery link... (Press Enter)"
                        disabled={sendingChat || uploadingAttachment}
                        className="flex-1 bg-transparent border-0 px-2 py-1.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-0"
                      />

                      {/* Clean Aligned Non-Punchy Reply Button */}
                      <button
                        type="submit"
                        disabled={sendingChat || uploadingAttachment || (!chatInput.trim() && !adminAttachment)}
                        className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 hover:text-white border border-white/10 disabled:opacity-30 text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 active:scale-95"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{uploadingAttachment ? "Uploading..." : sendingChat ? "Sending..." : "Reply"}</span>
                      </button>
                    </div>
                  </form>
                  )}
                </FullscreenChatShell>

                {/* Close Chat confirmation modal (shared, portalled) */}
                {deleteTarget && (
                  <DeleteMessageConfirmModal
                    preview={cleanSystemNotice(deleteTarget.message || deleteTarget.attachment_name || "")}
                    busy={deletingMessage}
                    error={deleteMessageError}
                    onCancel={() => setDeleteTarget(null)}
                    onConfirm={handleDeleteMessage}
                  />
                )}

                {showBanConfirm && (
                  <BanUserConfirmModal
                    username={selectedReport.username}
                    banned={Boolean(selectedReport.user_banned)}
                    busy={banBusy}
                    error={banError}
                    onCancel={() => setShowBanConfirm(false)}
                    onConfirm={handleBanToggle}
                  />
                )}

                {showCloseChatConfirm && (
                  <CloseChatConfirmModal
                    reportCode={selectedReport.report_code}
                    busy={updatingReportStatus}
                    error={closeChatError}
                    onCancel={() => setShowCloseChatConfirm(false)}
                    onConfirm={handleCloseChat}
                  />
                )}
              </div>
            ) : (
              /* All Reports List View */
              <div className="space-y-6">
                {/* Metrics Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="liquid-glass liquid-glass-surface rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Total Reports
                    </span>
                    <div className="text-2xl font-black text-white mt-1">{reportStats.total}</div>
                  </div>

                  <div className="liquid-glass liquid-glass-surface border-amber-400/35 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                      Open Cases
                    </span>
                    <div className="text-2xl font-black text-amber-300 mt-1">{reportStats.open}</div>
                  </div>

                  <div className="liquid-glass liquid-glass-surface border-blue-400/35 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-blue-400 uppercase tracking-wider">
                      In Progress
                    </span>
                    <div className="text-2xl font-black text-blue-300 mt-1">{reportStats.in_progress}</div>
                  </div>

                  <div className="liquid-glass liquid-glass-surface border-emerald-400/35 rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
                      Resolved
                    </span>
                    <div className="text-2xl font-black text-emerald-300 mt-1">{reportStats.resolved}</div>
                  </div>

                  <div className="liquid-glass liquid-glass-surface rounded-2xl p-4">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Closed
                    </span>
                    <div className="text-2xl font-black text-slate-400 mt-1">{reportStats.closed}</div>
                  </div>
                </div>

                {/* Filters & Search Toolbar */}
                <div className="liquid-glass liquid-glass-surface rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Status Filter */}
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-400">Status:</span>
                      <select
                        value={reportFilterStatus}
                        onChange={(e) => setReportFilterStatus(e.target.value)}
                        className="liquid-glass-input rounded-lg px-3 py-1.5 text-xs text-white"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="OPEN">Open Only</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="RESOLVED">Resolved</option>
                        <option value="CLOSED">Closed</option>
                        <option value="EXPIRED">Expired</option>
                      </select>
                    </div>

                    {/* Category Filter */}
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-400">Category:</span>
                      <select
                        value={reportFilterCategory}
                        onChange={(e) => setReportFilterCategory(e.target.value)}
                        className="liquid-glass-input rounded-lg px-3 py-1.5 text-xs text-white"
                      >
                        <option value="ALL">All Categories</option>
                        <option value="DATA_LOSS">Data Loss</option>
                        <option value="TRANSCRIPT_RECOVERY">Transcript Recovery</option>
                        <option value="BOT_OUTAGE">Bot Outage</option>
                        <option value="OTHER">Other Inquiries</option>
                      </select>
                    </div>
                  </div>

                  {/* Search and Refresh */}
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 sm:w-64">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search code, user, guild ID..."
                        value={reportSearch}
                        onChange={(e) => setReportSearch(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") fetchReports(true);
                        }}
                        className="w-full liquid-glass-input rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400"
                      />
                    </div>

                    <button
                      onClick={() => fetchReports(true)}
                      className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 hover:text-white border border-white/10 transition-colors"
                      title="Refresh"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${reportsLoading ? "animate-spin" : ""}`} />
                    </button>
                  </div>
                </div>

                {/* Reports Table */}
                <div className="liquid-glass liquid-glass-panel rounded-2xl overflow-hidden">
                  {reportsLoading && reports.length === 0 ? (
                    <div className="py-16 text-center text-slate-500 text-xs flex items-center justify-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                      <span>Loading recovery cases...</span>
                    </div>
                  ) : reports.length === 0 ? (
                    <div className="py-16 text-center space-y-3">
                      <LifeBuoy className="w-10 h-10 text-slate-600 mx-auto" />
                      <p className="text-sm font-bold text-white">No incident reports found</p>
                      <p className="text-xs text-slate-400">
                        {reportSearch || reportFilterStatus !== "ALL"
                          ? "Try clearing filters to see other reports."
                          : "No recovery or data loss tickets have been logged yet."}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-w-full">
                      <table className="w-full min-w-[980px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-white/[0.08] text-slate-400 bg-white/[0.01]">
                            <th className="py-3 px-4">Code / Subject</th>
                            <th className="py-3 px-3">Target Bot</th>
                            <th className="py-3 px-3">User &amp; Guild</th>
                            <th className="py-3 px-3">Priority</th>
                            <th className="py-3 px-3">Status</th>
                            <th className="py-3 px-3">Activity</th>
                            <th className="py-3 px-4 w-[152px] min-w-[152px] whitespace-nowrap text-right sticky right-0 z-10 bg-[#0a0c16] shadow-[-12px_0_16px_-12px_rgba(0,0,0,0.8)]">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.04]">
                          {reports.map((report) => (
                            <tr
                              key={report.id}
                              className="hover:bg-white/[0.02] transition-colors cursor-pointer"
                              onClick={() => handleSelectReport(report)}
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 text-[11px]">
                                    #{report.report_code}
                                  </span>
                                  <span className="font-bold text-white truncate max-w-[180px] xl:max-w-[220px]">
                                    {report.title}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-500 mt-1 line-clamp-1">
                                  {report.description}
                                </div>
                              </td>

                              <td className="py-3.5 px-3">
                                <span className="text-[11px] font-medium text-slate-300">
                                  {report.bot_target}
                                </span>
                                <div className="text-[10px] text-cyan-400 font-mono">
                                  {report.category}
                                </div>
                              </td>

                              <td className="py-3.5 px-3">
                                <div className="font-bold text-white">{report.username}</div>
                                <div className="text-[10px] text-slate-500 font-mono">
                                  G: {report.guild_id}
                                </div>
                              </td>

                              <td className="py-3.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                    report.priority === "CRITICAL"
                                      ? "bg-red-500/20 text-red-300 border-red-500/30"
                                      : report.priority === "HIGH"
                                      ? "bg-orange-500/20 text-orange-300 border-orange-500/30"
                                      : "bg-white/[0.05] text-slate-300 border-white/10"
                                  }`}
                                >
                                  {report.priority}
                                </span>
                              </td>

                              <td className="py-3.5 px-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                                    report.status === "OPEN"
                                      ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
                                      : report.status === "IN_PROGRESS"
                                      ? "bg-blue-500/20 text-blue-300 border-blue-500/30"
                                      : report.status === "RESOLVED"
                                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                                      : "bg-slate-500/20 text-slate-300 border-slate-500/30"
                                  }`}
                                >
                                  {report.status}
                                </span>
                              </td>

                              <td className="py-3.5 px-3 text-[11px] text-slate-400">
                                <div className="flex items-center gap-1 text-slate-300">
                                  <MessageSquare className="w-3 h-3 text-amber-400" />
                                  <span>{report.message_count || 1} msgs</span>
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {new Date(report.updated_at).toLocaleDateString()}
                                </div>
                              </td>

                              <td className="py-3.5 px-4 w-[152px] min-w-[152px] whitespace-nowrap text-right sticky right-0 z-10 bg-[#0a0c16] shadow-[-12px_0_16px_-12px_rgba(0,0,0,0.8)]">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectReport(report);
                                  }}
                                  className="inline-flex items-center justify-center min-w-[124px] px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold transition-all whitespace-nowrap"
                                >
                                  Inspect Desk →
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: ACCESS & ROLES MANAGEMENT */}
        {/* ========================================================= */}
        {activeTab === "roles" && (
          <div className="space-y-8">
            {/* Form: Assign / Update Role */}
            <div className="liquid-glass liquid-glass-panel rounded-2xl p-6 sm:p-8">
              <h3 className="text-base font-bold text-white flex items-center gap-2 mb-2">
                <Users className="w-4 h-4 text-blue-400" />
                <span>Grant or Update Administrator Role</span>
              </h3>
              <p className="text-xs text-slate-400 mb-6">
                Assign application-level privileges to Discord members. The Primary Owner is immutable and cannot be demoted.
              </p>

              {roleFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold mb-5 border ${
                    roleFeedback.type === "success"
                      ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                      : "bg-red-500/10 text-red-300 border-red-500/25"
                  }`}
                >
                  {roleFeedback.message}
                </div>
              )}

              <form onSubmit={handleAssignRole} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Discord User ID *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 123456789012345678"
                      value={newUserId}
                      onChange={(e) => setNewUserId(e.target.value.trim())}
                      className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white placeholder-slate-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Discord Username / Tag
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. sync_developer"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white placeholder-slate-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Assigned Role *
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white"
                    >
                      <option value="admin">Administrator (Applications & Management)</option>
                      <option value="staff">Staff Reviewer (Candidate Review)</option>
                      <option value="developer">Developer (Tech & Applications)</option>
                      <option value="reviewer">Read-Only Reviewer</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Administrative Notes / Justification
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Appointed lead moderator for ticket bot support"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white placeholder-slate-400"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={assigning}
                    className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs transition-all shadow-[0_0_20px_rgba(88,101,242,0.3)] disabled:opacity-50 flex items-center gap-2"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{assigning ? "Saving Role..." : "Assign / Update Role"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Current Role Assignments Table */}
            <div className="liquid-glass liquid-glass-surface rounded-2xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06] mb-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Shield className="w-4 h-4 text-amber-400" />
                  <span>Authorized Administrative Accounts</span>
                </h3>

                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter by user or role..."
                    value={roleSearch}
                    onChange={(e) => setRoleSearch(e.target.value)}
                    className="w-full liquid-glass-input rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-400"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-w-full">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-slate-400">
                      <th className="py-2.5 px-3">Identity</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Granted By</th>
                      <th className="py-2.5 px-3">Notes</th>
                      <th className="py-2.5 px-3 w-[148px] min-w-[148px] whitespace-nowrap text-right sticky right-0 z-10 bg-[#0a0c16] shadow-[-12px_0_16px_-12px_rgba(0,0,0,0.8)]">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {filteredRoles.map((r) => {
                      const isMasterOwner = r.user_id === "930306512864280607";
                      return (
                        <tr key={r.user_id} className="hover:bg-white/[0.01]">
                          <td className="py-3 px-3">
                            <div className="font-bold text-white">{r.username}</div>
                            <div className="text-[10px] text-slate-500 font-mono">{r.user_id}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                r.role === "owner"
                                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                    : r.role === "admin"
                                    ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                    : "bg-white/[0.05] text-slate-300 border border-white/10"
                              }`}
                            >
                              {r.role}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-300">
                            <div>{r.granted_by_name}</div>
                            <div className="text-[10px] text-slate-500">
                              {new Date(r.created_at).toLocaleDateString()}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-slate-400 italic max-w-xs truncate">
                            {r.notes || "—"}
                          </td>
                          <td className="py-3 px-3 w-[148px] min-w-[148px] whitespace-nowrap text-right sticky right-0 z-10 bg-[#0a0c16] shadow-[-12px_0_16px_-12px_rgba(0,0,0,0.8)]">
                            {isMasterOwner ? (
                              <span className="inline-block whitespace-nowrap text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/20">
                                Protected Owner
                              </span>
                            ) : (
                              <button
                                onClick={() => handleRevokeRole(r.user_id, r.username)}
                                className="px-2.5 py-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-[11px] font-semibold transition-colors flex items-center gap-1 ml-auto whitespace-nowrap"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Revoke</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: AUDIT LOGS */}
        {/* ========================================================= */}
        {activeTab === "audit" && (
          <div className="liquid-glass liquid-glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06]">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-amber-400" />
                  <span>Security &amp; Administrative Audit Trail</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Immutable chronological log of privileged operations performed across the platform.
                </p>
              </div>

              <button
                onClick={fetchAuditLogs}
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-xs font-semibold text-slate-300 border border-white/10 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-12 text-center">No audit trail entries recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/15 text-amber-300 border border-amber-500/25">
                          {log.action}
                        </span>
                        <span className="font-bold text-white">{log.actor_name}</span>
                        <span className="text-slate-500 font-mono">({log.actor_id})</span>
                      </div>

                      {log.target_name && (
                        <div className="text-slate-400 text-[11px]">
                          Target: <strong className="text-slate-300">{log.target_name}</strong> (ID: {log.target_id})
                        </div>
                      )}

                      {log.details && Object.keys(log.details).length > 0 && (
                        <pre className="text-[10px] text-slate-400 font-mono bg-black/40 p-2 rounded border border-white/5 overflow-x-auto max-w-full sm:max-w-2xl mt-1">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      )}
                    </div>

                    <div className="text-right shrink-0 text-slate-500 text-[11px]">
                      {new Date(log.created_at).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: WEBSITE CONFIGURATION */}
        {/* ========================================================= */}
        {activeTab === "settings" && (
          <div className="liquid-glass liquid-glass-panel rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-cyan-400" />
                <span>Platform Environment Configuration</span>
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Configure runtime behavior without restarting or redeploying the web ecosystem.
              </p>
            </div>

            {settingsFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold border ${
                  settingsFeedback.type === "success"
                    ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                    : "bg-red-500/10 text-red-300 border-red-500/25"
                }`}
              >
                {settingsFeedback.message}
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-6 w-full">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Recruitment Enabled Toggle */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.02] border border-white/5 md:col-span-2">
                  <div>
                    <div className="text-xs font-bold text-white">Public Recruitment Portal</div>
                    <div className="text-[11px] text-slate-400">
                      When active, visitors can submit Staff & Developer applications.
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setAppSettings((prev) => ({
                        ...prev,
                        recruitment_enabled: prev.recruitment_enabled === "true" ? "false" : "true",
                      }))
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      appSettings.recruitment_enabled === "true"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-red-500/20 text-red-300 border border-red-500/30"
                    }`}
                  >
                    {appSettings.recruitment_enabled === "true" ? "ACTIVE" : "PAUSED"}
                  </button>
                </div>

                {/* Staff Channel ID */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Staff Application Channel ID
                  </label>
                  <input
                    type="text"
                    value={appSettings.staff_apply_channel || ""}
                    onChange={(e) =>
                      setAppSettings((prev) => ({ ...prev, staff_apply_channel: e.target.value.trim() }))
                    }
                    className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white font-mono"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Channel where staff application notifications are posted.
                  </span>
                </div>

                {/* Developer Channel ID */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Developer Application Channel ID
                  </label>
                  <input
                    type="text"
                    value={appSettings.developer_apply_channel || ""}
                    onChange={(e) =>
                      setAppSettings((prev) => ({ ...prev, developer_apply_channel: e.target.value.trim() }))
                    }
                    className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white font-mono"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Channel where developer application notifications are posted.
                  </span>
                </div>

                {/* Support Server Invite URL */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Official Discord Support Invite
                  </label>
                  <input
                    type="text"
                    value={appSettings.support_server_invite || ""}
                    onChange={(e) =>
                      setAppSettings((prev) => ({ ...prev, support_server_invite: e.target.value.trim() }))
                    }
                    className="w-full liquid-glass-input rounded-2xl px-3.5 py-2 text-xs text-white"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Configured: https://discord.gg/PmxfJwmQuB
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-[0_0_20px_rgba(6,182,212,0.3)] disabled:opacity-50"
                >
                  {savingSettings ? "Saving Settings..." : "Save Configuration"}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>

      <footer className="py-6 border-t border-white/[0.08] text-center text-xs text-slate-400 backdrop-blur-md">
        © 2026 SyncInk Support Console. All rights reserved.
      </footer>
    </div>
    </MotionConfig>
  );
}
