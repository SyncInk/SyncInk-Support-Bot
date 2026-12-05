"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, Search, HelpCircle, MessageSquare } from "lucide-react";
import { TicketMarketingFrame } from "@/components/TicketMarketingFrame";
import { LiquidGlass, LiquidCluster } from "@/components/liquid/LiquidSurface";
import { spring } from "@/lib/motion-tokens";

const SUPPORT_URL = "https://discord.gg/PmxfJwmQuB";

const FAQS = [
  {
    category: "setup",
    question: "How do I set up SyncInk Ticket for the first time?",
    answer: "Invite the bot with Administrator permissions to your Discord server. Open the web dashboard, sign in with Discord, select your server, configure your desired ticket categories, and click 'Deploy Ticket Panel' in the Ticket Panels tab to post the interactive panel to your support channel."
  },
  {
    category: "permissions",
    question: "What Discord permissions does the bot require?",
    answer: "The bot requires 'Manage Channels' (to create and archive private ticket rooms), 'Manage Roles / Overwrite Permissions' (to let ticket creators and support agents view the channels), 'Send Messages', 'Embed Links', and 'Attach Files' (for transcripts and log embeds)."
  },
  {
    category: "transcripts",
    question: "How do transcripts work, and why might they fail to appear?",
    answer: "Whenever a ticket is closed, SyncInk generates an encrypted transcript with timestamps, user avatars, and attached images. Transcripts are sent to your configured Transcript Channel and uploaded to the dashboard. If they do not appear, ensure the bot has permission to send messages and embed links in your designated transcripts channel."
  },
  {
    category: "customization",
    question: "Can I customize ticket categories, emojis, and roles?",
    answer: "Yes! You can add unlimited ticket categories, choose custom Discord emojis for dropdown choices, customize embed colors, and assign specific staff roles to each category so only designated team members receive pings."
  },
  {
    category: "dashboard",
    question: "Who is allowed to access and manage the web dashboard?",
    answer: "Dashboard access is strictly governed by Discord server permissions and tier mappings. By default, the Server Owner and members with Administrator privileges can configure all settings. Staff and Moderator roles can access ticket history and activity feeds without modifying sensitive configurations."
  },
  {
    category: "setup",
    question: "What happens if the bot restarts or my host goes offline?",
    answer: "All tickets, active sessions, configuration settings, and transcripts are permanently backed up in MongoDB. When the bot restarts or re-establishes its Discord WebSocket connection, all tickets resume automatically without data loss."
  },
  {
    category: "customization",
    question: "Can I customize the bot appearance and embed color?",
    answer: "Yes. In the 'Bot Profile' and 'Ticket Panels' tabs, you can customize the bot nickname for your specific server, set custom hex embed colors, change the header image, and tailor the greeting message."
  },
  {
    category: "transcripts",
    question: "Can community members view their closed ticket transcripts?",
    answer: "Yes! When a ticket is closed, the bot posts a direct 'View Online Transcript' link embed or can message the ticket creator with the transcript link."
  }
];

