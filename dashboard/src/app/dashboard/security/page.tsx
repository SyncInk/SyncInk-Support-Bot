"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MotionConfig } from "framer-motion";
import { LiquidGlass, LiquidButton } from "@/components/liquid/LiquidSurface";
import { SYNCINK_INVITE_URLS } from "@/lib/invites";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Lock,
  Unlock,
  Radio,
  RefreshCw,
  LogOut,
  Users,
  Settings,
  Eye,
  Sliders,
  CheckCircle2,
  XCircle,
  Clock,
  Plus,
  Trash2,
  AlertOctagon,
  AlertCircle,
  FileText,
  Download,
  Search,
  Filter,
  Check,
  X,
  ChevronRight,
  Sparkles,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Hash,
  UserPlus,
  UserMinus,
  Key,
  HelpCircle,
  Send,
  BookOpen,
  Code,
  Flame,
  UserCheck,
  ShieldX,
  Menu,
  LifeBuoy,
} from "lucide-react";
import { DISCORD_CUSTOM_EMOJIS } from "@/lib/custom-emojis";

// --- Interfaces ---
interface CurrentUser {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  isOwner?: boolean;
  isAdmin?: boolean;
  isStaff?: boolean;
  isBooster?: boolean;
  isVerified?: boolean;
  roleType?: "owner" | "admin" | "staff" | "developer" | "booster" | "partner" | "verified" | "member";
  roleIcon?: string;
  role?: string;
  guildId?: string;
  guildName?: string;
  roles?: string[];
}

export interface MemberItem {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  joined_at: string | null;
  roles: string[];
  isVerified: boolean;
  isBooster: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isDeveloper: boolean;
  isOwner?: boolean;
  isTimedOut: boolean;
  timeoutUntil: string | null;
  isJailed: boolean;
  infractions: {
    warnings: number;
    timeouts: number;
    jails: number;
    total: number;
  };
}

export interface MemberDetailData {
  member: {
    id: string;
    username: string;
    global_name: string | null;
    avatar: string | null;
    joined_at: string | null;
    roles: string[];
    isVerified: boolean;
    isBooster: boolean;
    isTimedOut: boolean;
    timeoutUntil: string | null;
    isJailed: boolean;
    activeJail: any;
  };
  infractions: {
    warnings: number;
    timeouts: number;
    jails: number;
    bans: number;
    kicks: number;
    total: number;
  };
  cases: ModCase[];
}

interface SecurityState {
  guildId: string;
  server?: {
    name: string;
    icon: string | null;
    approximate_member_count: number;
    approximate_presence_count: number;
    premium_subscription_count: number;
    premium_tier: number;
  };
  settings: Record<string, any>;
  raidState: string;
  stats: {
    jailedCount: number;
    whitelistCount: number;
    incidentCount: number;
    modCasesCount?: number;
    suggestionsCount?: number;
    blacklistCount?: number;
    violationsCount?: number;
  };
  incidents: Array<{
    id: number;
    user_id: string;
    module: string;
    action_taken: string;
    severity: string;
    risk_score: number;
    details: string;
    created_at: string;
  }>;
  timestamp: string;
}

interface ModCase {
  case_id: number;
  guild_id: string;
  user_id: string;
  mod_id: string;
  action: string;
  reason: string;
  created_at: string;
}

interface AutoModItem {
  id: number;
  pattern: string;
  match_type: string;
  points: number;
  severity: string;
}

interface ViolationItem {
  id: number;
  user_id: string;
  reason: string;
  detection_type: string;
  created_at: string;
}

interface SuggestionItem {
  id: number;
  guild_id: string;
  user_id: string;
  title: string;
  content: string;
  upvotes: number;
  downvotes: number;
  status: string;
  created_at: string;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  message?: string;
}

interface ConfirmState {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  confirmVariant: "danger" | "warning" | "primary";
  onConfirm: () => void;
}

type TabType =
  | "overview"
  | "shields"
  | "thresholds"
  | "members"
  | "moderation"
  | "automod"
  | "quarantine"
  | "whitelist"
  | "channels"
  | "suggestions";

