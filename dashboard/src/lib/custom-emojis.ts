export const DISCORD_CUSTOM_EMOJIS = {
  audia_ai: {
    id: "1571879222908031078",
    name: "Audia_AI",
    url: "/emojis/1571879222908031078.png",
    alt: "Audia AI",
    discordFormat: "<:Audia_AI:1571879222908031078>",
    animated: false,
  },
  developer: {
    id: "1562591562754424872",
    name: "developer",
    url: "/emojis/1562591562754424872.png",
    alt: "SyncInk Developer Role Badge",
    discordFormat: "<:developer:1562591562754424872>",
    animated: false,
  },
  staff: {
    id: "1562591917295009802",
    name: "staff",
    url: "/emojis/1562591917295009802.png",
    alt: "SyncInk Staff Role Badge",
    discordFormat: "<:staff:1562591917295009802>",
    animated: false,
  },
  region: {
    id: "1562591209543966831",
    name: "region",
    url: "/emojis/1562591209543966831.gif",
    alt: "Region Flag",
    discordFormat: "<a:region:1562591209543966831>",
    animated: true,
  },
  experience: {
    id: "1562588852324143125",
    name: "experience",
    url: "/emojis/1562588852324143125.png",
    alt: "Experience",
    discordFormat: "<:experience:1562588852324143125>",
    animated: false,
  },
  scenario1: {
    id: "1520914584012328961",
    name: "syncwarning",
    url: "/emojis/1520914584012328961.gif",
    alt: "SyncInk Warning Indicator",
    discordFormat: "<a:syncwarning:1520914584012328961>",
    animated: true,
  },
  scenario2: {
    id: "1562587869762158762",
    name: "argument",
    url: "/emojis/1562587869762158762.png",
    alt: "Argument / Dispute",
    discordFormat: "<:argument:1562587869762158762>",
    animated: false,
  },
  scenario3: {
    id: "1562590696337047744",
    name: "admin",
    url: "/emojis/1562590696337047744.png",
    alt: "Administrator Role Badge",
    discordFormat: "<:admin:1562590696337047744>",
    animated: false,
  },
  verified: {
    id: "1560001214316544092",
    name: "verified",
    url: "/emojis/1560001214316544092.png",
    alt: "Verified Member Badge",
    discordFormat: "<:verified:1560001214316544092>",
    animated: false,
  },
  booster: {
    id: "1560008772469002291",
    name: "booster",
    url: "/emojis/1560008772469002291.png",
    alt: "Server Booster Badge",
    discordFormat: "<:booster:1560008772469002291>",
    animated: false,
  },
  admin: {
    id: "1513805305492799508",
    name: "sync_admin",
    url: "/emojis/1513805305492799508.png",
    alt: "SyncInk Administrator",
    discordFormat: "<:sync_admin:1513805305492799508>",
    animated: false,
  },
  owner: {
    id: "1513803214674464788",
    name: "sync_owner",
    url: "/emojis/1513803214674464788.png",
    alt: "SyncInk Server Owner",
    discordFormat: "<:sync_owner:1513803214674464788>",
    animated: false,
  },
} as const;

export function getLocalEmojiUrl(id: string, animated = false): string {
  const known = Object.values(DISCORD_CUSTOM_EMOJIS).find((e) => e.id === id);
  if (known) return known.url;
  const cleanId = id.replace(/[^0-9]/g, "");
  return `/emojis/${cleanId}.${animated ? "gif" : "png"}`;
}

export function getRoleCustomEmojiUrl(roleType?: string): string {
  switch (roleType) {
    case "owner":
      return DISCORD_CUSTOM_EMOJIS.owner.url;
    case "admin":
      return DISCORD_CUSTOM_EMOJIS.admin.url;
    case "staff":
      return DISCORD_CUSTOM_EMOJIS.staff.url;
    case "developer":
      return DISCORD_CUSTOM_EMOJIS.developer.url;
    case "booster":
      return DISCORD_CUSTOM_EMOJIS.booster.url;
    case "verified":
      return DISCORD_CUSTOM_EMOJIS.verified.url;
    default:
      return "";
  }
}