export default function DedicatedFaqsPage() {
  const [openIndices, setOpenIndices] = useState<number[]>([0]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const toggleIndex = (index: number) => {
    if (openIndices.includes(index)) {
      setOpenIndices(openIndices.filter((i) => i !== index));
    } else {
      setOpenIndices([...openIndices, index]);
    }
  };

  const expandAll = () => {
    setOpenIndices(FAQS.map((_, i) => i));
  };

  const collapseAll = () => {
    setOpenIndices([]);
  };

  const filteredFaqs = FAQS.filter((faq) => {
    const matchesCategory = categoryFilter === "all" || faq.category === categoryFilter;
    const matchesSearch =
      faq.question.toLowerCase().includes(search.toLowerCase()) ||
      faq.answer.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <TicketMarketingFrame
      active="faqs"
      eyebrow="Frequently Asked Questions"
      title="Everything you need to know"
      description="Quick, accurate answers to the questions Discord server owners, community managers, and support agents ask most about SyncInk Ticket."
      actions={[
        { label: "Open Dashboard", to: "/dashboard/tickets", tone: "primary" },
        { label: "Discord Support Server", href: SUPPORT_URL, external: true, tone: "secondary" }
      ]}
    >
      {/* Search Bar matching /rules */}
      <div className="max-w-2xl mx-auto relative mb-6">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search questions by topic (e.g. transcripts, permissions, setup, categories)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="liquid-glass-input w-full rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch("")}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
          >
            Clear
          </button>
        )}
      </div>

      {/* Category Filters and Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 mb-6">
        <LiquidCluster
          persistKey="ticket-faq-topics"
          scrollable
          activeId={categoryFilter}
          onSelect={(id) => {
            setCategoryFilter(id);
            setOpenIndices([0]);
          }}
          pillTint="rgba(147, 51, 234, 0.44)"
          className="p-1 rounded-2xl liquid-glass liquid-glass-capsule"
          roundedClass="rounded-xl"
          items={[
            { id: "all", label: `All Topics (${FAQS.length})` },
            { id: "setup", label: "Setup & Config" },
            { id: "permissions", label: "Permissions" },
            { id: "transcripts", label: "Transcripts" },
            { id: "customization", label: "Customization" },
            { id: "dashboard", label: "Dashboard Access" },
          ]}
        />

        <div className="flex items-center gap-2 text-xs text-slate-400 self-end sm:self-auto">
          <button type="button" onClick={expandAll} className="hover:text-purple-400 transition-colors">
            Expand All
          </button>
          <span>•</span>
          <button type="button" onClick={collapseAll} className="hover:text-slate-200 transition-colors">
            Collapse All
          </button>
        </div>
      </div>

      {/* FAQ Accordion List with Immediate Smooth Category Transition */}
      <motion.div
        key={`${categoryFilter}-${search.trim().toLowerCase()}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-3"
      >
          {filteredFaqs.length === 0 ? (
            <LiquidGlass variant="surface" className="rounded-2xl p-10 text-center">
              <HelpCircle className="h-8 w-8 text-slate-400 mx-auto mb-3 relative z-10" />
              <h3 className="text-base font-bold text-white mb-1.5 relative z-10">
                No questions match your search
              </h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto relative z-10">
                Try searching with different keywords or ask our team in the official support server.
              </p>
            </LiquidGlass>
          ) : (
            filteredFaqs.map((faq, index) => {
              const isOpen = openIndices.includes(index);
              return (
                <LiquidGlass
                  key={faq.question}
                  variant="surface"
                  className="group rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => toggleIndex(index)}
                    className="w-full px-4 sm:px-5 py-4 text-left flex justify-between items-center gap-4 text-white text-sm font-bold group-hover:text-purple-200 transition-colors touch-manipulation relative z-10"
                  >
                    <span>{faq.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-purple-300 shrink-0 transition-transform duration-300 ${
                        isOpen ? "rotate-180" : "rotate-0"
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={spring.liquid}
                        className="overflow-hidden relative z-10"
                      >
                        <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-white/[0.08] text-xs sm:text-sm text-slate-300 leading-relaxed">
                          <p>{faq.answer}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </LiquidGlass>
              );
            })
          )}
      </motion.div>

      {/* Still Have Questions Box */}
      <LiquidGlass
        variant="elevated"
        chromatic
        className="p-5 sm:p-6 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 mt-8"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-purple-300 font-bold text-sm sm:text-base">
            <MessageSquare className="w-5 h-5 text-purple-400" />
            <span>Still Have Questions?</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
            Can’t find the answer you’re looking for? Our community support agents and developers are active on Discord.
          </p>
        </div>
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="liquid-glass-btn liquid-btn-purple inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shrink-0 relative z-10 touch-manipulation"
        >
          <span>Ask on Discord Support Server</span>
          <MessageSquare className="w-4 h-4" />
        </a>
      </LiquidGlass>
    </TicketMarketingFrame>
  );
}