export default function DashboardPage() {
  const router = useRouter();

  // Core User & State
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [data, setData] = useState<SecurityState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const getUserAvatar = (user: CurrentUser | null) => {
    if (!user) return "https://cdn.discordapp.com/embed/avatars/0.png";
    if (user.id === "admin" || (user.avatar && user.avatar.includes("syncink-admin"))) {
      return "/syncink-admin.jpg";
    }
    if (user.avatar) {
      if (user.avatar.startsWith("http") || user.avatar.startsWith("/")) return user.avatar;
      return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=128`;
    }
    const idx = Math.abs(parseInt(user.id || "0", 10) % 5);
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  };

  // In-App Toast & Confirmation Modal
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmModal, setConfirmModal] = useState<ConfirmState>({
    isOpen: false,
    title: "",
    message: "",
    confirmLabel: "Confirm",
    confirmVariant: "primary",
    onConfirm: () => {},
  });

  const showToast = useCallback(
    (type: "success" | "error" | "warning" | "info", title: string, message?: string) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const openConfirm = (
    title: string,
    message: string,
    confirmLabel: string,
    confirmVariant: "danger" | "warning" | "primary",
    onConfirm: () => void
  ) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      confirmLabel,
      confirmVariant,
      onConfirm: () => {
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        onConfirm();
      },
    });
  };

  // --- Sub-data States ---
  // Thresholds
  const [spamLimit, setSpamLimit] = useState("5");
  const [mentionLimit, setMentionLimit] = useState("5");
  const [raidLimit, setRaidLimit] = useState("5");
  const [nukeLimit, setNukeLimit] = useState("3");

  // Whitelist
  const [whitelistEntries, setWhitelistEntries] = useState<any[]>([]);
  const [whitelistFilter, setWhitelistFilter] = useState("ALL");
  const [newWhiteType, setNewWhiteType] = useState("domain");
  const [newWhiteValue, setNewWhiteValue] = useState("");

  // Quarantine
  const [jailedUsers, setJailedUsers] = useState<any[]>([]);
  const [manualJailUserId, setManualJailUserId] = useState("");
  const [manualJailReason, setManualJailReason] = useState("");
  const [manualJailDuration, setManualJailDuration] = useState("60");

  // Moderation
  const [modCases, setModCases] = useState<ModCase[]>([]);
  const [modFilter, setModFilter] = useState("ALL");
  const [modSearch, setModSearch] = useState("");
  const [newModUserId, setNewModUserId] = useState("");
  const [newModAction, setNewModAction] = useState("WARN");
  const [newModReason, setNewModReason] = useState("");

  // AutoMod
  const [blacklist, setBlacklist] = useState<AutoModItem[]>([]);
  const [violations, setViolations] = useState<ViolationItem[]>([]);
  const [newBlacklistPattern, setNewBlacklistPattern] = useState("");
  const [newBlacklistType, setNewBlacklistType] = useState("contains");
  const [newBlacklistSeverity, setNewBlacklistSeverity] = useState("MEDIUM");
  const [newBlacklistPoints, setNewBlacklistPoints] = useState("1");

  // Channels & Roles Routing
  const [channelData, setChannelData] = useState<Record<string, string>>({});
  const [roleData, setRoleData] = useState<Record<string, string>>({});
  const [welcomeData, setWelcomeData] = useState<{
    welcome_message: string;
    dm_welcome: boolean;
    auto_delete_welcome: boolean;
  }>({
    welcome_message: "",
    dm_welcome: false,
    auto_delete_welcome: false,
  });

  // Suggestions
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [suggestionFilter, setSuggestionFilter] = useState("ALL");

  // Incidents Search Filter
  const [incidentSearch, setIncidentSearch] = useState("");

  // Bot System Switcher: "security" | "ticket" | "voice"
  const [botSystem, setBotSystem] = useState<"security" | "ticket" | "voice">("security");

  // Ticket Bot specific state
  const [ticketAutoClaim, setTicketAutoClaim] = useState(true);
  const [ticketMentionClaim, setTicketMentionClaim] = useState(true);
  const [ticketPrivateThreads, setTicketPrivateThreads] = useState(true);
  const [ticketAutoTranscripts, setTicketAutoTranscripts] = useState(true);

  // Voice Bot specific state
  const [voiceNamingPattern, setVoiceNamingPattern] = useState("{user}'s Lounge");
  const [voiceBitrate, setVoiceBitrate] = useState("96");
  const [voiceUserLimit, setVoiceUserLimit] = useState("0");
  const [voiceAutoCleanup, setVoiceAutoCleanup] = useState(true);

  // Members Intelligence State (Staff / Support Manager / Owner)
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [memberRoleFilter, setMemberRoleFilter] = useState("ALL");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [memberDetail, setMemberDetail] = useState<MemberDetailData | null>(null);
  const [memberDetailLoading, setMemberDetailLoading] = useState(false);
  const [memberActionType, setMemberActionType] = useState("WARN");
  const [memberActionReason, setMemberActionReason] = useState("");
  const [memberActionDuration, setMemberActionDuration] = useState("60");

  const isOwner = Boolean(currentUser?.isOwner || currentUser?.id === "admin");
  const isAdmin = Boolean(currentUser?.isAdmin || isOwner);
  const isStaff = Boolean(currentUser?.isStaff || isAdmin);
  const canEdit = isAdmin;

  // Auto-redirect if non-admin / non-staff attempts to access hidden tab
  useEffect(() => {
    if (!loading && currentUser) {
      const adminTabs: TabType[] = ["shields", "thresholds", "automod", "whitelist", "channels"];
      const staffTabs: TabType[] = ["members", "moderation", "quarantine"];
      if (adminTabs.includes(activeTab) && !isAdmin) {
        setActiveTab("overview");
      } else if (staffTabs.includes(activeTab) && !isStaff) {
        setActiveTab("overview");
      }
    }
  }, [activeTab, isAdmin, isStaff, loading, currentUser]);

  // --- Fetch Handlers ---
  const fetchData = useCallback(
    async (silent = false, specificGuildId?: string) => {
      if (!silent) setRefreshing(true);
      try {
        const gid = specificGuildId || currentUser?.guildId;
        const url = gid ? `/api/security?guildId=${encodeURIComponent(gid)}` : "/api/security";
        const res = await fetch(url);
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) throw new Error("Failed to fetch security state");
        const json: SecurityState = await res.json();
        setData(json);

        if (json.settings) {
          setSpamLimit(String(json.settings.spam_threshold ?? 5));
          setMentionLimit(String(json.settings.mention_threshold ?? 5));
          setRaidLimit(String(json.settings.anti_raid_threshold ?? 5));
          setNukeLimit(String(json.settings.anti_nuke_threshold ?? 3));
        }
      } catch (err: any) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router, currentUser?.guildId]
  );

  const fetchWhitelist = useCallback(async () => {
    try {
      const res = await fetch("/api/security/whitelist");
      if (res.ok) {
        const json = await res.json();
        setWhitelistEntries(json.entries || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchQuarantine = useCallback(async () => {
    try {
      const res = await fetch("/api/security/quarantine");
      if (res.ok) {
        const json = await res.json();
        setJailedUsers(json.jailedUsers || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchModeration = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (modFilter !== "ALL") params.append("action", modFilter);
      if (modSearch) params.append("search", modSearch);
      const res = await fetch(`/api/moderation?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setModCases(json.cases || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [modFilter, modSearch]);

  const fetchAutoMod = useCallback(async () => {
    try {
      const res = await fetch("/api/automod");
      if (res.ok) {
        const json = await res.json();
        setBlacklist(json.blacklist || []);
        setViolations(json.violations || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchChannels = useCallback(async () => {
    try {
      const gid = currentUser?.guildId || data?.guildId;
      const url = gid ? `/api/channels?guildId=${encodeURIComponent(gid)}` : "/api/channels";
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setChannelData(json.channels || {});
        setRoleData(json.roles || {});
        setWelcomeData(
          json.welcome || {
            welcome_message: "",
            dm_welcome: false,
            auto_delete_welcome: false,
          }
        );
      }
    } catch (err) {
      console.error(err);
    }
  }, [currentUser?.guildId, data?.guildId]);

  const fetchSuggestions = useCallback(async () => {
    try {
      const url =
        suggestionFilter !== "ALL"
          ? `/api/suggestions?status=${encodeURIComponent(suggestionFilter)}`
          : "/api/suggestions";
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setSuggestions(json.suggestions || []);
      }
    } catch (err) {
      console.error(err);
    }
  }, [suggestionFilter]);

  const fetchMembers = useCallback(async () => {
    setMembersLoading(true);
    try {
      const gid = currentUser?.guildId || data?.guildId;
      const url = gid ? `/api/members?guildId=${encodeURIComponent(gid)}` : "/api/members";
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setMembers(json.members || []);
      }
    } catch (err) {
      console.error("Failed to fetch members:", err);
    } finally {
      setMembersLoading(false);
    }
  }, [currentUser?.guildId, data?.guildId]);

  const fetchMemberDetail = useCallback(async (userId: string) => {
    setMemberDetailLoading(true);
    try {
      const gid = currentUser?.guildId || data?.guildId;
      const url = `/api/members?userId=${encodeURIComponent(userId)}${gid ? `&guildId=${encodeURIComponent(gid)}` : ""}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setMemberDetail(json);
      }
    } catch (err) {
      console.error("Failed to fetch member detail:", err);
    } finally {
      setMemberDetailLoading(false);
    }
  }, [currentUser?.guildId, data?.guildId]);

  useEffect(() => {
    if (selectedMemberId) {
      fetchMemberDetail(selectedMemberId);
    } else {
      setMemberDetail(null);
    }
  }, [selectedMemberId, fetchMemberDetail]);

  const fetchUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const json = await res.json();
        if (json.authenticated && json.user) {
          setCurrentUser(json.user);
          if (json.user.guildId) {
            fetchData(true, json.user.guildId);
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  }, [fetchData]);

  // Initial Load
  useEffect(() => {
    fetchUser();
    fetchData();
  }, [fetchUser, fetchData]);

  // Tab Dependent Fetching
  useEffect(() => {
    if (activeTab === "members" && isStaff) fetchMembers();
    if (activeTab === "whitelist" && isAdmin) fetchWhitelist();
    if (activeTab === "quarantine" && isStaff) fetchQuarantine();
    if (activeTab === "moderation" && isStaff) fetchModeration();
    if (activeTab === "automod" && isAdmin) fetchAutoMod();
    if (activeTab === "channels" && isAdmin) fetchChannels();
    if (activeTab === "suggestions") fetchSuggestions();
  }, [
    activeTab,
    isAdmin,
    isStaff,
    fetchMembers,
    fetchWhitelist,
    fetchQuarantine,
    fetchModeration,
    fetchAutoMod,
    fetchChannels,
    fetchSuggestions,
  ]);

  // Auto-refresh interval (adaptive: 1500ms second-to-second sync when on moderation tab, 7000ms otherwise)
  useEffect(() => {
    if (!autoRefresh) return;
    const intervalMs = activeTab === "moderation" ? 1500 : 7000;
    const interval = setInterval(() => {
      if (activeTab === "moderation") {
        fetchModeration();
        fetchData(true);
      } else if (activeTab === "members") {
        fetchMembers();
        fetchData(true);
      } else {
        fetchData(true);
        if (activeTab === "whitelist") fetchWhitelist();
        if (activeTab === "quarantine") fetchQuarantine();
        if (activeTab === "automod") fetchAutoMod();
        if (activeTab === "suggestions") fetchSuggestions();
      }
    }, intervalMs);
    return () => clearInterval(interval);
  }, [
    autoRefresh,
    fetchData,
    activeTab,
    fetchMembers,
    fetchWhitelist,
    fetchQuarantine,
    fetchModeration,
    fetchAutoMod,
    fetchSuggestions,
  ]);


  // --- Mutating Actions ---
  const handleToggle = async (moduleName: string, currentValue: boolean) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Server Owner or Admin permissions required.");
      return;
    }
    setActionLoading(moduleName);
    try {
      const res = await fetch("/api/security/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ module: moduleName, value: !currentValue }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "Shield Updated", result.message);
      await fetchData(true);
    } catch (err: any) {
      showToast("error", "Toggle Failed", err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleEmergencyLockdown = () => {
    if (!isOwner) {
      showToast("warning", "Restricted to Server Owner", "Emergency Panic Lockdown is strictly reserved for the Server Owner.");
      return;
    }
    const isLockdown = data?.raidState === "LOCKDOWN";
    openConfirm(
      isLockdown ? "Lift Emergency Lockdown?" : "🚨 Trigger Panic Lockdown?",
      isLockdown
        ? "This will restore the server to NORMAL mode, allow joins to verify as standard, and return shields to baseline."
        : "CRITICAL: Panic Lockdown isolates the guild, jails unverified joins, and maxes out all security barriers immediately.",
      isLockdown ? "Lift Lockdown" : "Activate Lockdown",
      isLockdown ? "primary" : "danger",
      async () => {
        setActionLoading("lockdown");
        try {
          const res = await fetch("/api/security/toggle", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ module: "emergency_lockdown" }),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          showToast(isLockdown ? "info" : "error", "Lockdown State Shift", result.message);
          await fetchData(true);
        } catch (err: any) {
          showToast("error", "Action Failed", err.message);
        } finally {
          setActionLoading(null);
        }
      }
    );
  };

  const handleQuickMemberAction = async (targetUserId: string) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required to enforce sanctions.");
      return;
    }
    if (!memberActionReason.trim()) {
      showToast("error", "Reason Required", "Please provide a reason for this moderation sanction.");
      return;
    }

    setActionLoading(`member_action_${targetUserId}`);
    try {
      if (memberActionType === "JAIL") {
        const res = await fetch("/api/security/quarantine", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: targetUserId,
            reason: memberActionReason.trim(),
            durationMinutes: parseInt(memberActionDuration, 10) || 60,
          }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error);
        showToast("success", "Member Quarantined", result.message);
      } else {
        const res = await fetch("/api/moderation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: targetUserId,
            action: memberActionType,
            reason: memberActionReason.trim(),
          }),
        });
        const result = await res.json();
        if (!res.ok) throw new Error(result.error);
        showToast("success", "Action Executed", result.message);
      }

      setMemberActionReason("");
      fetchMembers();
      fetchMemberDetail(targetUserId);
      fetchModeration();
      fetchQuarantine();
      fetchData(true);
    } catch (err: any) {
      showToast("error", "Action Failed", err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Server Owner or Admin permissions required.");
      return;
    }
    setActionLoading("thresholds");
    try {
      const res = await fetch("/api/security/thresholds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spamLimit,
          mentionLimit,
          raidLimit,
          nukeLimit,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "Thresholds Saved", "Velocity rules successfully updated & synced.");
      await fetchData(true);
    } catch (err: any) {
      showToast("error", "Save Failed", err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleAddWhitelist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhiteValue.trim()) return;
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    try {
      const res = await fetch("/api/security/whitelist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: newWhiteType, value: newWhiteValue.trim() }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "Exemption Added", result.message);
      setNewWhiteValue("");
      fetchWhitelist();
      fetchData(true);
    } catch (err: any) {
      showToast("error", "Whitelist Error", err.message);
    }
  };

  const handleDeleteWhitelist = (id: number) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    openConfirm(
      "Remove Whitelist Entry",
      "Are you sure you want to revoke this security exemption?",
      "Remove Exemption",
      "danger",
      async () => {
        try {
          const res = await fetch(`/api/security/whitelist?id=${id}`, { method: "DELETE" });
          if (!res.ok) throw new Error("Failed to delete entry.");
          showToast("info", "Exemption Revoked", "Entry removed from whitelist.");
          fetchWhitelist();
          fetchData(true);
        } catch (err: any) {
          showToast("error", "Error", err.message);
        }
      }
    );
  };

  const handleUnjail = (userId: string) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    openConfirm(
      "Release Inmate?",
      `Release quarantined user (${userId}) and lift isolation penalties?`,
      "Release User",
      "primary",
      async () => {
        try {
          const res = await fetch("/api/security/quarantine", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId, action: "unjail" }),
          });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          showToast("success", "User Released", result.message);
          fetchQuarantine();
          fetchData(true);
        } catch (err: any) {
          showToast("error", "Failed", err.message);
        }
      }
    );
  };

  const handleManualJail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualJailUserId.trim()) return;
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    try {
      const res = await fetch("/api/security/quarantine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: manualJailUserId.trim(),
          action: "jail",
          reason: manualJailReason.trim() || "Manual Administrator Quarantine",
          durationMins: manualJailDuration,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("warning", "User Isolated", result.message);
      setManualJailUserId("");
      setManualJailReason("");
      fetchQuarantine();
      fetchData(true);
    } catch (err: any) {
      showToast("error", "Jail Error", err.message);
    }
  };

  const handleCreateModCase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModUserId.trim()) return;
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    try {
      const res = await fetch("/api/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: newModUserId.trim(),
          action: newModAction,
          reason: newModReason.trim() || "Manual punishment logged via dashboard",
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "Case Logged", result.message);
      setNewModUserId("");
      setNewModReason("");
      fetchModeration();
      fetchData(true);
    } catch (err: any) {
      showToast("error", "Case Error", err.message);
    }
  };

  const handleDeleteModCase = (caseId: number) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    openConfirm(
      `Pardon & Delete Case #${caseId}?`,
      "This will remove the punishment record from the server case history.",
      "Delete Case",
      "danger",
      async () => {
        try {
          const res = await fetch(`/api/moderation?caseId=${caseId}`, { method: "DELETE" });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          showToast("info", "Case Removed", result.message);
          fetchModeration();
          fetchData(true);
        } catch (err: any) {
          showToast("error", "Delete Failed", err.message);
        }
      }
    );
  };

  const handleAddBlacklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlacklistPattern.trim()) return;
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    try {
      const res = await fetch("/api/automod", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pattern: newBlacklistPattern.trim(),
          matchType: newBlacklistType,
          severity: newBlacklistSeverity,
          points: newBlacklistPoints,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "AutoMod Updated", result.message);
      setNewBlacklistPattern("");
      fetchAutoMod();
      fetchData(true);
    } catch (err: any) {
      showToast("error", "AutoMod Error", err.message);
    }
  };

  const handleDeleteBlacklist = (id: number) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    openConfirm(
      "Remove AutoMod Pattern",
      "Are you sure you want to remove this word or expression from the content blacklist?",
      "Delete Pattern",
      "danger",
      async () => {
        try {
          const res = await fetch(`/api/automod?id=${id}`, { method: "DELETE" });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          showToast("info", "Pattern Removed", result.message);
          fetchAutoMod();
          fetchData(true);
        } catch (err: any) {
          showToast("error", "Error", err.message);
        }
      }
    );
  };

  const handleResetStrikes = (userId: string) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    openConfirm(
      `Pardon Strikes for User ${userId}?`,
      "This will clear all 24-hour progressive violation strikes for this user.",
      "Clear Strikes",
      "warning",
      async () => {
        try {
          const res = await fetch(`/api/automod?resetUser=${userId}`, { method: "DELETE" });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          showToast("success", "Strikes Cleared", result.message);
          fetchAutoMod();
          fetchData(true);
        } catch (err: any) {
          showToast("error", "Error", err.message);
        }
      }
    );
  };

  const handleSaveChannels = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    setActionLoading("channels");
    try {
      const gid = currentUser?.guildId || data?.guildId;
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channels: channelData,
          roles: roleData,
          welcome: welcomeData,
          guildId: gid,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "Routing Saved", result.message);
      fetchChannels();
    } catch (err: any) {
      showToast("error", "Save Failed", err.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateSuggestionStatus = async (id: number, status: string) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    try {
      const res = await fetch("/api/suggestions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error);
      showToast("success", "Status Updated", result.message);
      fetchSuggestions();
      fetchData(true);
    } catch (err: any) {
      showToast("error", "Update Error", err.message);
    }
  };

  const handleDeleteSuggestion = (id: number) => {
    if (!canEdit) {
      showToast("warning", "Access Restricted", "Admin privileges required.");
      return;
    }
    openConfirm(
      `Delete Suggestion #${id}?`,
      "Are you sure you want to permanently remove this suggestion?",
      "Delete Suggestion",
      "danger",
      async () => {
        try {
          const res = await fetch(`/api/suggestions?id=${id}`, { method: "DELETE" });
          const result = await res.json();
          if (!res.ok) throw new Error(result.error);
          showToast("info", "Deleted", result.message);
          fetchSuggestions();
          fetchData(true);
        } catch (err: any) {
          showToast("error", "Delete Error", err.message);
        }
      }
    );
  };

  const handleLogout = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    router.push("/login");
  };

  // Filtered Whitelist
  const filteredWhitelist = useMemo(() => {
    if (whitelistFilter === "ALL") return whitelistEntries;
    return whitelistEntries.filter(
      (e) => e.entity_type?.toLowerCase() === whitelistFilter.toLowerCase()
    );
  }, [whitelistEntries, whitelistFilter]);

  // Filtered Incidents
  const filteredIncidents = useMemo(() => {
    if (!data?.incidents) return [];
    const sorted = [...data.incidents].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    if (!incidentSearch.trim()) return sorted;
    const q = incidentSearch.toLowerCase();
    return sorted.filter(
      (inc) =>
        inc.module?.toLowerCase().includes(q) ||
        inc.action_taken?.toLowerCase().includes(q) ||
        inc.user_id?.toLowerCase().includes(q) ||
        inc.details?.toLowerCase().includes(q)
    );
  }, [data?.incidents, incidentSearch]);

  // Filtered Members (Staff Member Intelligence)
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      if (memberRoleFilter === "STAFF" && !m.isStaff && !m.isAdmin && !m.isOwner) return false;
      if (memberRoleFilter === "ADMIN" && !m.isAdmin && !m.isOwner) return false;
      if (memberRoleFilter === "DEV" && !m.isDeveloper) return false;
      if (memberRoleFilter === "VERIFIED" && !m.isVerified) return false;
      if (memberRoleFilter === "BOOSTER" && !m.isBooster) return false;
      if (memberRoleFilter === "JAILED" && !m.isJailed) return false;
      if (memberRoleFilter === "TIMEOUT" && !m.isTimedOut) return false;
      if (memberRoleFilter === "INFRACTIONS" && (m.infractions?.total || 0) === 0) return false;

      if (memberSearch.trim()) {
        const q = memberSearch.toLowerCase();
        const matchesUsername = m.username?.toLowerCase().includes(q);
        const matchesGlobal = m.global_name?.toLowerCase().includes(q);
        const matchesId = m.id?.includes(q);
        return Boolean(matchesUsername || matchesGlobal || matchesId);
      }
      return true;
    });
  }, [members, memberRoleFilter, memberSearch]);

  if (loading) {
    return (
      <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col items-center justify-center text-slate-400 relative">
        <LiquidGlass variant="modal" accent="red" className="p-8 rounded-2xl flex flex-col items-center text-center">
          <div className="relative">
            <div className="h-16 w-16 animate-spin rounded-full border-2 border-brand-red border-t-transparent" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Shield className="h-6 w-6 text-brand-red animate-pulse" />
            </div>
          </div>
          <p className="mt-4 font-mono text-sm tracking-wider text-slate-200">
            INITIALIZING CYBER DEFENSE TERMINAL...
          </p>
        </LiquidGlass>
      </div>
      </MotionConfig>
    );
  }

  if (!currentUser) {
    return (
      <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center relative">
        <LiquidGlass variant="modal" accent="red" className="max-w-md w-full p-8 rounded-2xl flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-brand-red/15 border border-brand-red/35 flex items-center justify-center mb-4 shadow-[0_0_25px_rgba(231,76,60,0.25)]">
            <ShieldAlert className="w-8 h-8 text-brand-red" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Authentication Required</h2>
          <p className="text-sm text-slate-300/90 max-w-md mb-6 leading-relaxed">
            You must be signed in with your Discord account or provide an administrator passkey to access the security command center.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <LiquidButton
              href="/login"
              tone="danger"
              className="px-6 py-2.5 rounded-full font-bold text-sm"
            >
              Sign in with Discord
            </LiquidButton>
            <LiquidButton
              href="/"
              tone="glass"
              className="px-6 py-2.5 rounded-full font-bold text-sm text-slate-200"
            >
              Back to Home
            </LiquidButton>
          </div>
        </LiquidGlass>
      </div>
      </MotionConfig>
    );
  }

  const raidState = data?.raidState || "NORMAL";
  const isLockdown = raidState === "LOCKDOWN";

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen text-slate-100 flex flex-col lg:flex-row selection:bg-brand-red/30 selection:text-white relative">
      {/* --- IN-APP TOAST SYSTEM --- */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 liquid-glass lg-chromatic transition-all duration-300 animate-in slide-in-from-top-4 ${
              t.type === "success"
                ? "border-emerald-400/45 bg-emerald-950/65 text-emerald-200"
                : t.type === "error"
                ? "border-red-400/50 bg-red-950/70 text-red-200"
                : t.type === "warning"
                ? "border-amber-400/45 bg-amber-950/65 text-amber-200"
                : "border-cyan-400/45 bg-slate-900/75 text-cyan-200"
            }`}
          >
            {t.type === "success" && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400 mt-0.5" />}
            {t.type === "error" && <AlertOctagon className="h-5 w-5 shrink-0 text-red-400 mt-0.5" />}
            {t.type === "warning" && <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />}
            {t.type === "info" && <ShieldCheck className="h-5 w-5 shrink-0 text-cyan-400 mt-0.5" />}
            <div className="flex-1 text-xs">
              <p className="font-bold text-white text-sm tracking-tight">{t.title}</p>
              {t.message && <p className="mt-0.5 text-slate-300 leading-relaxed">{t.message}</p>}
            </div>
            <button
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-slate-400 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      {/* --- CONFIRMATION MODAL --- */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-lg animate-in fade-in duration-200">
          <div className="liquid-glass liquid-glass-modal lg-chromatic max-w-md w-full rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${
                  confirmModal.confirmVariant === "danger"
                    ? "border-red-500/50 bg-red-500/20 text-red-400"
                    : "border-amber-500/50 bg-amber-500/20 text-amber-400"
                }`}
              >
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{confirmModal.title}</h3>
                <p className="text-xs text-slate-400 mt-0.5">Authorization Verification Required</p>
              </div>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{confirmModal.message}</p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="liquid-glass-btn rounded-full px-4 py-2 text-xs font-semibold text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={confirmModal.onConfirm}
                className={`liquid-glass-btn rounded-full px-5 py-2 text-xs font-bold ${
                  confirmModal.confirmVariant === "danger"
                    ? "liquid-btn-danger"
                    : confirmModal.confirmVariant === "warning"
                    ? "liquid-btn-amber"
                    : "liquid-btn-danger"
                }`}
              >
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* DESKTOP SIDE PANEL (>= lg) */}
      {/* ========================================================= */}
      <aside className="hidden lg:flex flex-col justify-between w-64 xl:w-72 liquid-glass liquid-glass-panel border-r border-white/[0.08] p-4 shrink-0 sticky top-0 h-screen overflow-y-auto z-30">
        <div className="space-y-5">
          {/* Brand & Server Header */}
          <div className="pb-4 border-b border-border/70">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-card border border-border shadow-glow overflow-hidden">
                <img
                  src="/syncink-support-logo.png"
                  alt="SyncInk Logo"
                  className="h-8 w-8 object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-white text-sm tracking-tight truncate">SyncInk Security</span>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-brand-red font-bold uppercase tracking-wider">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-red animate-pulse" />
                  <span>Defense Engine</span>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between text-xs">
              <Link
                href="/dashboard"
                className="text-slate-400 hover:text-white transition-colors flex items-center gap-1 font-semibold text-[11px]"
              >
                <span>&larr; Multi-Bot Console</span>
              </Link>
              <span className="text-[10px] font-mono text-slate-500">v2.4.0</span>
            </div>
          </div>

          {/* Navigation Tabs List */}
          <nav className="space-y-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pb-1">
              Security Modules
            </div>

            <NavTab
              active={activeTab === "overview"}
              onClick={() => setActiveTab("overview")}
              icon={<Shield className="h-4 w-4" />}
              label="Overview"
              badge={raidState !== "NORMAL" ? raidState : undefined}
              badgeColor="red"
            />

            {isAdmin && (
              <>
                <NavTab
                  active={activeTab === "shields"}
                  onClick={() => setActiveTab("shields")}
                  icon={<Sliders className="h-4 w-4" />}
                  label="Shields & Defenses"
                />
                <NavTab
                  active={activeTab === "thresholds"}
                  onClick={() => setActiveTab("thresholds")}
                  icon={<Settings className="h-4 w-4" />}
                  label="Velocity Tuning"
                />
              </>
            )}

            {isStaff && (
              <>
                <NavTab
                  active={activeTab === "members"}
                  onClick={() => setActiveTab("members")}
                  icon={<Users className="h-4 w-4" />}
                  label="Members & Infractions"
                  badge={members.length > 0 ? String(members.length) : undefined}
                  badgeColor="emerald"
                />
                <NavTab
                  active={activeTab === "moderation"}
                  onClick={() => setActiveTab("moderation")}
                  icon={<FileText className="h-4 w-4" />}
                  label="Moderation Cases"
                  badge={data?.stats?.modCasesCount ? String(data.stats.modCasesCount) : undefined}
                />
              </>
            )}

            {isAdmin && (
              <NavTab
                active={activeTab === "automod"}
                onClick={() => setActiveTab("automod")}
                icon={<AlertOctagon className="h-4 w-4" />}
                label="AutoMod & Filters"
                badge={data?.stats?.violationsCount ? `${data.stats.violationsCount} strikes` : undefined}
                badgeColor="amber"
              />
            )}

            {isStaff && (
              <NavTab
                active={activeTab === "quarantine"}
                onClick={() => setActiveTab("quarantine")}
                icon={<ShieldX className="h-4 w-4" />}
                label="Quarantine Roster"
                badge={data?.stats?.jailedCount ? String(data.stats.jailedCount) : undefined}
                badgeColor="red"
              />
            )}

            {isAdmin && (
              <>
                <NavTab
                  active={activeTab === "whitelist"}
                  onClick={() => setActiveTab("whitelist")}
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  label="Security Whitelist"
                  badge={data?.stats?.whitelistCount ? String(data.stats.whitelistCount) : undefined}
                />
                <NavTab
                  active={activeTab === "channels"}
                  onClick={() => setActiveTab("channels")}
                  icon={<Hash className="h-4 w-4" />}
                  label="Log Routing"
                />
              </>
            )}

            <NavTab
              active={activeTab === "suggestions"}
              onClick={() => setActiveTab("suggestions")}
              icon={<MessageSquare className="h-4 w-4" />}
              label="Suggestions"
              badge={data?.stats?.suggestionsCount ? String(data.stats.suggestionsCount) : undefined}
            />

            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pt-3 pb-1">
              Platform & Governance
            </div>

            {isStaff && (
              <Link
                href="/dashboard/applications"
                className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-violet-400" />
                  <span>Member Applications</span>
                </div>
                <span className="rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-violet-300 border border-violet-500/30">
                  Panel
                </span>
              </Link>
            )}

            <Link
              href="/report"
              className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
            >
              <div className="flex items-center gap-2.5">
                <LifeBuoy className="h-4 w-4 text-blue-400" />
                <span>Recovery Desk</span>
              </div>
              <span className="text-[10px] text-blue-400 font-mono">#desk</span>
            </Link>

            <a
              href="/rules"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
            >
              <BookOpen className="h-4 w-4 text-brand-crimson" />
              <span>Server Rules</span>
            </a>

            <a
              href="/faq"
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
            >
              <HelpCircle className="h-4 w-4 text-amber-400" />
              <span>Security FAQ</span>
            </a>
          </nav>
        </div>

        {/* Side Panel Bottom Profile & Actions */}
        <div className="pt-4 border-t border-border/70 space-y-3">
          {/* Live Polling Toggle */}
          <button
            type="button"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className="w-full flex items-center justify-between rounded-xl border border-border/80 bg-surface-card px-3 py-2 text-xs text-slate-300 hover:border-slate-600 transition-colors"
            title="Click to toggle live auto-sync"
          >
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  autoRefresh ? "bg-emerald-400 shadow-glow-green animate-pulse" : "bg-slate-500"
                }`}
              />
              <span className="text-[11px] font-medium">
                {autoRefresh ? "Live Telemetry" : "Telemetry Paused"}
              </span>
            </div>
            <span className="text-[10px] font-mono text-slate-500">1.5s</span>
          </button>

          {/* User Capsule */}
          {currentUser && (
            <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-card p-2.5 shadow-sm">
              <img
                src={getUserAvatar(currentUser)}
                alt={currentUser.username}
                className="h-8 w-8 rounded-xl object-cover ring-1 ring-border shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-white truncate">
                    {currentUser.id === "admin" ? "SyncInk Admin" : currentUser.global_name || currentUser.username}
                  </span>
                  {currentUser.isVerified && (
                    <img
                      src={DISCORD_CUSTOM_EMOJIS.verified.url}
                      alt="Verified"
                      className="w-3 h-3 object-contain inline-block shrink-0"
                    />
                  )}
                </div>
                <div className="text-[10px] text-slate-400 truncate mt-0.5">
                  {currentUser.id === "admin" ? (
                    <span className="text-purple-400 font-bold">SyncInk Admin</span>
                  ) : isOwner ? (
                    <span className="text-amber-400 font-bold flex items-center gap-1">
                      <img src="/emojis/1513803214674464788.png" width={10} height={10} className="w-2.5 h-2.5 inline" alt="Server Owner Badge" />
                      <span>Owner</span>
                    </span>
                  ) : (
                    <span>{currentUser.role || "Verified Member"}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => fetchData()}
                  disabled={refreshing}
                  title="Refresh security metrics"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-slate-300 hover:text-white transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-brand-red" : ""}`} />
                </button>
                <button
                  onClick={handleLogout}
                  title="Log out"
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-slate-400 hover:text-red-400 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* ========================================================= */}
      {/* MOBILE COMPACT TOP BAR (< lg) */}
      {/* ========================================================= */}
      <header className="lg:hidden sticky top-2 z-40 mx-3 mt-2 rounded-full sticky-subbar lg-chromatic px-4 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open Security Navigation"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-card text-slate-300 hover:text-white transition-colors"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <img
              src="/syncink-support-logo.png"
              alt="SyncInk Logo"
              className="h-7 w-7 object-contain"
            />
            <div>
              <span className="font-extrabold text-white text-xs tracking-tight">SyncInk Security</span>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                <span className="capitalize text-brand-red font-bold">{activeTab}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[9px] font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{raidState}</span>
          </span>

          <button
            onClick={() => fetchData()}
            disabled={refreshing}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface-card text-slate-300 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-brand-red" : ""}`} />
          </button>

          {currentUser && (
            <img
              src={getUserAvatar(currentUser)}
              alt={currentUser.username}
              className="h-8 w-8 rounded-xl object-cover ring-1 ring-border"
            />
          )}
        </div>
      </header>

      {/* ========================================================= */}
      {/* MOBILE SLIDE-OUT DRAWER OVERLAY (< lg) */}
      {/* ========================================================= */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md transition-opacity duration-200 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-[84%] max-w-[320px] h-full liquid-glass liquid-glass-modal border-r border-white/[0.1] p-5 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-left duration-250"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-5">
              {/* Drawer Header */}
              <div className="flex items-center justify-between pb-4 border-b border-border/70">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/syncink-support-logo.png"
                    alt="SyncInk Logo"
                    className="h-8 w-8 object-contain"
                  />
                  <div>
                    <h3 className="font-extrabold text-white text-sm">SyncInk Security</h3>
                    <p className="text-[10px] text-slate-400">Official Support Server</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileNavOpen(false)}
                  className="w-8 h-8 rounded-xl bg-surface-card border border-border flex items-center justify-center text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Tabs List */}
              <nav className="space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pb-1">
                  Security Modules
                </div>

                <NavTab
                  active={activeTab === "overview"}
                  onClick={() => { setActiveTab("overview"); setMobileNavOpen(false); }}
                  icon={<Shield className="h-4 w-4" />}
                  label="Overview"
                  badge={raidState !== "NORMAL" ? raidState : undefined}
                  badgeColor="red"
                />

                {isAdmin && (
                  <>
                    <NavTab
                      active={activeTab === "shields"}
                      onClick={() => { setActiveTab("shields"); setMobileNavOpen(false); }}
                      icon={<Sliders className="h-4 w-4" />}
                      label="Shields & Defenses"
                    />
                    <NavTab
                      active={activeTab === "thresholds"}
                      onClick={() => { setActiveTab("thresholds"); setMobileNavOpen(false); }}
                      icon={<Settings className="h-4 w-4" />}
                      label="Velocity Tuning"
                    />
                  </>
                )}

                {isStaff && (
                  <>
                    <NavTab
                      active={activeTab === "members"}
                      onClick={() => { setActiveTab("members"); setMobileNavOpen(false); }}
                      icon={<Users className="h-4 w-4" />}
                      label="Members & Infractions"
                      badge={members.length > 0 ? String(members.length) : undefined}
                      badgeColor="emerald"
                    />
                    <NavTab
                      active={activeTab === "moderation"}
                      onClick={() => { setActiveTab("moderation"); setMobileNavOpen(false); }}
                      icon={<FileText className="h-4 w-4" />}
                      label="Moderation Cases"
                      badge={data?.stats?.modCasesCount ? String(data.stats.modCasesCount) : undefined}
                    />
                  </>
                )}

                {isAdmin && (
                  <NavTab
                    active={activeTab === "automod"}
                    onClick={() => { setActiveTab("automod"); setMobileNavOpen(false); }}
                    icon={<AlertOctagon className="h-4 w-4" />}
                    label="AutoMod & Filters"
                    badge={data?.stats?.violationsCount ? `${data.stats.violationsCount} strikes` : undefined}
                    badgeColor="amber"
                  />
                )}

                {isStaff && (
                  <NavTab
                    active={activeTab === "quarantine"}
                    onClick={() => { setActiveTab("quarantine"); setMobileNavOpen(false); }}
                    icon={<ShieldX className="h-4 w-4" />}
                    label="Quarantine Roster"
                    badge={data?.stats?.jailedCount ? String(data.stats.jailedCount) : undefined}
                    badgeColor="red"
                  />
                )}

                {isAdmin && (
                  <>
                    <NavTab
                      active={activeTab === "whitelist"}
                      onClick={() => { setActiveTab("whitelist"); setMobileNavOpen(false); }}
                      icon={<CheckCircle2 className="h-4 w-4" />}
                      label="Security Whitelist"
                      badge={data?.stats?.whitelistCount ? String(data.stats.whitelistCount) : undefined}
                    />
                    <NavTab
                      active={activeTab === "channels"}
                      onClick={() => { setActiveTab("channels"); setMobileNavOpen(false); }}
                      icon={<Hash className="h-4 w-4" />}
                      label="Log Routing"
                    />
                  </>
                )}

                <NavTab
                  active={activeTab === "suggestions"}
                  onClick={() => { setActiveTab("suggestions"); setMobileNavOpen(false); }}
                  icon={<MessageSquare className="h-4 w-4" />}
                  label="Suggestions"
                  badge={data?.stats?.suggestionsCount ? String(data.stats.suggestionsCount) : undefined}
                />

                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 pt-3 pb-1">
                  Platform & Governance
                </div>

                {isStaff && (
                  <Link
                    href="/dashboard/applications"
                    onClick={() => setMobileNavOpen(false)}
                    className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
                  >
                    <div className="flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-violet-400" />
                      <span>Member Applications</span>
                    </div>
                    <span className="rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-extrabold text-violet-300 border border-violet-500/30">
                      Panel
                    </span>
                  </Link>
                )}

                <Link
                  href="/report"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
                >
                  <div className="flex items-center gap-2.5">
                    <LifeBuoy className="h-4 w-4 text-blue-400" />
                    <span>Recovery Desk</span>
                  </div>
                  <span className="text-[10px] text-blue-400 font-mono">#desk</span>
                </Link>

                <a
                  href="/rules"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
                >
                  <BookOpen className="h-4 w-4 text-brand-crimson" />
                  <span>Server Rules</span>
                </a>

                <a
                  href="/faq"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl text-slate-400 hover:text-white hover:bg-surface-hover transition-all"
                >
                  <HelpCircle className="h-4 w-4 text-amber-400" />
                  <span>Security FAQ</span>
                </a>

                <Link
                  href="/dashboard"
                  onClick={() => setMobileNavOpen(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-bold rounded-xl text-brand-red bg-brand-red/10 border border-brand-red/20 transition-all mt-2"
                >
                  <span>&larr; Multi-Bot Console</span>
                </Link>
              </nav>
            </div>

            {/* Mobile Drawer Bottom User Identity */}
            <div className="pt-4 border-t border-border/70 space-y-3">
              {currentUser && (
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-card p-2.5 shadow-sm">
                  <img
                    src={getUserAvatar(currentUser)}
                    alt={currentUser.username}
                    className="h-8 w-8 rounded-xl object-cover ring-1 ring-border shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">
                      {currentUser.id === "admin" ? "SyncInk Admin" : currentUser.global_name || currentUser.username}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {currentUser.role || "Verified Member"}
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    title="Log out"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-slate-400 hover:text-red-400 transition-colors"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --- MAIN DASHBOARD CONTENT --- */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
        {botSystem === "security" && (
          <>
            {/* Staff Operational Banner */}
            {isStaff && !isAdmin && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-violet-500/30 bg-violet-950/20 px-4 py-3 text-xs text-violet-300 backdrop-blur-md">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-violet-400" />
                  <div>
                    <p className="font-semibold text-white">SyncInk Staff Operational View</p>
                    <p className="text-slate-400 mt-0.5">
                      Authenticated with Staff privileges. You have access to Member Intelligence, Moderation Cases, Quarantine Roster, and Candidate Applications.
                    </p>
                  </div>
                </div>
                <Link
                  href="/dashboard/applications"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition-all shrink-0 shadow-sm self-start sm:self-auto"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Review Applications</span>
                </Link>
              </div>
            )}

        {/* ========================================================= */}
        {/* TAB 1: OVERVIEW & TELEMETRY */}
        {/* ========================================================= */}
        {activeTab === "overview" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* --- SERVER COMMUNITY TELEMETRY & PROFILE BAR --- */}
            <div className="glass-card rounded-2xl p-6 border border-border/80 bg-gradient-to-r from-surface-card via-[#0c101a] to-surface-card relative overflow-hidden shadow-2xl">
              <div className="absolute -right-16 -top-16 w-64 h-64 bg-brand-red/5 rounded-full blur-3xl pointer-events-none" />
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
                <div className="flex items-center gap-4">
                  <img
                    src={
                      data?.server?.icon
                        ? `https://cdn.discordapp.com/icons/${data.guildId || "1520457643842342912"}/${data.server.icon}.png?size=128`
                        : "https://cdn.discordapp.com/icons/1520457643842342912/ba66f3204080aec335d410249295408d.png?size=128"
                    }
                    alt={data?.server?.name || "Server Icon"}
                    className="h-16 w-16 rounded-2xl object-cover ring-2 ring-brand-red/30 shadow-lg shrink-0"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        "https://cdn.discordapp.com/icons/1520457643842342912/ba66f3204080aec335d410249295408d.png?size=128";
                    }}
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-xl font-black text-white tracking-tight">
                        {data?.server?.name || "SyncInk Support"}
                      </h1>
                      <img
                        src={DISCORD_CUSTOM_EMOJIS.verified.url}
                        alt="Verified Server"
                        title="Official Verified Discord Guild"
                        className="w-5 h-5 object-contain shrink-0"
                      />
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        24/7 Shield Armed
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-2 flex-wrap">
                      <span>Official SyncInk Support & Community Headquarters</span>
                      <span className="text-slate-600">•</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        Guild ID: {data?.guildId && data.guildId !== "1520461877073674392" ? data.guildId : "1520457643842342912"}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Live Server Stats Pills */}
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-surface/80 px-4 py-2.5 shadow-sm">
                    <Users className="h-4 w-4 text-cyan-400 shrink-0" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400 leading-tight">Total Members</div>
                      <div className="text-sm font-extrabold text-white font-mono leading-tight">
                        {(data?.server?.approximate_member_count || (members.length > 0 ? members.length : 12)).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-surface/80 px-4 py-2.5 shadow-sm">
                    <div className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-glow-green animate-pulse shrink-0" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400 leading-tight">Online Presences</div>
                      <div className="text-sm font-extrabold text-emerald-300 font-mono leading-tight">
                        {(data?.server?.approximate_presence_count || 6).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 rounded-xl border border-pink-500/30 bg-pink-950/20 px-4 py-2.5 shadow-sm">
                    <img
                      src={DISCORD_CUSTOM_EMOJIS.booster.url}
                      alt="Booster"
                      className="h-4 w-4 object-contain shrink-0"
                    />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-pink-300 leading-tight">Boost Status</div>
                      <div className="text-sm font-extrabold text-pink-200 font-mono leading-tight">
                        Tier {data?.server?.premium_tier || 0} ({data?.server?.premium_subscription_count || 0} Boosts)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Emergency Panic Lockdown Banner - Restricted strictly to Administrators */}
            {isAdmin ? (
              <div
                className={`glass-card rounded-2xl p-5 border transition-all ${
                  isLockdown
                    ? "border-red-500/80 bg-red-950/40 pulse-lockdown shadow-red-950/50"
                    : "border-border/80 bg-surface-card/60"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                        isLockdown
                          ? "border-red-500 bg-red-500/20 text-red-400"
                          : "border-border bg-surface text-slate-400"
                      }`}
                    >
                      {isLockdown ? (
                        <Lock className="h-6 w-6 animate-bounce" />
                      ) : (
                        <ShieldAlert className="h-6 w-6 text-brand-red" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-white tracking-tight">
                          {isLockdown
                            ? "🚨 EMERGENCY LOCKDOWN ACTIVATED"
                            : "Server Threat Level & Panic Shield"}
                        </h2>
                        <span
                          className={`rounded-md px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider ${
                            raidState === "LOCKDOWN"
                              ? "bg-red-500/25 text-red-400 border border-red-500/50"
                              : raidState === "ALERT"
                              ? "bg-orange-500/25 text-orange-400 border border-orange-500/50"
                              : raidState === "WATCH"
                              ? "bg-amber-500/25 text-amber-400 border border-amber-500/50"
                              : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                          }`}
                        >
                          STATUS: {raidState}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        {isLockdown
                          ? "Quarantine gate active. All incoming joins are quarantined or blocked. Security shields maxed."
                          : "Instant master kill-switch to isolate the guild and halt ongoing raids or mass exploitation."}
                      </p>
                    </div>
                  </div>

                  {isOwner ? (
                    <button
                      onClick={handleEmergencyLockdown}
                      disabled={actionLoading === "lockdown"}
                      className={`flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-wider transition-all shadow-lg active:scale-98 disabled:opacity-50 ${
                        isLockdown
                          ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/50"
                          : "bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white shadow-glow"
                      }`}
                    >
                      {isLockdown ? (
                        <>
                          <Unlock className="h-4 w-4" />
                          <span>Lift Panic Lockdown</span>
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          <span>Trigger Panic Lockdown</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div
                      title="Emergency Panic Lockdown can only be initiated or lifted by the Server Owner."
                      className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-xs font-bold text-amber-300 select-none cursor-not-allowed shadow-inner"
                    >
                      <Lock className="h-4 w-4 text-amber-400 shrink-0" />
                      <span>Restricted to Server Owner 👑</span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Public / Member Community Shield Protection Banner (NO PANIC BUTTON) */
              <div className="glass-card rounded-2xl p-5 border border-emerald-500/30 bg-surface-card/60 backdrop-blur-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start sm:items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                      <ShieldCheck className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-white tracking-tight">
                          SyncInk Shield Protection Status
                        </h2>
                        <span className="rounded-md px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                          STATUS: {raidState === "LOCKDOWN" ? "LOCKDOWN" : "SHIELDED"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Real-time proactive shield is safeguarding the official SyncInk Support Server against raids, malicious links, and unauthorized exploits.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/rules"
                      className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition-all"
                    >
                      <BookOpen className="h-4 w-4 text-brand-crimson" />
                      <span>Server Rules</span>
                    </Link>
                    <Link
                      href="/faq"
                      className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition-all"
                    >
                      <HelpCircle className="h-4 w-4 text-amber-400" />
                      <span>FAQ & Help</span>
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* 4 Telemetry Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                icon={<ShieldCheck className="h-6 w-6 text-emerald-400" />}
                title="Active Defense"
                value="ONLINE"
                subtitle="Anti-Nuke & Anti-Raid Armed"
                badge="100% OPERATIONAL"
                badgeColor="emerald"
              />
              <MetricCard
                icon={<AlertTriangle className="h-6 w-6 text-red-400" />}
                title="Security Incidents"
                value={String(data?.stats?.incidentCount || 0)}
                subtitle="Forensic Audit Records"
                badge="LIVE AUDIT"
                badgeColor="red"
              />
              <MetricCard
                icon={<Users className="h-6 w-6 text-amber-400" />}
                title="Quarantined Inmates"
                value={String(data?.stats?.jailedCount || 0)}
                subtitle="Serving Active Isolation"
                badge="ISOLATED"
                badgeColor="amber"
              />
              <MetricCard
                icon={<FileText className="h-6 w-6 text-cyan-400" />}
                title="Total Mod Cases"
                value={String(data?.stats?.modCasesCount || 0)}
                subtitle="Enforced Server Sanctions"
                badge="SANCTIONS"
                badgeColor="cyan"
              />
            </div>

            {/* Secondary Telemetry Quick-Bar */}
            {isAdmin ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">AutoMod Rules:</span>
                  <span className="font-mono text-sm font-bold text-white">
                    {data?.stats?.blacklistCount || 0}
                  </span>
                </div>
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">24h Strike Violations:</span>
                  <span className="font-mono text-sm font-bold text-amber-400">
                    {data?.stats?.violationsCount || 0}
                  </span>
                </div>
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Whitelist Exemptions:</span>
                  <span className="font-mono text-sm font-bold text-emerald-400">
                    {data?.stats?.whitelistCount || 0}
                  </span>
                </div>
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Community Suggestions:</span>
                  <span className="font-mono text-sm font-bold text-cyan-400">
                    {data?.stats?.suggestionsCount || 0}
                  </span>
                </div>
                <Link
                  href="/dashboard/applications"
                  className="glass-card rounded-xl p-3.5 border border-violet-500/30 hover:border-violet-500/60 bg-violet-950/20 hover:bg-violet-950/40 flex items-center justify-between group transition-all col-span-2 sm:col-span-1 shadow-sm"
                >
                  <span className="text-xs text-violet-300 font-bold group-hover:text-white transition-colors flex items-center gap-1.5 whitespace-nowrap min-w-0">
                    <FileText className="w-3.5 h-3.5 text-violet-400" />
                    <span>Applications</span>
                  </span>
                  <span className="font-mono text-[11px] font-bold text-violet-300 bg-violet-500/20 px-2 py-0.5 rounded-md border border-violet-500/30 whitespace-nowrap shrink-0">
                    Console →
                  </span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Server Members:</span>
                  <span className="font-mono text-sm font-bold text-white">
                    {(data?.server?.approximate_member_count || members.length || 0).toLocaleString()}
                  </span>
                </div>
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Online Users:</span>
                  <span className="font-mono text-sm font-bold text-emerald-400">
                    {(data?.server?.approximate_presence_count || 0).toLocaleString()}
                  </span>
                </div>
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Server Boosts:</span>
                  <span className="font-mono text-sm font-bold text-pink-400 flex items-center gap-1">
                    <img src={DISCORD_CUSTOM_EMOJIS.booster.url} alt="Boost" className="w-3.5 h-3.5 object-contain" />
                    Tier {data?.server?.premium_tier || 0}
                  </span>
                </div>
                <div className="glass-card rounded-xl p-3.5 border border-border/80 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Community Suggestions:</span>
                  <span className="font-mono text-sm font-bold text-cyan-400">
                    {data?.stats?.suggestionsCount || 0}
                  </span>
                </div>
              </div>
            )}

            {/* Forensic Incident Audit Stream (Staff Only) */}
            {isStaff ? (
              <div className="glass-card rounded-2xl border border-border overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border bg-surface/50 px-6 py-4">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Radio className="h-4 w-4 text-brand-red animate-pulse" />
                      Forensic Security Incident Stream
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Real-time timeline of intercepted attacks, anti-nuke triggers, and auto-moderation actions.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Search incidents..."
                        value={incidentSearch}
                        onChange={(e) => setIncidentSearch(e.target.value)}
                        className="rounded-xl border border-border bg-surface pl-8 pr-3 py-1.5 text-xs text-white outline-none focus:border-brand-red w-44"
                      />
                    </div>
                    {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`/api/security/export?format=csv&type=incidents`}
                        download
                        className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
                        title="Download CSV Audit Report"
                      >
                        <Download className="h-3.5 w-3.5 text-slate-400" />
                        <span>CSV</span>
                      </a>
                      <a
                        href={`/api/security/export?format=json&type=incidents`}
                        download
                        className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
                        title="Download JSON Audit Report"
                      >
                        <Download className="h-3.5 w-3.5 text-slate-400" />
                        <span>JSON</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {filteredIncidents.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border">
                      <tr>
                        <th className="py-3 px-4">Date / Time</th>
                        <th className="py-3 px-4">Module</th>
                        <th className="py-3 px-4">Target / Actor</th>
                        <th className="py-3 px-4">Action Taken</th>
                        <th className="py-3 px-4">Severity</th>
                        <th className="py-3 px-4">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredIncidents.map((inc) => (
                        <tr key={inc.id} className="hover:bg-surface/40 transition-colors">
                          <td className="py-3 px-4 font-mono text-slate-400 whitespace-nowrap">
                            <div>
                              {new Date(inc.created_at).toLocaleDateString([], {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </div>
                            <div className="text-slate-500">
                              {new Date(inc.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                                second: "2-digit",
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-white">{inc.module}</td>
                          <td className="py-3 px-4 text-slate-300">
                            {inc.user_id === "0" ? (
                              "Console / System"
                            ) : (
                              <>
                                <div className="font-semibold text-white">
                                  {members.find((m) => m.id === inc.user_id)?.global_name ||
                                    members.find((m) => m.id === inc.user_id)?.username ||
                                    "Discord member"}
                                </div>
                                <div className="font-mono text-[10px] text-slate-500">
                                  Discord ID: {inc.user_id}
                                </div>
                              </>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="rounded-md bg-surface px-2 py-0.5 font-semibold text-white border border-border">
                              {inc.action_taken}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`rounded px-2 py-0.5 font-extrabold uppercase text-[10px] ${
                                inc.severity === "CRITICAL"
                                  ? "bg-red-500/20 text-red-400 border border-red-500/40"
                                  : inc.severity === "HIGH"
                                  ? "bg-orange-500/20 text-orange-400 border border-orange-500/40"
                                  : inc.severity === "MEDIUM"
                                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                                  : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                              }`}
                            >
                              {inc.severity}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400 max-w-sm truncate" title={inc.details}>
                            {inc.details || "No extra metadata."}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">
                  <ShieldCheck className="h-10 w-10 mx-auto mb-2 text-slate-600" />
                  <p className="text-sm">No incidents match the active search criteria. All quiet.</p>
                </div>
              )}
            </div>
            ) : (
              /* Community Safety & Protection Highlights Grid (Normal Members) */
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      Active Community Safeguards & Protections
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      How SyncInk Support Bot keeps this server clean, safe, and protected around the clock.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="glass-card rounded-2xl p-5 border border-border/80 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center text-blue-400">
                      <Shield className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-bold text-white">Autonomous Raid Suppression</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Continuous join rate monitoring and rapid quarantine shield stop mass account raids and bot invasions before members are disturbed.
                    </p>
                  </div>

                  <div className="glass-card rounded-2xl p-5 border border-border/80 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                      <AlertOctagon className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-bold text-white">Zero-Trust Phishing & Scam Filter</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Real-time link scanning catches fake Discord Nitro gifts, credential harvesters, and malicious redirects instantly.
                    </p>
                  </div>

                  <div className="glass-card rounded-2xl p-5 border border-border/80 space-y-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <h4 className="text-sm font-bold text-white">Suggestions & Community Voice</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Share ideas for new features, bots, or server enhancements directly in the Suggestions tab, and upvote favorite community concepts.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: SHIELDS & DEFENSE MODULES */}
        {/* ========================================================= */}
        {activeTab === "shields" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sliders className="h-5 w-5 text-brand-red" />
                  Modular Defense Shields
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time security gates. Toggling shifts live bot protection within seconds.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <ModuleCard
                title="Anti-Nuke Protection"
                description="Intercepts rogue administrator mass kicks, bans, channel wipes, and role destructions."
                enabled={Boolean(data?.settings?.anti_nuke_enabled ?? true)}
                loading={actionLoading === "anti_nuke_enabled"}
                onToggle={() =>
                  handleToggle("anti_nuke_enabled", Boolean(data?.settings?.anti_nuke_enabled ?? true))
                }
                badge="CRITICAL GATE"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Anti-Raid Engine"
                description="Monitors member join velocity, blocks mass user bursts, and isolates suspicious throwaway accounts."
                enabled={Boolean(data?.settings?.anti_raid_enabled ?? true)}
                loading={actionLoading === "anti_raid_enabled"}
                onToggle={() =>
                  handleToggle("anti_raid_enabled", Boolean(data?.settings?.anti_raid_enabled ?? true))
                }
                badge="VELOCITY CONTROL"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Automated Anti-Spam"
                description="Message rate limiting, duplicate spam suppression, and rolling 24-hour progressive timeouts."
                enabled={Boolean(data?.settings?.automod_enabled ?? false)}
                loading={actionLoading === "automod_enabled"}
                onToggle={() =>
                  handleToggle("automod_enabled", Boolean(data?.settings?.automod_enabled ?? false))
                }
                badge="MESSAGE DEFENSE"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Phishing & Scam Guard"
                description="Deep regex & homoglyph scanner catching fake Nitro links, Steam scams, and credential harvesters."
                enabled={Boolean(data?.settings?.anti_phishing_enabled ?? true)}
                loading={actionLoading === "anti_phishing_enabled"}
                onToggle={() =>
                  handleToggle(
                    "anti_phishing_enabled",
                    Boolean(data?.settings?.anti_phishing_enabled ?? true)
                  )
                }
                badge="LINK RADAR"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Mass Mention Guard"
                description="Blocks unauthorized @everyone, @here, and burst member ping flooding."
                enabled={Boolean(data?.settings?.mention_guard_enabled ?? true)}
                loading={actionLoading === "mention_guard_enabled"}
                onToggle={() =>
                  handleToggle(
                    "mention_guard_enabled",
                    Boolean(data?.settings?.mention_guard_enabled ?? true)
                  )
                }
                badge="PING DEFENSE"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Smart Content Filter"
                description="De-obfuscates text against leetspeak, zalgo spacing, and unicode homoglyph bypasses."
                enabled={Boolean(data?.settings?.content_filter_enabled ?? true)}
                loading={actionLoading === "content_filter_enabled"}
                onToggle={() =>
                  handleToggle(
                    "content_filter_enabled",
                    Boolean(data?.settings?.content_filter_enabled ?? true)
                  )
                }
                badge="DE-OBFUSCATION"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Mass Bot Protection"
                description="Quarantines unverified OAuth bot additions and rogue webhook floods."
                enabled={Boolean(data?.settings?.mass_bot_protection_enabled ?? true)}
                loading={actionLoading === "mass_bot_protection_enabled"}
                onToggle={() =>
                  handleToggle(
                    "mass_bot_protection_enabled",
                    Boolean(data?.settings?.mass_bot_protection_enabled ?? true)
                  )
                }
                badge="BOT BARRIER"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Ghost Ping Detection"
                description="Detects and logs stealth mentions that are immediately deleted by trolls."
                enabled={Boolean(data?.settings?.ghost_ping_detection_enabled ?? true)}
                loading={actionLoading === "ghost_ping_detection_enabled"}
                onToggle={() =>
                  handleToggle(
                    "ghost_ping_detection_enabled",
                    Boolean(data?.settings?.ghost_ping_detection_enabled ?? true)
                  )
                }
                badge="STEALTH AUDIT"
                canEdit={canEdit}
              />
              <ModuleCard
                title="Verification Gate"
                description="Enforces interactive captcha or button verification before members acquire default roles."
                enabled={Boolean(data?.settings?.verification_enabled ?? false)}
                loading={actionLoading === "verification_enabled"}
                onToggle={() =>
                  handleToggle(
                    "verification_enabled",
                    Boolean(data?.settings?.verification_enabled ?? false)
                  )
                }
                badge="GATEWAY"
                canEdit={canEdit}
              />
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: VELOCITY & THRESHOLDS TUNING */}
        {/* ========================================================= */}
        {activeTab === "thresholds" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="glass-card rounded-2xl p-6 border border-border">
              <div className="mb-6">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Settings className="h-5 w-5 text-brand-red" />
                  Velocity & Sensitivity Thresholds
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Adjust trigger tolerances before automated moderation, timeouts, or quarantines activate.
                </p>
              </div>

              <form onSubmit={handleSaveThresholds} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {/* Spam Limit Slider */}
                  <div className="glass-panel p-4 rounded-xl border border-border/80 space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-slate-200">Spam Message Limit</label>
                      <span className="font-mono text-xs font-bold text-brand-red bg-brand-red/10 px-2 py-0.5 rounded border border-brand-red/30">
                        {spamLimit} msgs / 10s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="30"
                      value={spamLimit}
                      onChange={(e) => setSpamLimit(e.target.value)}
                      disabled={!canEdit}
                      className="w-full accent-brand-red cursor-pointer disabled:opacity-50"
                    />
                    <p className="text-[11px] text-slate-500">
                      Users sending more than this limit in 10s receive automatic strike & timeout.
                    </p>
                  </div>

                  {/* Mass Mention Limit Slider */}
                  <div className="glass-panel p-4 rounded-xl border border-border/80 space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-slate-200">Mass Mention Limit</label>
                      <span className="font-mono text-xs font-bold text-brand-red bg-brand-red/10 px-2 py-0.5 rounded border border-brand-red/30">
                        {mentionLimit} pings
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="20"
                      value={mentionLimit}
                      onChange={(e) => setMentionLimit(e.target.value)}
                      disabled={!canEdit}
                      className="w-full accent-brand-red cursor-pointer disabled:opacity-50"
                    />
                    <p className="text-[11px] text-slate-500">
                      Messages containing more pings than this are purged with instant mute.
                    </p>
                  </div>

                  {/* Anti-Raid Burst Limit Slider */}
                  <div className="glass-panel p-4 rounded-xl border border-border/80 space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-slate-200">Anti-Raid Join Burst</label>
                      <span className="font-mono text-xs font-bold text-brand-red bg-brand-red/10 px-2 py-0.5 rounded border border-brand-red/30">
                        {raidLimit} joins / 10s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="40"
                      value={raidLimit}
                      onChange={(e) => setRaidLimit(e.target.value)}
                      disabled={!canEdit}
                      className="w-full accent-brand-red cursor-pointer disabled:opacity-50"
                    />
                    <p className="text-[11px] text-slate-500">
                      Elevates server threat status to ALERT and gates all joining accounts.
                    </p>
                  </div>

                  {/* Anti-Nuke Action Limit Slider */}
                  <div className="glass-panel p-4 rounded-xl border border-border/80 space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-xs font-bold text-slate-200">Anti-Nuke Rogue Limit</label>
                      <span className="font-mono text-xs font-bold text-brand-red bg-brand-red/10 px-2 py-0.5 rounded border border-brand-red/30">
                        {nukeLimit} actions / 10s
                      </span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="15"
                      value={nukeLimit}
                      onChange={(e) => setNukeLimit(e.target.value)}
                      disabled={!canEdit}
                      className="w-full accent-brand-red cursor-pointer disabled:opacity-50"
                    />
                    <p className="text-[11px] text-slate-500">
                      Rogue moderators performing actions above this threshold are quarantined.
                    </p>
                  </div>
                </div>

                {canEdit && (
                  <div className="flex justify-end pt-3">
                    <button
                      type="submit"
                      disabled={actionLoading === "thresholds"}
                      className="flex items-center gap-2 rounded-xl bg-brand-red hover:bg-brand-crimson px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-glow transition-all active:scale-98 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {actionLoading === "thresholds" ? "Saving..." : "Save & Sync Thresholds"}
                      </span>
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: MEMBERS & INFRACTIONS (STAFF MEMBER INTELLIGENCE) */}
        {/* ========================================================= */}
        {activeTab === "members" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Header / Summary Matrix */}
            <div className="glass-card rounded-2xl p-6 border border-border">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <Users className="h-5 w-5 text-brand-red" />
                    Server Member Intelligence & Infraction Records
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Complete server member directory with real-time infraction analytics, active timeouts, quarantine isolations, and role hierarchy.
                  </p>
                </div>

                <button
                  onClick={() => fetchMembers()}
                  disabled={membersLoading}
                  className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-slate-300 hover:text-white hover:border-slate-500 transition-colors shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`h-4 w-4 text-emerald-400 ${membersLoading ? "animate-spin" : ""}`} />
                  <span>Refresh Intelligence</span>
                </button>
              </div>

              {/* Status Chips Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="glass-panel p-3 rounded-xl border border-border/80 flex flex-col justify-between">
                  <span className="text-[11px] text-slate-400">Total Roster</span>
                  <span className="text-base font-extrabold text-white font-mono mt-1">
                    {members.length}
                  </span>
                </div>
                <div className="glass-panel p-3 rounded-xl border border-border/80 flex flex-col justify-between">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <img src={DISCORD_CUSTOM_EMOJIS.verified.url} alt="Verified" className="w-3.5 h-3.5 object-contain" />
                    Verified
                  </span>
                  <span className="text-base font-extrabold text-emerald-400 font-mono mt-1">
                    {members.filter((m) => m.isVerified).length}
                  </span>
                </div>
                <div className="glass-panel p-3 rounded-xl border border-border/80 flex flex-col justify-between">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <img src={DISCORD_CUSTOM_EMOJIS.booster.url} alt="Booster" className="w-3.5 h-3.5 object-contain" />
                    Boosters
                  </span>
                  <span className="text-base font-extrabold text-pink-400 font-mono mt-1">
                    {members.filter((m) => m.isBooster).length}
                  </span>
                </div>
                <div className="glass-panel p-3 rounded-xl border border-red-500/30 bg-red-950/10 flex flex-col justify-between">
                  <span className="text-[11px] text-red-300 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-red-400" />
                    Active Jailed
                  </span>
                  <span className="text-base font-extrabold text-red-400 font-mono mt-1">
                    {members.filter((m) => m.isJailed).length}
                  </span>
                </div>
                <div className="glass-panel p-3 rounded-xl border border-amber-500/30 bg-amber-950/10 flex flex-col justify-between">
                  <span className="text-[11px] text-amber-300 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    Active Timed Out
                  </span>
                  <span className="text-base font-extrabold text-amber-400 font-mono mt-1">
                    {members.filter((m) => m.isTimedOut).length}
                  </span>
                </div>
                <div className="glass-panel p-3 rounded-xl border border-cyan-500/30 bg-cyan-950/10 flex flex-col justify-between">
                  <span className="text-[11px] text-cyan-300 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-cyan-400" />
                    With Infractions
                  </span>
                  <span className="text-base font-extrabold text-cyan-400 font-mono mt-1">
                    {members.filter((m) => (m.infractions?.total || 0) > 0).length}
                  </span>
                </div>
              </div>
            </div>

            {/* Roster Directory Table */}
            <div className="glass-card rounded-2xl border border-border overflow-hidden">
              {/* Search & Role Filter Tabs */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border bg-surface/50 px-6 py-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by username, global name, or Discord user ID..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface pl-10 pr-4 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-brand-red transition-colors"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: "ALL", label: "All Members" },
                    { id: "STAFF", label: "Staff Team" },
                    { id: "DEV", label: "Developers" },
                    { id: "VERIFIED", label: "Verified" },
                    { id: "BOOSTER", label: "Boosters" },
                    { id: "JAILED", label: "Jailed" },
                    { id: "TIMEOUT", label: "Timed Out" },
                    { id: "INFRACTIONS", label: "Sanctioned" },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      onClick={() => setMemberRoleFilter(filter.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        memberRoleFilter === filter.id
                          ? "bg-brand-red text-white shadow-sm"
                          : "bg-surface text-slate-400 hover:text-white border border-border"
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>

              {membersLoading && members.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-red border-t-transparent mx-auto mb-3" />
                  <p className="text-xs font-mono">LOADING MEMBER INTELLIGENCE DIRECTORY...</p>
                </div>
              ) : filteredMembers.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border">
                      <tr>
                        <th className="py-3 px-4">Member Identity</th>
                        <th className="py-3 px-4">Discord ID</th>
                        <th className="py-3 px-4">Security Status</th>
                        <th className="py-3 px-4 text-center">Warnings</th>
                        <th className="py-3 px-4 text-center">Timeouts</th>
                        <th className="py-3 px-4 text-center">Jails</th>
                        <th className="py-3 px-4 text-center">Total Infractions</th>
                        <th className="py-3 px-4 text-right">Intelligence Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredMembers.map((m) => (
                        <tr key={m.id} className="hover:bg-surface/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              {m.avatar ? (
                                <img
                                  src={`https://cdn.discordapp.com/avatars/${m.id}/${m.avatar}.png?size=64`}
                                  alt={m.username}
                                  className="h-8 w-8 rounded-full object-cover ring-1 ring-border shrink-0"
                                />
                              ) : (
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#5865F2] text-xs font-bold text-white">
                                  {(m.global_name || m.username || "U").charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-white text-xs truncate">
                                    {m.global_name || m.username}
                                  </span>
                                  {m.isVerified && (
                                    <img
                                      src={DISCORD_CUSTOM_EMOJIS.verified.url}
                                      alt="Verified"
                                      title="Verified Member"
                                      className="w-3.5 h-3.5 object-contain shrink-0"
                                    />
                                  )}
                                  {/* Custom Role Badges */}
                                  {m.isAdmin && (
                                    <img
                                      src={DISCORD_CUSTOM_EMOJIS.admin.url}
                                      alt="Support Manager"
                                      title="Support Manager / Admin"
                                      className="w-3.5 h-3.5 object-contain shrink-0"
                                    />
                                  )}
                                  {m.isStaff && !m.isAdmin && (
                                    <img
                                      src={DISCORD_CUSTOM_EMOJIS.staff.url}
                                      alt="Staff"
                                      title="Staff Claimer"
                                      className="w-3.5 h-3.5 object-contain shrink-0"
                                    />
                                  )}
                                  {m.isDeveloper && (
                                    <img
                                      src={DISCORD_CUSTOM_EMOJIS.developer.url}
                                      alt="Developer"
                                      title="SyncInk Developer"
                                      className="w-3.5 h-3.5 object-contain shrink-0"
                                    />
                                  )}
                                  {m.isBooster && (
                                    <img
                                      src={DISCORD_CUSTOM_EMOJIS.booster.url}
                                      alt="Booster"
                                      title="Server Booster"
                                      className="w-3.5 h-3.5 object-contain shrink-0"
                                    />
                                  )}
                                </div>
                                <span className="font-mono text-[11px] text-slate-500">
                                  @{m.username}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                            {m.id}
                          </td>
                          <td className="py-3 px-4">
                            {m.isJailed ? (
                              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase bg-red-500/20 text-red-400 border border-red-500/40 animate-pulse">
                                <Lock className="h-3 w-3" />
                                Jailed
                              </span>
                            ) : m.isTimedOut ? (
                              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase bg-amber-500/20 text-amber-400 border border-amber-500/40">
                                <Clock className="h-3 w-3" />
                                Timed Out
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20">
                                <CheckCircle2 className="h-3 w-3" />
                                Clean
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                (m.infractions?.warnings || 0) > 0
                                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                  : "text-slate-500"
                              }`}
                            >
                              {m.infractions?.warnings || 0}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                (m.infractions?.timeouts || 0) > 0
                                  ? "bg-orange-500/20 text-orange-300 border border-orange-500/30"
                                  : "text-slate-500"
                              }`}
                            >
                              {m.infractions?.timeouts || 0}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
                                (m.infractions?.jails || 0) > 0
                                  ? "bg-red-500/20 text-red-300 border border-red-500/30"
                                  : "text-slate-500"
                              }`}
                            >
                              {m.infractions?.jails || 0}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full ${
                                (m.infractions?.total || 0) > 0
                                  ? "bg-brand-red/20 text-brand-red border border-brand-red/40"
                                  : "text-slate-500 bg-surface border border-border"
                              }`}
                            >
                              {m.infractions?.total || 0}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => setSelectedMemberId(m.id)}
                              className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white hover:border-brand-red/50 hover:bg-brand-red/10 transition-all inline-flex items-center gap-1.5"
                            >
                              <Eye className="h-3.5 w-3.5 text-brand-red" />
                              <span>Inspect Intel</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-16 text-slate-500">
                  <Users className="h-10 w-10 mx-auto mb-2 text-slate-600" />
                  <p className="text-sm font-semibold text-slate-400">No server members match your search or filter.</p>
                  <p className="text-xs text-slate-500 mt-1">Try modifying your search query or reset the filter.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: MODERATION CENTER */}
        {/* ========================================================= */}
        {activeTab === "moderation" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Quick Dispatch Bar */}
            {canEdit && (
              <div className="glass-card rounded-2xl p-5 border border-border">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-brand-red" />
                  Issue Moderation Action / Log Case
                </h3>
                <form onSubmit={handleCreateModCase} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      User ID / Mention
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 123456789012345678"
                      value={newModUserId}
                      onChange={(e) => setNewModUserId(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Action Type
                    </label>
                    <select
                      value={newModAction}
                      onChange={(e) => setNewModAction(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    >
                      <option value="WARN">WARN</option>
                      <option value="TIMEOUT">TIMEOUT / MUTE</option>
                      <option value="KICK">KICK</option>
                      <option value="BAN">BAN</option>
                      <option value="JAIL">QUARANTINE JAIL</option>
                      <option value="UNBAN">UNBAN</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Reason / Reference
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Malicious links, spamming..."
                      value={newModReason}
                      onChange={(e) => setNewModReason(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-brand-red hover:bg-brand-crimson text-white py-2 text-xs font-bold uppercase tracking-wider transition-all shadow-glow"
                    >
                      Dispatch Sanction
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Cases Table */}
            <div className="glass-card rounded-2xl border border-border overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border bg-surface/50 px-6 py-4">
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <FileText className="h-4 w-4 text-cyan-400" />
                      Server Punishment Ledger ({modCases.length})
                    </h3>
                    <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/70 border border-emerald-600/50 text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                      <span>Live Sync (Second-to-Second)</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Immutable history of all disciplinary actions, bans, and sanctions synchronized second-to-second.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      fetchModeration();
                      showToast("info", "Synchronized", "Refreshed moderation records directly from PostgreSQL.");
                    }}
                    className="flex items-center gap-1.5 rounded-xl border border-emerald-800/40 bg-emerald-950/30 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:text-white hover:bg-emerald-900/40 transition-colors"
                    title="Instant Refresh"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Sync Now</span>
                  </button>

                  {/* Action Filters */}
                  {["ALL", "BAN", "KICK", "TIMEOUT", "WARN", "JAIL"].map((act) => (
                    <button
                      key={act}
                      onClick={() => setModFilter(act)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        modFilter === act
                          ? "bg-brand-red text-white shadow-sm"
                          : "bg-surface text-slate-400 hover:text-white border border-border"
                      }`}
                    >
                      {act}
                    </button>
                  ))}

                  {canEdit && (
                    <a
                      href="/api/security/export?format=csv&type=cases"
                      download
                      className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                      title="Export Cases CSV"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export CSV</span>
                    </a>
                  )}
                </div>
              </div>

              {modCases.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border">
                      <tr>
                        <th className="py-3 px-4">Case #</th>
                        <th className="py-3 px-4">Target User</th>
                        <th className="py-3 px-4">Action</th>
                        <th className="py-3 px-4">Moderator</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Date</th>
                        {canEdit && <th className="py-3 px-4 text-right">Pardon</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {modCases.map((c) => (
                        <tr key={c.case_id} className="hover:bg-surface/40 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-white">#{c.case_id}</td>
                          <td className="py-3 px-4 font-mono text-slate-200">{c.user_id}</td>
                          <td className="py-3 px-4">
                            <span
                              className={`rounded px-2 py-0.5 font-extrabold uppercase text-[10px] ${
                                c.action === "BAN"
                                  ? "bg-red-500/20 text-red-400 border border-red-500/40"
                                  : c.action === "KICK"
                                  ? "bg-orange-500/20 text-orange-400 border border-orange-500/40"
                                  : c.action === "TIMEOUT"
                                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                                  : "bg-blue-500/20 text-blue-400 border border-blue-500/40"
                              }`}
                            >
                              {c.action}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-400">
                            {c.mod_id === "0" ? "System" : c.mod_id}
                          </td>
                          <td className="py-3 px-4 text-slate-300 max-w-xs truncate" title={c.reason}>
                            {c.reason || "No reason provided"}
                          </td>
                          <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                            {new Date(c.created_at).toLocaleString()}
                          </td>
                          {canEdit && (
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => handleDeleteModCase(c.case_id)}
                                className="text-slate-400 hover:text-red-400 p-1 rounded hover:bg-red-500/10 transition-colors"
                                title="Pardon / Delete Case"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">
                  <FileText className="h-10 w-10 mx-auto mb-2 text-slate-600" />
                  <p className="text-sm">No moderation cases recorded.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: AUTOMOD & CONTENT FILTERS */}
        {/* ========================================================= */}
        {activeTab === "automod" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Add Pattern Form */}
            {canEdit && (
              <div className="glass-card rounded-2xl p-5 border border-border">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <Plus className="h-4 w-4 text-brand-red" />
                  Add Blacklist Word / Regex / Pattern
                </h3>
                <form onSubmit={handleAddBlacklist} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Pattern / Keyword / Regex
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. discord.gg/*, free nitro, badword"
                      value={newBlacklistPattern}
                      onChange={(e) => setNewBlacklistPattern(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Match Type
                    </label>
                    <select
                      value={newBlacklistType}
                      onChange={(e) => setNewBlacklistType(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    >
                      <option value="contains">Contains Word</option>
                      <option value="exact">Exact Match</option>
                      <option value="regex">Regular Expression</option>
                      <option value="wildcard">Wildcard (*)</option>
                      <option value="invite">Discord Invite</option>
                      <option value="link">Unauthorized Link</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Severity & Points
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={newBlacklistSeverity}
                        onChange={(e) => setNewBlacklistSeverity(e.target.value)}
                        className="w-2/3 rounded-xl border border-border bg-surface px-2 py-2 text-xs text-white outline-none focus:border-brand-red"
                      >
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </select>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={newBlacklistPoints}
                        onChange={(e) => setNewBlacklistPoints(e.target.value)}
                        className="w-1/3 rounded-xl border border-border bg-surface px-2 py-2 text-xs text-white outline-none focus:border-brand-red text-center"
                        title="Strike points"
                      />
                    </div>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-brand-red hover:bg-brand-crimson text-white py-2 text-xs font-bold uppercase tracking-wider transition-all shadow-glow"
                    >
                      Add Filter Rule
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Blacklist Patterns Table */}
              <div className="glass-card rounded-2xl border border-border overflow-hidden">
                <div className="border-b border-border bg-surface/50 px-6 py-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-brand-red" />
                    Blacklist Pattern Rules ({blacklist.length})
                  </h3>
                </div>
                {blacklist.length > 0 ? (
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border sticky top-0">
                        <tr>
                          <th className="py-3 px-4">Pattern</th>
                          <th className="py-3 px-4">Type</th>
                          <th className="py-3 px-4">Severity</th>
                          {canEdit && <th className="py-3 px-4 text-right">Delete</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {blacklist.map((item) => (
                          <tr key={item.id} className="hover:bg-surface/40 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-white">{item.pattern}</td>
                            <td className="py-3 px-4">
                              <span className="rounded bg-surface px-2 py-0.5 text-[10px] font-semibold border border-border text-slate-300">
                                {item.match_type}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  item.severity === "CRITICAL"
                                    ? "bg-red-500/20 text-red-400"
                                    : item.severity === "HIGH"
                                    ? "bg-orange-500/20 text-orange-400"
                                    : "bg-amber-500/20 text-amber-400"
                                }`}
                              >
                                {item.severity} ({item.points} pts)
                              </span>
                            </td>
                            {canEdit && (
                              <td className="py-3 px-4 text-right">
                                <button
                                  onClick={() => handleDeleteBlacklist(item.id)}
                                  className="text-slate-400 hover:text-red-400 p-1 rounded hover:bg-red-500/10 transition-colors"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-10 text-slate-500">
                    <p className="text-xs">No active content blacklist rules.</p>
                  </div>
                )}
              </div>

              {/* Rolling 24h Violations */}
              <div className="glass-card rounded-2xl border border-border overflow-hidden">
                <div className="border-b border-border bg-surface/50 px-6 py-4">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Clock className="h-4 w-4 text-amber-400" />
                    Rolling 24-Hour Strike Violations ({violations.length})
                  </h3>
                </div>
                {violations.length > 0 ? (
                  <div className="overflow-x-auto max-h-96">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border sticky top-0">
                        <tr>
                          <th className="py-3 px-4">User ID</th>
                          <th className="py-3 px-4">Reason</th>
                          <th className="py-3 px-4">Time</th>
                          {canEdit && <th className="py-3 px-4 text-right">Pardon</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {violations.map((v) => (
                          <tr key={v.id} className="hover:bg-surface/40 transition-colors">
                            <td className="py-3 px-4 font-mono font-bold text-white">{v.user_id}</td>
                            <td className="py-3 px-4 text-slate-300">{v.reason}</td>
                            <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                              {new Date(v.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            {canEdit && (
                              <td className="py-3 px-4 text-right">
                                <button
                                  onClick={() => handleResetStrikes(v.user_id)}
                                  className="text-amber-400 hover:text-amber-300 text-[11px] font-semibold underline"
                                >
                                  Pardon
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center py-10 text-slate-500">
                    <p className="text-xs">No strike violations recorded in the last 24 hours.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 6: QUARANTINE ROSTER */}
        {/* ========================================================= */}
        {activeTab === "quarantine" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Manual Quarantine Form */}
            {canEdit && (
              <div className="glass-card rounded-2xl p-5 border border-border">
                <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                  <Lock className="h-4 w-4 text-amber-400" />
                  Manual Quarantine Dispatcher
                </h3>
                <form onSubmit={handleManualJail} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      User ID / Mention
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 123456789012345678"
                      value={manualJailUserId}
                      onChange={(e) => setManualJailUserId(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Duration (Minutes)
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="10080"
                      value={manualJailDuration}
                      onChange={(e) => setManualJailDuration(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Reason
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Raiding, suspicious activity..."
                      value={manualJailReason}
                      onChange={(e) => setManualJailReason(e.target.value)}
                      className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full rounded-xl bg-amber-600 hover:bg-amber-500 text-white py-2 text-xs font-bold uppercase tracking-wider transition-all shadow-lg"
                    >
                      Quarantine User
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Inmates Table */}
            <div className="glass-card rounded-2xl border border-border overflow-hidden">
              <div className="border-b border-border bg-surface/50 px-6 py-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="h-4 w-4 text-amber-400" />
                  Active Quarantine Inmates ({jailedUsers.length})
                </h3>
              </div>

              {jailedUsers.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border">
                      <tr>
                        <th className="py-3 px-4">User ID</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Jailed At</th>
                        <th className="py-3 px-4">Release Due</th>
                        {canEdit && <th className="py-3 px-4 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {jailedUsers.map((u) => (
                        <tr key={u.id} className="hover:bg-surface/40 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-white">{u.user_id}</td>
                          <td className="py-3 px-4 text-slate-300">{u.reason || "Automod Violation"}</td>
                          <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                            {new Date(u.jailed_at).toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                            {u.release_at ? new Date(u.release_at).toLocaleString() : "Permanent / Manual"}
                          </td>
                          {canEdit && (
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => handleUnjail(u.user_id)}
                                className="rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-400 px-3 py-1.5 text-xs font-bold transition-all"
                              >
                                Release / Unjail
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-500">
                  <Users className="h-10 w-10 mx-auto mb-2 text-slate-600" />
                  <p className="text-sm">No members are currently isolated or serving quarantine terms.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 7: SECURITY WHITELIST */}
        {/* ========================================================= */}
        {activeTab === "whitelist" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Add Exemption Form */}
            {canEdit && (
              <form
                onSubmit={handleAddWhitelist}
                className="glass-card p-5 rounded-2xl border border-border flex flex-col sm:flex-row gap-3 items-end"
              >
                <div className="w-full sm:w-48">
                  <label className="block text-xs font-bold text-slate-300 mb-1">Entity Type</label>
                  <select
                    value={newWhiteType}
                    onChange={(e) => setNewWhiteType(e.target.value)}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                  >
                    <option value="domain">Domain</option>
                    <option value="user">User ID</option>
                    <option value="role">Role ID</option>
                    <option value="channel">Channel ID</option>
                  </select>
                </div>

                <div className="w-full flex-1">
                  <label className="block text-xs font-bold text-slate-300 mb-1">
                    Target (e.g. syncink.com, 1520462320235577454)
                  </label>
                  <input
                    type="text"
                    value={newWhiteValue}
                    onChange={(e) => setNewWhiteValue(e.target.value)}
                    placeholder="Enter trusted domain or Discord snowflake ID..."
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                  />
                </div>

                <button
                  type="submit"
                  className="flex items-center gap-2 rounded-xl bg-brand-red hover:bg-brand-crimson text-white px-5 py-2 text-xs font-bold uppercase tracking-wider transition-all shadow-glow shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Exemption</span>
                </button>
              </form>
            )}

            {/* Whitelist Matrix Table */}
            <div className="glass-card rounded-2xl border border-border overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border bg-surface/50 px-6 py-4">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    Trusted Whitelist Matrix ({whitelistEntries.length})
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Exempted entities bypass anti-spam, link filters, and rate-limits.
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {["ALL", "DOMAIN", "USER", "ROLE", "CHANNEL"].map((type) => (
                    <button
                      key={type}
                      onClick={() => setWhitelistFilter(type)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                        whitelistFilter === type
                          ? "bg-brand-red text-white"
                          : "bg-surface text-slate-400 hover:text-white border border-border"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {filteredWhitelist.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border">
                      <tr>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Entity / Target Value</th>
                        <th className="py-3 px-4">Created Date</th>
                        {canEdit && <th className="py-3 px-4 text-right">Revoke</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {filteredWhitelist.map((e) => (
                        <tr key={e.id} className="hover:bg-surface/40 transition-colors">
                          <td className="py-3 px-4">
                            <span className="rounded bg-surface px-2 py-0.5 font-bold uppercase text-[10px] text-cyan-400 border border-cyan-500/30">
                              {e.entity_type}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-white">
                            {e.entity_id_or_val}
                          </td>
                          <td className="py-3 px-4 text-slate-400">
                            {new Date(e.created_at).toLocaleDateString()}
                          </td>
                          {canEdit && (
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => handleDeleteWhitelist(e.id)}
                                className="text-slate-400 hover:text-red-400 p-1 rounded hover:bg-red-500/10 transition-colors"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-10 text-slate-500">
                  <p className="text-xs">No exemptions found for selected filter.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 8: LOGGING & CHANNEL ROUTING */}
        {/* ========================================================= */}
        {activeTab === "channels" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <form onSubmit={handleSaveChannels} className="space-y-6">
              {/* Log Channels Grid */}
              <div className="glass-card rounded-2xl p-6 border border-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-border/60">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-white flex items-center gap-2">
                        <Hash className="h-5 w-5 text-brand-red" />
                        Dedicated Logging Channel Destinations
                      </h2>
                      <span className="rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Bot Sync Active
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Route specific Discord security audit logs to dedicated text channels. Paste Channel IDs or mentions (<code className="text-brand-red">#logs</code> or <code className="text-brand-red">&lt;#12345...&gt;</code>). Syncs directly with your Discord bot.
                    </p>
                  </div>

                  {canEdit && (
                    <button
                      type="submit"
                      disabled={actionLoading === "channels"}
                      className="flex items-center justify-center gap-2 rounded-xl bg-brand-red hover:bg-brand-crimson px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-glow transition-all active:scale-98 disabled:opacity-50 shrink-0"
                    >
                      <Check className="h-4 w-4" />
                      <span>{actionLoading === "channels" ? "Saving..." : "Save Logging Channels"}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    { key: "log_channel_moderation", label: "Moderation Logs", desc: "Bans, kicks, timeouts, warnings", icon: <ShieldAlert className="h-4 w-4 text-red-400" /> },
                    { key: "log_channel_message", label: "Message Logs", desc: "Edits, deletions, purges", icon: <MessageSquare className="h-4 w-4 text-amber-400" /> },
                    { key: "log_channel_member", label: "Member Logs", desc: "Joins, leaves, kick notices", icon: <Users className="h-4 w-4 text-blue-400" /> },
                    { key: "log_channel_role", label: "Role Logs", desc: "Role creations, assignments, edits", icon: <Key className="h-4 w-4 text-purple-400" /> },
                    { key: "log_channel_channel", label: "Channel Logs", desc: "Channel creations, permission edits", icon: <Hash className="h-4 w-4 text-cyan-400" /> },
                    { key: "log_channel_voice", label: "Voice Logs", desc: "Voice channel joins, leaves, moves", icon: <Radio className="h-4 w-4 text-emerald-400" /> },
                    { key: "log_channel_verification", label: "Verification Logs", desc: "Captcha completes, gate failures", icon: <CheckCircle2 className="h-4 w-4 text-emerald-400" /> },
                    { key: "log_channel_server", label: "Server Updates", desc: "Server name, icon, vanity edits", icon: <Settings className="h-4 w-4 text-orange-400" /> },
                    { key: "log_channel_appeals", label: "Appeals Channel", desc: "Ban and quarantine appeal tickets", icon: <AlertCircle className="h-4 w-4 text-rose-400" /> },
                    { key: "welcome_channel_id", label: "Welcome Channel", desc: "Public member welcome messages", icon: <Sparkles className="h-4 w-4 text-amber-400" /> },
                    { key: "suggestion_channel_id", label: "Suggestions Channel", desc: "Community feature requests feed", icon: <ThumbsUp className="h-4 w-4 text-cyan-400" /> },
                    { key: "jail_channel_id", label: "Quarantine Channel", desc: "Isolated channel for inmates", icon: <Lock className="h-4 w-4 text-indigo-400" /> },
                  ].map((field) => (
                    <div key={field.key} className="glass-panel p-4 rounded-xl border border-border/80 flex flex-col justify-between hover:border-slate-600 transition-colors">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5">
                            {field.icon}
                            <label className="text-xs font-bold text-slate-200">
                              {field.label}
                            </label>
                          </div>
                          {channelData[field.key] ? (
                            <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              Configured
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-mono">
                              Not Set
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mb-2.5">{field.desc}</p>
                      </div>

                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-slate-500 font-mono text-xs select-none">#</span>
                        <input
                          type="text"
                          placeholder="Paste Channel ID or #mention..."
                          value={channelData[field.key] || ""}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[<#>]/g, "").trim();
                            setChannelData({ ...channelData, [field.key]: val });
                          }}
                          disabled={!canEdit}
                          className="w-full rounded-xl border border-border bg-surface pl-7 pr-7 py-2 text-xs text-white outline-none focus:border-brand-red font-mono disabled:opacity-50 placeholder:text-slate-600"
                        />
                        {channelData[field.key] && canEdit && (
                          <button
                            type="button"
                            onClick={() => setChannelData({ ...channelData, [field.key]: "" })}
                            className="absolute right-2.5 text-slate-500 hover:text-white p-0.5 transition-colors"
                            title="Clear Channel"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {canEdit && (
                  <div className="flex justify-end pt-5 mt-4 border-t border-border/50">
                    <button
                      type="submit"
                      disabled={actionLoading === "channels"}
                      className="flex items-center justify-center gap-2 rounded-xl bg-brand-red hover:bg-brand-crimson px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-glow transition-all active:scale-98 disabled:opacity-50"
                    >
                      <Check className="h-4 w-4" />
                      <span>{actionLoading === "channels" ? "Saving..." : "Save Logging Channels"}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Special Security Roles */}
              <div className="glass-card rounded-2xl p-6 border border-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-border/60">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Key className="h-5 w-5 text-amber-400" />
                      Security Roles Architecture
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Assign role IDs for automated verification gates, autoroles, and quarantine isolation.
                    </p>
                  </div>

                  {canEdit && (
                    <button
                      type="submit"
                      disabled={actionLoading === "channels"}
                      className="flex items-center justify-center gap-2 rounded-xl bg-surface-hover hover:bg-surface border border-border px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all active:scale-98 disabled:opacity-50 shrink-0"
                    >
                      <Check className="h-4 w-4" />
                      <span>{actionLoading === "channels" ? "Saving..." : "Save Roles"}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { key: "jail_role_id", label: "Quarantine / Prisoner Role", desc: "Stripped of permissions" },
                    { key: "autorole_id", label: "Default Member Autorole", desc: "Given upon verified join" },
                    { key: "verification_role_id", label: "Verified Member Role", desc: "Gate unlock role" },
                    { key: "unverified_role_id", label: "Unverified Gate Role", desc: "Assigned prior to captcha" },
                  ].map((field) => (
                    <div key={field.key} className="glass-panel p-4 rounded-xl border border-border/80 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="text-xs font-bold text-slate-200">
                            {field.label}
                          </label>
                          {roleData[field.key] ? (
                            <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                              Configured
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-500 font-mono">Not Set</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mb-2.5">{field.desc}</p>
                      </div>

                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-slate-500 font-mono text-xs select-none">@</span>
                        <input
                          type="text"
                          placeholder="Paste Role ID or @mention..."
                          value={roleData[field.key] || ""}
                          onChange={(e) => {
                            const val = e.target.value.replace(/[<@&>]/g, "").trim();
                            setRoleData({ ...roleData, [field.key]: val });
                          }}
                          disabled={!canEdit}
                          className="w-full rounded-xl border border-border bg-surface pl-7 pr-7 py-2 text-xs text-white outline-none focus:border-brand-red font-mono disabled:opacity-50 placeholder:text-slate-600"
                        />
                        {roleData[field.key] && canEdit && (
                          <button
                            type="button"
                            onClick={() => setRoleData({ ...roleData, [field.key]: "" })}
                            className="absolute right-2.5 text-slate-500 hover:text-white p-0.5 transition-colors"
                            title="Clear Role"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Welcome Message Automation */}
              <div className="glass-card rounded-2xl p-6 border border-border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-border/60">
                  <div>
                    <h2 className="text-base font-bold text-white flex items-center gap-2">
                      <Sparkles className="h-5 w-5 text-cyan-400" />
                      Welcome Flow Automation
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Custom message sent to new members with optional direct message routing.
                    </p>
                  </div>

                  {canEdit && (
                    <button
                      type="submit"
                      disabled={actionLoading === "channels"}
                      className="flex items-center justify-center gap-2 rounded-xl bg-surface-hover hover:bg-surface border border-border px-5 py-2 text-xs font-bold uppercase tracking-wider text-white transition-all active:scale-98 disabled:opacity-50 shrink-0"
                    >
                      <Check className="h-4 w-4" />
                      <span>{actionLoading === "channels" ? "Saving..." : "Save Welcome Flow"}</span>
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Welcome Message Template
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Welcome {user} to {server}! Please read our rules in #rules."
                      value={welcomeData.welcome_message || ""}
                      onChange={(e) =>
                        setWelcomeData({ ...welcomeData, welcome_message: e.target.value })
                      }
                      disabled={!canEdit}
                      className="w-full rounded-xl border border-border bg-surface p-3.5 text-xs text-white outline-none focus:border-brand-red disabled:opacity-50 leading-relaxed"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Available variables: <code className="text-brand-red font-mono">&#123;user&#125;</code> (mentions member), <code className="text-brand-red font-mono">&#123;server&#125;</code> (server name).
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-6 pt-1">
                    <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={welcomeData.dm_welcome}
                        onChange={(e) =>
                          setWelcomeData({ ...welcomeData, dm_welcome: e.target.checked })
                        }
                        disabled={!canEdit}
                        className="accent-brand-red h-4 w-4 rounded"
                      />
                      <span>Direct Message (DM) Member on Join</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={welcomeData.auto_delete_welcome}
                        onChange={(e) =>
                          setWelcomeData({
                            ...welcomeData,
                            auto_delete_welcome: e.target.checked,
                          })
                        }
                        disabled={!canEdit}
                        className="accent-brand-red h-4 w-4 rounded"
                      />
                      <span>Auto-delete Welcome message in channel after 60s</span>
                    </label>
                  </div>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 9: COMMUNITY SUGGESTIONS */}
        {/* ========================================================= */}
        {activeTab === "suggestions" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <MessageSquare className="h-5 w-5 text-cyan-400" />
                  Community Suggestions Board
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Review member feature requests, vote metrics, and update development status.
                </p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                {["ALL", "PENDING", "APPROVED", "IN PROGRESS", "IMPLEMENTED", "REJECTED"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setSuggestionFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all whitespace-nowrap ${
                      suggestionFilter === st
                        ? "bg-brand-red text-white"
                        : "bg-surface text-slate-400 hover:text-white border border-border"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {suggestions.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {suggestions.map((s) => (
                  <div key={s.id} className="glass-card rounded-2xl p-5 border border-border flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="font-mono text-xs font-bold text-slate-400">#{s.id}</span>
                        <span
                          className={`rounded px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                            s.status === "APPROVED"
                              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                              : s.status === "IMPLEMENTED"
                              ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40"
                              : s.status === "IN PROGRESS"
                              ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                              : s.status === "REJECTED"
                              ? "bg-red-500/20 text-red-400 border border-red-500/40"
                              : "bg-slate-700/50 text-slate-300 border border-border"
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>

                      {s.title && <h4 className="font-bold text-white text-sm mb-1">{s.title}</h4>}
                      <p className="text-xs text-slate-300 leading-relaxed">{s.content}</p>
                    </div>

                    <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between">
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span className="flex items-center gap-1 font-semibold text-emerald-400">
                          <ThumbsUp className="h-3.5 w-3.5" /> {s.upvotes || 0}
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-red-400">
                          <ThumbsDown className="h-3.5 w-3.5" /> {s.downvotes || 0}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">by {s.user_id}</span>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-2">
                          <select
                            value={s.status}
                            onChange={(e) => handleUpdateSuggestionStatus(s.id, e.target.value)}
                            className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-bold text-white outline-none focus:border-brand-red"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="APPROVED">APPROVE</option>
                            <option value="IN PROGRESS">IN PROGRESS</option>
                            <option value="IMPLEMENTED">IMPLEMENTED</option>
                            <option value="REJECTED">REJECT</option>
                          </select>
                          <button
                            onClick={() => handleDeleteSuggestion(s.id)}
                            className="text-slate-400 hover:text-red-400 p-1 rounded transition-colors"
                            title="Delete suggestion"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-card rounded-2xl p-12 text-center text-slate-500 border border-border">
                <MessageSquare className="h-10 w-10 mx-auto mb-2 text-slate-600" />
                <p className="text-sm">No community suggestions found for this status.</p>
              </div>
            )}
          </div>
        )}
      </>
    )}

    {/* ========================================================= */}
    {/* TICKET BOT CONSOLE */}
    {/* ========================================================= */}
    {botSystem === "ticket" && (
      <div className="space-y-6 animate-in fade-in duration-200">
        {/* Top Header Card */}
        <div className="glass-card rounded-2xl p-6 border border-purple-500/30 bg-purple-950/20 backdrop-blur-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start md:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-purple-600/20 border border-purple-500/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(147,51,234,0.3)]">
                <MessageSquare className="w-7 h-7 text-purple-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-white tracking-tight">SyncInk Ticket Infrastructure</h2>
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-purple-500/20 text-purple-300 border border-purple-500/30">
                    Private Thread Core
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                  High-performance private thread support ticketing. Eliminates channel bloat with automatic claiming, dynamic question modals, and encrypted HTML transcripts.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard/tickets"
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition-all shadow-[0_0_20px_rgba(147,51,234,0.4)] flex items-center gap-2"
              >
                <span>Open Dedicated Ticket Console</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
              <a
                href={SYNCINK_INVITE_URLS.ticket}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-surface border border-border hover:border-slate-500 text-white font-bold text-xs transition-all flex items-center gap-2"
              >
                <span>Invite Ticket Bot</span>
              </a>
            </div>
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Solved</span>
            <div className="text-2xl font-black text-white mt-1">25,482</div>
            <span className="text-[11px] text-emerald-400 font-medium">99.4% satisfaction</span>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Threads</span>
            <div className="text-2xl font-black text-purple-400 mt-1">12</div>
            <span className="text-[11px] text-slate-400 font-medium">Private Discord threads</span>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Avg First Response</span>
            <div className="text-2xl font-black text-accent-cyan mt-1">1m 48s</div>
            <span className="text-[11px] text-slate-400 font-medium">Real-time claim speed</span>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Transcripts Saved</span>
            <div className="text-2xl font-black text-amber-400 mt-1">100%</div>
            <span className="text-[11px] text-slate-400 font-medium">Auto-generated HTML</span>
          </div>
        </div>

        {/* Ticket Categories Configuration */}
        <div className="glass-card rounded-2xl border border-border overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border bg-surface/50 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-white">Configured Ticket Categories</h3>
              <p className="text-xs text-slate-400">Custom emoji mappings and routing policies configured for your server.</p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-surface text-xs font-mono text-purple-300 border border-border">
              6 Categories Active
            </span>
          </div>

          <div className="divide-y divide-border/60">
            {[
              {
                id: "staffabuse",
                name: "Staff Abuse",
                emoji: "🛡️ <:staffabuse:1553532862945562754>",
                role: "Senior Management / Owner",
                desc: "High priority investigations with restricted thread visibility.",
                color: "text-red-400 bg-red-500/10 border-red-500/30",
              },
              {
                id: "productsupport",
                name: "Product Support",
                emoji: "📦 <:SyncProductSupport:1553532855278116956>",
                role: "Support Team & Mods",
                desc: "Customer inquiries regarding features, tiers, and configuration.",
                color: "text-blue-400 bg-blue-500/10 border-blue-500/30",
              },
              {
                id: "bugreport",
                name: "Bug Report",
                emoji: "🐛 <:bugreport:1553532860408012850>",
                role: "Bot Developers",
                desc: "Technical bug triage and automated error log attachment.",
                color: "text-amber-400 bg-amber-500/10 border-amber-500/30",
              },
              {
                id: "accsvr",
                name: "Account & Server",
                emoji: "👥 <:accsvr:1553532858058936424>",
                role: "Moderator Team",
                desc: "Member assistance with roles, accounts, and server infractions.",
                color: "text-purple-400 bg-purple-500/10 border-purple-500/30",
              },
              {
                id: "partnership",
                name: "Partnership / Business",
                emoji: "🤝 <:SyncPartnership:1553532869950046340>",
                role: "Executives & Outreach",
                desc: "Cross-community promotions, partnerships, and collaborations.",
                color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
              },
              {
                id: "others",
                name: "Other Inquiries",
                emoji: "💬 <:others:1553533697364598814>",
                role: "General Support",
                desc: "General queries, write-in feedback, and miscellaneous issues.",
                color: "text-slate-300 bg-white/5 border-white/10",
              },
            ].map((cat) => (
              <div key={cat.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-center gap-3.5">
                  <div className={`px-2.5 py-1.5 rounded-xl border text-xs font-mono font-bold ${cat.color}`}>
                    {cat.emoji}
                  </div>
                  <div>
                    <div className="font-bold text-white text-sm">{cat.name}</div>
                    <div className="text-xs text-slate-400 mt-0.5">{cat.desc}</div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">Assigned: <strong className="text-slate-200">{cat.role}</strong></span>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Active
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Automation Engine Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-card rounded-2xl p-5 border border-border space-y-4">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              Automated Staff Workflows
            </h4>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface border border-border">
                <div>
                  <div className="text-xs font-bold text-white">Auto-Claim on First Reply</div>
                  <div className="text-[11px] text-slate-400">Automatically assigns staff when they type in a thread</div>
                </div>
                <button
                  onClick={() => setTicketAutoClaim(!ticketAutoClaim)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                    ticketAutoClaim
                      ? "bg-purple-600/30 text-purple-300 border-purple-500/50"
                      : "bg-surface text-slate-500 border-border"
                  }`}
                >
                  {ticketAutoClaim ? "Enabled" : "Disabled"}
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-surface border border-border">
                <div>
                  <div className="text-xs font-bold text-white">Mention-Claim Routing</div>
                  <div className="text-[11px] text-slate-400">Adds and assigns staff when explicitly @mentioned</div>
                </div>
                <button
                  onClick={() => setTicketMentionClaim(!ticketMentionClaim)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                    ticketMentionClaim
                      ? "bg-purple-600/30 text-purple-300 border-purple-500/50"
                      : "bg-surface text-slate-500 border-border"
                  }`}
                >
                  {ticketMentionClaim ? "Enabled" : "Disabled"}
                </button>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 border border-border space-y-4">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Lock className="w-4 h-4 text-purple-400" />
              Privacy & Retention Rules
            </h4>

            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-surface border border-border">
                <div>
                  <div className="text-xs font-bold text-white">Private Threads Architecture</div>
                  <div className="text-[11px] text-slate-400">Zero public channel spam; only user & staff have access</div>
                </div>
                <button
                  onClick={() => setTicketPrivateThreads(!ticketPrivateThreads)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                    ticketPrivateThreads
                      ? "bg-purple-600/30 text-purple-300 border-purple-500/50"
                      : "bg-surface text-slate-500 border-border"
                  }`}
                >
                  {ticketPrivateThreads ? "Active" : "Disabled"}
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-surface border border-border">
                <div>
                  <div className="text-xs font-bold text-white">HTML Auto-Transcripts</div>
                  <div className="text-[11px] text-slate-400">Generates encrypted HTML log upon closing ticket</div>
                </div>
                <button
                  onClick={() => setTicketAutoTranscripts(!ticketAutoTranscripts)}
                  className={`px-3 py-1 text-xs font-bold rounded-lg border transition-all ${
                    ticketAutoTranscripts
                      ? "bg-purple-600/30 text-purple-300 border-purple-500/50"
                      : "bg-surface text-slate-500 border-border"
                  }`}
                >
                  {ticketAutoTranscripts ? "Active" : "Disabled"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Deploy Cheatsheet */}
        <div className="glass-card rounded-2xl p-5 border border-border bg-[#0a0d16]">
          <div className="flex items-center gap-2 mb-3">
            <Code className="w-4 h-4 text-purple-400" />
            <h4 className="text-sm font-bold text-white">Fast Discord Deployment</h4>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="p-3 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between">
              <div>
                <span className="text-purple-400 font-bold">/ticket-config</span>
                <span className="text-slate-400 ml-2">Setup staff roles & channels</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/5 flex items-center justify-between">
              <div>
                <span className="text-purple-400 font-bold">/ticket-panel</span>
                <span className="text-slate-400 ml-2">Post interactive selection menu</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    )}

    {/* ========================================================= */}
    {/* VOICE BOT CONSOLE */}
    {/* ========================================================= */}
    {botSystem === "voice" && (
      <div className="space-y-6 animate-in fade-in duration-200">
        {/* Top Header Card */}
        <div className="glass-card rounded-2xl p-6 border border-cyan-500/30 bg-cyan-950/20 backdrop-blur-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start md:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-cyan-600/20 border border-cyan-500/40 flex items-center justify-center shrink-0 shadow-[0_0_20px_rgba(6,182,212,0.3)]">
                <Radio className="w-7 h-7 text-cyan-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-white tracking-tight">SyncInk Voice Infrastructure</h2>
                  <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-md bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    Join to Create
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                  Dynamic temporary voice channel generator. Automatically creates personal voice rooms when users join a master hub and purges them instantly when empty.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard/voice"
                className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)] flex items-center gap-2"
              >
                <span>Open Dedicated Voice Console</span>
                <ChevronRight className="w-4 h-4" />
              </Link>
              <a
                href={SYNCINK_INVITE_URLS.voice}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-surface border border-border hover:border-slate-500 text-white font-bold text-xs transition-all flex items-center gap-2"
              >
                <span>Invite Voice Bot</span>
              </a>
            </div>
          </div>
        </div>

        {/* 4 Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Rooms Spawned</span>
            <div className="text-2xl font-black text-white mt-1">142,890</div>
            <span className="text-[11px] text-emerald-400 font-medium">Automatic lifecycle</span>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Hubs</span>
            <div className="text-2xl font-black text-cyan-400 mt-1">8</div>
            <span className="text-[11px] text-slate-400 font-medium">Master generators</span>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Voice Minutes</span>
            <div className="text-2xl font-black text-purple-400 mt-1">540,000+</div>
            <span className="text-[11px] text-slate-400 font-medium">Streamed across servers</span>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-border bg-surface-card/60">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Max Audio Bitrate</span>
            <div className="text-2xl font-black text-amber-400 mt-1">384 kbps</div>
            <span className="text-[11px] text-slate-400 font-medium">High-fidelity voice bitrate</span>
          </div>
        </div>

        {/* Voice Generator Config */}
        <div className="glass-card rounded-2xl border border-border p-6 space-y-6">
          <div className="border-b border-border pb-4">
            <h3 className="text-base font-bold text-white">Dynamic Channel Generator Tuning</h3>
            <p className="text-xs text-slate-400">Define the default behavior, naming schemes, and audio bitrates for generated rooms.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Room Naming Pattern
              </label>
              <input
                type="text"
                value={voiceNamingPattern}
                onChange={(e) => setVoiceNamingPattern(e.target.value)}
                placeholder="{user}'s Lounge"
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-accent-cyan transition-all"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Use <code>&#123;user&#125;</code> for creator name or <code>&#123;game&#125;</code> for current activity.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Default Audio Bitrate
              </label>
              <select
                value={voiceBitrate}
                onChange={(e) => setVoiceBitrate(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-accent-cyan transition-all"
              >
                <option value="64" className="bg-[#0e121d]">64 kbps (Low Bandwidth)</option>
                <option value="96" className="bg-[#0e121d]">96 kbps (Discord Standard)</option>
                <option value="128" className="bg-[#0e121d]">128 kbps (High Quality)</option>
                <option value="256" className="bg-[#0e121d]">256 kbps (Nitro Studio)</option>
                <option value="384" className="bg-[#0e121d]">384 kbps (High-Fidelity Max)</option>
              </select>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Higher bitrates provide crisp sound for music and gaming.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Default User Limit
              </label>
              <input
                type="number"
                min={0}
                max={99}
                value={voiceUserLimit}
                onChange={(e) => setVoiceUserLimit(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-accent-cyan transition-all"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Set to <code>0</code> for unlimited room capacity.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                Auto-Purge Empty Rooms
              </label>
              <button
                type="button"
                onClick={() => setVoiceAutoCleanup(!voiceAutoCleanup)}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold border transition-all text-left flex items-center justify-between ${
                  voiceAutoCleanup
                    ? "bg-cyan-600/20 text-cyan-300 border-cyan-500/40"
                    : "bg-surface text-slate-400 border-border"
                }`}
              >
                <span>Instant Deletion (1.5s delay)</span>
                <span>{voiceAutoCleanup ? "Enabled" : "Disabled"}</span>
              </button>
              <span className="text-[11px] text-slate-500 mt-1 block">
                Prevents abandoned temporary voice channels.
              </span>
            </div>
          </div>
        </div>

        {/* Voice Slash Commands Card */}
        <div className="glass-card rounded-2xl p-5 border border-border bg-[#0a0d16]">
          <div className="flex items-center gap-2 mb-3">
            <Radio className="w-4 h-4 text-cyan-400" />
            <h4 className="text-sm font-bold text-white">Voice Control Slash Commands</h4>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-black/40 border border-white/5">
              <span className="text-cyan-400 font-bold">/voice lock</span>
              <div className="text-slate-400 text-[11px] mt-1 font-sans">Lock your active voice room</div>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/5">
              <span className="text-cyan-400 font-bold">/voice hide</span>
              <div className="text-slate-400 text-[11px] mt-1 font-sans">Make room invisible to others</div>
            </div>
            <div className="p-3 rounded-xl bg-black/40 border border-white/5">
              <span className="text-cyan-400 font-bold">/voice limit [n]</span>
              <div className="text-slate-400 text-[11px] mt-1 font-sans">Update member limit dynamically</div>
            </div>
          </div>
        </div>
      </div>
    )}

    {/* --- MEMBER INTELLIGENCE DETAIL MODAL --- */}
    {selectedMemberId && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-lg animate-in fade-in duration-200">
        <div className="liquid-glass liquid-glass-modal lg-chromatic max-w-2xl w-full rounded-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-border">
            <div className="flex items-center gap-3.5">
              {memberDetail?.member.avatar ? (
                <img
                  src={`https://cdn.discordapp.com/avatars/${memberDetail.member.id}/${memberDetail.member.avatar}.png?size=128`}
                  alt={memberDetail.member.username}
                  className="h-14 w-14 rounded-2xl object-cover ring-2 ring-brand-red/40 shrink-0 shadow-lg"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#5865F2] text-xl font-black text-white shadow-lg">
                  {(memberDetail?.member.global_name || memberDetail?.member.username || "U").charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-white tracking-tight">
                    {memberDetail?.member.global_name || memberDetail?.member.username || selectedMemberId}
                  </h3>
                  {memberDetail?.member.isVerified && (
                    <img
                      src={DISCORD_CUSTOM_EMOJIS.verified.url}
                      alt="Verified"
                      title="Verified Member"
                      className="w-4 h-4 object-contain shrink-0"
                    />
                  )}
                  {memberDetail?.member.isBooster && (
                    <img
                      src={DISCORD_CUSTOM_EMOJIS.booster.url}
                      alt="Booster"
                      title="Server Booster"
                      className="w-4 h-4 object-contain shrink-0"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 mt-1 font-mono">
                  <span>@{memberDetail?.member.username || "unknown"}</span>
                  <span>•</span>
                  <span>ID: {selectedMemberId}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setSelectedMemberId(null)}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-surface transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {memberDetailLoading && !memberDetail ? (
            <div className="text-center py-12 text-slate-400">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-red border-t-transparent mx-auto mb-3" />
              <p className="text-xs font-mono">FETCHING FORENSIC DOSSIER & MOD HISTORY...</p>
            </div>
          ) : memberDetail ? (
            <>
              {/* Active Sanction Alerts */}
              {memberDetail.member.isJailed && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-3.5 text-xs text-red-300 flex items-start gap-3">
                  <Lock className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-white">Active Quarantine Jail Enforced</p>
                    <p className="mt-0.5 text-red-200">
                      Reason: {memberDetail.member.activeJail?.reason || "Quarantined by automated security / staff."}
                    </p>
                    {memberDetail.member.activeJail?.release_at && (
                      <p className="mt-1 text-[11px] text-red-300 font-mono">
                        Release Scheduled: {new Date(memberDetail.member.activeJail.release_at).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {memberDetail.member.isTimedOut && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 text-xs text-amber-300 flex items-start gap-3">
                  <Clock className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-white">Active Discord Communication Timeout</p>
                    {memberDetail.member.timeoutUntil && (
                      <p className="mt-0.5 text-amber-200 font-mono">
                        Expires: {new Date(memberDetail.member.timeoutUntil).toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 4 Infraction Statistics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="glass-panel p-3.5 rounded-xl border border-border/80">
                  <span className="text-[11px] text-slate-400">Warnings</span>
                  <p className="text-xl font-black text-amber-400 font-mono mt-1">
                    {memberDetail.infractions.warnings}
                  </p>
                </div>
                <div className="glass-panel p-3.5 rounded-xl border border-border/80">
                  <span className="text-[11px] text-slate-400">Timeouts</span>
                  <p className="text-xl font-black text-orange-400 font-mono mt-1">
                    {memberDetail.infractions.timeouts}
                  </p>
                </div>
                <div className="glass-panel p-3.5 rounded-xl border border-border/80">
                  <span className="text-[11px] text-slate-400">Jails</span>
                  <p className="text-xl font-black text-red-400 font-mono mt-1">
                    {memberDetail.infractions.jails}
                  </p>
                </div>
                <div className="glass-panel p-3.5 rounded-xl border border-border/80">
                  <span className="text-[11px] text-slate-400">Total Cases</span>
                  <p className="text-xl font-black text-white font-mono mt-1">
                    {memberDetail.infractions.total}
                  </p>
                </div>
              </div>

              {/* Moderation History Timeline */}
              <div>
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-brand-red" />
                  Moderation Case History ({memberDetail.cases.length})
                </h4>
                {memberDetail.cases.length > 0 ? (
                  <div className="rounded-xl border border-border overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs text-slate-300">
                      <thead className="bg-surface text-slate-400 uppercase tracking-wider text-[10px] border-b border-border sticky top-0">
                        <tr>
                          <th className="py-2.5 px-3">Case</th>
                          <th className="py-2.5 px-3">Action</th>
                          <th className="py-2.5 px-3">Moderator</th>
                          <th className="py-2.5 px-3">Reason</th>
                          <th className="py-2.5 px-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60">
                        {memberDetail.cases.map((c) => (
                          <tr key={c.case_id} className="hover:bg-surface/40 transition-colors">
                            <td className="py-2.5 px-3 font-mono font-bold text-white">#{c.case_id}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`rounded px-1.5 py-0.5 font-bold uppercase text-[10px] ${
                                  c.action.toUpperCase().includes("BAN")
                                    ? "bg-red-500/20 text-red-400 border border-red-500/30"
                                    : c.action.toUpperCase().includes("KICK")
                                    ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                                    : c.action.toUpperCase().includes("JAIL")
                                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                                    : c.action.toUpperCase().includes("TIMEOUT")
                                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                                    : "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                                }`}
                              >
                                {c.action}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">
                              {c.mod_id === "0" ? "System" : c.mod_id}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300 max-w-xs truncate" title={c.reason}>
                              {c.reason || "No reason"}
                            </td>
                            <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap text-[11px]">
                              {new Date(c.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-slate-500 text-xs">
                    No disciplinary infractions recorded for this user. Record is clean.
                  </div>
                )}
              </div>

              {/* Quick Moderation Dispatch Form */}
              {canEdit && (
                <div className="pt-2 border-t border-border">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5 text-brand-red" />
                    Dispatch Direct Moderation Sanction
                  </h4>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                          Action Type
                        </label>
                        <select
                          value={memberActionType}
                          onChange={(e) => setMemberActionType(e.target.value)}
                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                        >
                          <option value="WARN">Warning</option>
                          <option value="TIMEOUT">Timeout</option>
                          <option value="JAIL">Quarantine Jail</option>
                          <option value="KICK">Kick from Server</option>
                          <option value="BAN">Ban from Server</option>
                        </select>
                      </div>
                      {memberActionType === "JAIL" && (
                        <div>
                          <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                            Duration (Minutes)
                          </label>
                          <input
                            type="number"
                            min="5"
                            max="10080"
                            value={memberActionDuration}
                            onChange={(e) => setMemberActionDuration(e.target.value)}
                            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                          />
                        </div>
                      )}
                      <div className={memberActionType === "JAIL" ? "" : "sm:col-span-2"}>
                        <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                          Enforcement Reason
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Inappropriate language in general chat"
                          value={memberActionReason}
                          onChange={(e) => setMemberActionReason(e.target.value)}
                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-white outline-none focus:border-brand-red"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedMemberId(null)}
                        className="rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading === `member_action_${selectedMemberId}` || !memberActionReason.trim()}
                        onClick={() => handleQuickMemberAction(selectedMemberId)}
                        className="flex items-center gap-1.5 rounded-xl bg-brand-red hover:bg-brand-crimson px-5 py-2 text-xs font-bold uppercase tracking-wider text-white shadow-glow transition-all active:scale-98 disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {actionLoading === `member_action_${selectedMemberId}`
                            ? "Executing..."
                            : `Enforce ${memberActionType}`}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-8 text-slate-500 text-xs">
              Failed to load member intelligence profile.
            </div>
          )}
        </div>
      </div>
    )}
  </main>
    </div>
    </MotionConfig>
  );
}

// --- Micro Components ---

function NavTab({
  active,
  onClick,
  icon,
  label,
  badge,
  badgeColor = "slate",
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  badge?: string;
  badgeColor?: "red" | "amber" | "emerald" | "slate";
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-xs font-bold rounded-2xl transition-all text-left lg-physics-active ${
        active
          ? "liquid-glass-btn liquid-btn-danger text-white shadow-[0_6px_22px_rgba(239,68,68,0.28)]"
          : "text-slate-300 hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08]"
      }`}
    >
      <div className="flex items-center gap-2.5 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      {badge && (
        <span
          className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase shrink-0 ${
            badgeColor === "red"
              ? "bg-red-500 text-white"
              : badgeColor === "amber"
              ? "bg-amber-500 text-black"
              : badgeColor === "emerald"
              ? "bg-emerald-500 text-white"
              : "bg-surface-card text-slate-300"
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function MetricCard({
  icon,
  title,
  value,
  subtitle,
  badge,
  badgeColor,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  subtitle: string;
  badge: string;
  badgeColor: "emerald" | "red" | "amber" | "cyan";
}) {
  return (
    <div className="glass-card rounded-2xl p-5 border border-border/80 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-2">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface border border-border">
          {icon}
        </div>
        <span
          className={`rounded px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
            badgeColor === "emerald"
              ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
              : badgeColor === "red"
              ? "bg-red-500/20 text-red-400 border border-red-500/30"
              : badgeColor === "amber"
              ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
              : "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30"
          }`}
        >
          {badge}
        </span>
      </div>
      <div>
        <h3 className="text-2xl font-black text-white tracking-tight">{value}</h3>
        <p className="text-xs font-semibold text-slate-300 mt-0.5">{title}</p>
        <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
      </div>
    </div>
  );
}

function ModuleCard({
  title,
  description,
  enabled,
  loading,
  onToggle,
  badge,
  canEdit,
}: {
  title: string;
  description: string;
  enabled: boolean;
  loading: boolean;
  onToggle: () => void;
  badge: string;
  canEdit: boolean;
}) {
  return (
    <div className="glass-card rounded-2xl p-5 border border-border flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 bg-surface px-2 py-0.5 rounded border border-border">
            {badge}
          </span>
          <span
            className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${
              enabled ? "text-emerald-400" : "text-red-400"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                enabled ? "bg-emerald-400 shadow-glow-green" : "bg-red-400"
              }`}
            />
            {enabled ? "ONLINE" : "DISABLED"}
          </span>
        </div>
        <h3 className="font-bold text-white text-base">{title}</h3>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{description}</p>
      </div>

      <div className="mt-5 pt-3 border-t border-border/60 flex items-center justify-between">
        <span className="text-xs text-slate-400">
          {canEdit ? "Toggle Module:" : "State (Read-Only):"}
        </span>
        <button
          onClick={onToggle}
          disabled={loading || !canEdit}
          title={!canEdit ? "Server Owner / Admin privileges required" : undefined}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none disabled:opacity-50 ${
            enabled ? "bg-emerald-500" : "bg-slate-700"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>
    </div>
  );
}