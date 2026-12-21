import discord
from discord.ext import commands, tasks
import asyncio
import os
import io
import re
from utils.logger import log
from database import db
from utils.ui import SyncInkEmbed

REPORT_CHANNEL_ID = 1541796896199417906
SUPPORT_MANAGER_ROLE_ID = 1520854378192572546
TARGET_GUILD_ID = 1520457643842342912

# Mirror of dashboard explicit-content rules (report-automod.ts /
# attachment-scan.ts). Keep the domain list in sync.
ADULT_DOMAINS = [
    "pornhub.com", "pornhub.net", "ypncdn.com", "phncdn.com",
    "xvideos.com", "xnxx.com", "xhamster.com", "redtube.com",
    "youporn.com", "onlyfans.com", "fansly.com", "chaturbate.com",
    "stripchat.com", "livejasmin.com", "brazzers.com", "bangbros.com",
    "spankbang.com", "eporner.com", "tnaflix.com", "motherless.com",
    "rule34.xxx", "e621.net", "nhentai.net", "hanime.tv",
    "porn.com", "sex.com", "adultfriendfinder.com", "fetlife.com",
]
EXPLICIT_FILENAME = re.compile(r"(porn|xxx|nsfw|nude|naked|sex|hentai|onlyfans|erotic|adult|boobs|pussy|dick|cock|fuck)", re.I)
SKIN_HOLD_THRESHOLD = 0.30
STRIKE_LIMIT = 3


def _contains_explicit_link(text: str) -> bool:
    lower = (text or "").lower()
    return any(domain in lower for domain in ADULT_DOMAINS)


def _skin_ratio(data: bytes) -> float | None:
    """Skin-tone pixel ratio via Pillow, or None if undecodable.
    Heuristic only — held for staff review, never auto-deleted."""
    try:
        from PIL import Image
        img = Image.open(io.BytesIO(data)).convert("RGB")
        img.thumbnail((160, 160))
        pixels = list(img.getdata())
        if not pixels:
            return None
        skin = 0
        for r, g, b in pixels:
            mx, mn = max(r, g, b), min(r, g, b)
            if not (r > 95 and g > 40 and b > 20 and mx - mn > 15 and abs(r - g) > 15 and r > g and r > b):
                continue
            cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
            cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
            if 77 <= cb <= 127 and 133 <= cr <= 173:
                skin += 1
        return skin / len(pixels)
    except Exception:
        return None


class ReportDeskCog(commands.Cog):
    """
    Two-way synchronization between Discord support threads
    and the web-based Data Loss Recovery Desk.
    """
    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.reconcile_loop.start()
        self.expiry_loop.start()

    def cog_unload(self):
        self.reconcile_loop.cancel()
        self.expiry_loop.cancel()

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message):
        """
        Listens for staff replies typed directly inside a Discord report thread,
        and synchronizes them instantly into the website chat database.
        """
        # Ignore bots, DMs, and webhook echoes
        if message.author.bot or message.webhook_id is not None or message.guild is None:
            return

        # Check if message is within a thread under the target report channel
        if not isinstance(message.channel, discord.Thread):
            return

        if message.channel.parent_id != REPORT_CHANNEL_ID:
            return

        thread_id = str(message.channel.id)

        try:
            # Look up corresponding report in database
            report = await db.fetchrow(
                "SELECT id, status, user_id FROM data_loss_reports WHERE discord_thread_id = $1",
                thread_id
            )
            if not report:
                return

            # A closed/expired chat is locked everywhere (the website blocks
            # new messages too) — do not sync Discord posts into it.
            if str(report["status"] or "").upper() in ("CLOSED", "EXPIRED"):
                log.info(f"[ReportDesk] Ignored Discord message in locked report #{report['id']} ({report['status']})")
                return

            # Check if this message was already stored
            existing = await db.fetchrow(
                "SELECT id FROM report_chat_messages WHERE discord_message_id = $1",
                str(message.id)
            )
            if existing:
                return

            # Determine sender role
            is_owner = (message.author.id == 930306512864280607) or (message.author.id == message.guild.owner_id)
            is_admin = is_owner or message.author.guild_permissions.administrator
            is_staff = is_admin or any("staff" in r.name.lower() or "mod" in r.name.lower() or "support" in r.name.lower() for r in message.author.roles)

            if is_owner:
                sender_role = "OWNER"
            elif is_admin:
                sender_role = "ADMIN"
            elif is_staff:
                sender_role = "STAFF"
            else:
                sender_role = "USER"

            is_staff_reply = (sender_role != "USER")

            # Bans + explicit-content stopper for non-staff Discord posts.
            # Tables are created by the dashboard; guard so sync never
            # breaks before they exist.
            attachment_status = "APPROVED"
            attachment_hold_reason = None
            if not is_staff_reply:
                try:
                    banned = await db.fetchrow(
                        "SELECT user_id FROM support_bans WHERE user_id = $1",
                        str(message.author.id),
                    )
                except Exception:
                    banned = None
                if banned:
                    log.info(f"[ReportDesk] Ignored Discord message from banned user {message.author.id} in report #{report['id']}")
                    return
                if _contains_explicit_link(message.content or ""):
                    try:
                        await message.delete()
                    except Exception:
                        pass
                    await self._record_strike(report, message.author.id, "explicit_link")
                    return

            # Extract attachment if present
            attachment_url = None
            attachment_name = None
            attachment_type = None
            attachment_size = None

            if message.attachments:
                att = message.attachments[0]
                attachment_url = att.url
                attachment_name = att.filename
                attachment_type = att.content_type or "attachment"
                attachment_size = att.size
                if not is_staff_reply and (attachment_type or "").startswith("image/"):
                    if EXPLICIT_FILENAME.search(attachment_name or ""):
                        try:
                            await message.delete()
                        except Exception:
                            pass
                        await self._record_strike(report, message.author.id, "explicit_attachment")
                        return
                    try:
                        data = await att.read()
                        ratio = _skin_ratio(data)
                    except Exception:
                        ratio = None
                    if ratio is None or ratio >= SKIN_HOLD_THRESHOLD:
                        # Held: synced to web chat masked/blurred until
                        # staff approve; Discord copy stays for review.
                        attachment_status = "HELD"
                        attachment_hold_reason = "Image held for staff review by the explicit-content filter."
                    

            content = message.content.strip() if message.content else ""
            if not content and attachment_url:
                content = "(Sent an attachment)"

            avatar_hash = message.author.avatar.key if message.author.avatar else None

            # Insert into database
            await db.execute(
                """
                INSERT INTO report_chat_messages (
                    report_id, sender_id, sender_name, sender_avatar,
                    sender_role, message, is_staff_reply, attachment_url,
                    attachment_name, attachment_type, attachment_size,
                    discord_message_id, message_type, attachment_status, attachment_hold_reason
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'CHAT', $13, $14)
                """,
                report["id"],
                str(message.author.id),
                message.author.display_name or message.author.name,
                avatar_hash,
                sender_role,
                content,
                is_staff_reply,
                attachment_url,
                attachment_name,
                attachment_type,
                attachment_size,
                str(message.id),
                attachment_status,
                attachment_hold_reason
            )

            # Update report timestamp and the 24h session clock, mirroring
            # the website: a staff reply starts the user's 24h response
            # window, a reply from the case owner clears it. Guarded so a
            # missing session column can never break message sync.
            try:
                if str(message.author.id) == str(report["user_id"]):
                    await db.execute(
                        "UPDATE data_loss_reports SET updated_at = CURRENT_TIMESTAMP, session_deadline_at = NULL WHERE id = $1",
                        report["id"]
                    )
                elif is_staff_reply:
                    await db.execute(
                        "UPDATE data_loss_reports SET updated_at = CURRENT_TIMESTAMP, session_deadline_at = CURRENT_TIMESTAMP + INTERVAL '24 hours' WHERE id = $1",
                        report["id"]
                    )
                else:
                    await db.execute(
                        "UPDATE data_loss_reports SET updated_at = CURRENT_TIMESTAMP WHERE id = $1",
                        report["id"]
                    )
            except Exception:
                await db.execute(
                    "UPDATE data_loss_reports SET updated_at = CURRENT_TIMESTAMP WHERE id = $1",
                    report["id"]
                )

            # Add reaction on Discord to indicate synced status
            try:
                await message.add_reaction("✅")
            except Exception:
                pass

            log.info(f"[ReportDesk] Synced Discord message {message.id} from {message.author} to report #{report['id']}")

        except Exception as e:
            log.error(f"[ReportDesk] Error syncing message from Discord thread: {e}", exc_info=True)

    async def _record_strike(self, report, user_id, code: str):
        """Record a strike; at the limit lock uploads + close the case."""
        try:
            await db.execute(
                "INSERT INTO support_strikes (user_id, report_id, code) VALUES ($1, $2, $3)",
                str(user_id), report["id"], code,
            )
            count = await db.fetchval(
                "SELECT COUNT(*) FROM support_strikes WHERE user_id = $1", str(user_id)
            )
        except Exception:
            return
        if count and int(count) >= STRIKE_LIMIT:
            try:
                await db.execute(
                    """UPDATE data_loss_reports
                       SET attachments_allowed = FALSE, status = 'CLOSED',
                           session_deadline_at = NULL, updated_at = CURRENT_TIMESTAMP
                       WHERE id = $1 AND UPPER(status) NOT IN ('CLOSED', 'EXPIRED')""",
                    report["id"],
                )
                await db.execute(
                    """INSERT INTO report_chat_messages (
                           report_id, sender_id, sender_name, sender_avatar,
                           sender_role, message, is_staff_reply, message_type
                       ) VALUES ($1, 'system', 'SyncInk System', NULL, 'ADMIN', $2, TRUE, 'SYSTEM')""",
                    report["id"],
                    f"This case was closed automatically after {STRIKE_LIMIT} automod strikes for explicit or abusive content. Further violations will result in a permanent ban from SyncInk support.",
                )
            except Exception:
                pass

    @tasks.loop(seconds=30)
    async def reconcile_loop(self):
        """
        Safety background worker: ensures any report created while the bot or webhook
        was restarting gets a Discord thread created and existing messages mirrored.
        """
        try:
            unthreaded = await db.fetch(
                """
                SELECT * FROM data_loss_reports 
                WHERE discord_thread_id IS NULL AND UPPER(status) IN ('OPEN', 'IN_PROGRESS')
                ORDER BY id ASC LIMIT 2
                """
            )
            if not unthreaded:
                return

            channel = self.bot.get_channel(REPORT_CHANNEL_ID)
            if not channel:
                try:
                    channel = await self.bot.fetch_channel(REPORT_CHANNEL_ID)
                except Exception:
                    return

            for report in unthreaded:
                safe_title = (report["title"] or "Incident").replace("\n", " ")[:35]
                safe_user = (report["username"] or "Member")[:20]
                thread_name = f"{report['report_code']} • {safe_user} • {safe_title}"

                try:
                    # Create thread
                    thread = await channel.create_thread(
                        name=thread_name,
                        auto_archive_duration=1440,
                        type=discord.ChannelType.public_thread,
                        reason=f"SyncInk Data Loss Report #{report['report_code']}"
                    )

                    await db.execute(
                        "UPDATE data_loss_reports SET discord_thread_id = $1 WHERE id = $2",
                        str(thread.id), report["id"]
                    )

                    # Post Overview
                    color = 0xef4444 if report["priority"] == "CRITICAL" else 0xf59e0b
                    overview = discord.Embed(
                        title=f"<a:syncwarning:1520914584012328961> Data Loss & Recovery Report — #{report['report_code']}",
                        description=f"**Subject:** {report['title']}",
                        color=color
                    )
                    overview.add_field(name="<:staff:1562591917295009802> Submitter", value=f"<@{report['user_id']}> (`{report['username']}`)", inline=True)
                    overview.add_field(name="<a:region:1562591209543966831> Target Server", value=f"**{report['guild_name'] or 'Server'}**\n`{report['guild_id']}`", inline=True)
                    overview.add_field(name="<:developer:1562591562754424872> Affected Bot", value=f"`{report['bot_target']}`", inline=True)
                    overview.add_field(name="<:argument:1562587869762158762> Category", value=f"`{report['category']}`", inline=True)
                    overview.add_field(name="Priority", value=f"`{report['priority']}`", inline=True)
                    overview.add_field(name="Incident Date", value=f"`{report['incident_date'] or 'N/A'}`", inline=True)
                    overview.add_field(name="<:admin:1562590696337047744> Affected Channels", value=report["affected_channels"] or "None noted", inline=False)
                    overview.add_field(name="<:experience:1562588852324143125> Incident Statement", value=f"```\n{(report['description'] or '')[:1000]}\n```", inline=False)
                    overview.set_footer(text="SyncInk Support Desk", icon_url="https://syncink.site/syncink-main-logo.png")

                    await thread.send(content=f"**New Support Case Filed** — <@&{SUPPORT_MANAGER_ROLE_ID}>", embed=overview)
                    log.info(f"[ReportDesk] Reconciled and created thread {thread.id} for report #{report['id']}")

                except Exception as ex:
                    log.error(f"[ReportDesk] Failed to reconcile thread for report #{report['id']}: {ex}")

        except Exception as e:
            log.debug(f"[ReportDesk] Reconcile loop tick error: {e}")

    @reconcile_loop.before_loop
    async def before_reconcile(self):
        await self.bot.wait_until_ready()

    async def _archive_report_thread(self, report, notify: bool) -> bool:
        """Archive + lock a report's Discord thread. True when the thread is
        closed (or already gone / never existed), False on a real failure."""
        thread_id = report["discord_thread_id"]
        if not thread_id:
            return True
        try:
            thread = self.bot.get_channel(int(thread_id))
            if thread is None:
                thread = await self.bot.fetch_channel(int(thread_id))
            if notify:
                await thread.send(
                    f"**Session Expired** — Case **#{report['report_code']}** expired automatically "
                    "because no reply was received within 24 hours. This thread is now archived and "
                    "locked. Support staff can reopen the case from the dashboard if needed."
                )
            await thread.edit(
                archived=True,
                locked=True,
                reason=f"SyncInk case #{report['report_code']} expired after 24h without user response",
            )
            return True
        except discord.NotFound:
            return True  # Thread was deleted — nothing left to close.
        except Exception as e:
            log.error(f"[ReportDesk] Failed to archive thread {thread_id} for report #{report['id']}: {e}")
            return False

    @tasks.loop(minutes=5)
    async def expiry_loop(self):
        """
        Proactive 24h session expiry. The dashboard enforces expiry lazily
        when a case is opened; this sweep makes sure a session still expires
        — and its Discord thread is archived + locked — even if nobody ever
        opens the case again. Same rule and atomic transition as the
        dashboard (report-session.ts), so the two can never double-expire.
        """
        try:
            # Session columns are created by the dashboard; skip quietly
            # until they exist.
            has_columns = await db.fetchval(
                """
                SELECT COUNT(*) FROM information_schema.columns
                WHERE table_name = 'data_loss_reports'
                  AND column_name IN ('session_deadline_at', 'session_expired_at',
                                      'discord_close_pending', 'discord_close_attempted_at')
                """
            )
            if not has_columns or int(has_columns) < 4:
                return

            due = await db.fetch(
                """
                SELECT r.id
                FROM data_loss_reports r
                WHERE UPPER(r.status) IN ('OPEN', 'IN_PROGRESS')
                  AND (
                    (r.session_deadline_at IS NOT NULL AND r.session_deadline_at <= CURRENT_TIMESTAMP)
                    OR (
                      r.session_deadline_at IS NULL
                      AND EXISTS (
                        SELECT 1 FROM report_chat_messages m
                        WHERE m.report_id = r.id AND m.message_type = 'CHAT' AND m.deleted_at IS NULL
                          AND m.is_staff_reply = TRUE AND m.sender_id <> r.user_id
                          AND m.created_at <= CURRENT_TIMESTAMP - INTERVAL '24 hours'
                          AND NOT EXISTS (
                            SELECT 1 FROM report_chat_messages u
                            WHERE u.report_id = r.id AND u.message_type = 'CHAT' AND u.deleted_at IS NULL
                              AND u.sender_id = r.user_id AND u.created_at >= m.created_at
                          )
                      )
                    )
                  )
                ORDER BY r.id ASC
                LIMIT 50
                """
            )

            for candidate in due or []:
                # Claim the transition atomically; if the dashboard (or a
                # concurrent tick) already expired it, this returns nothing.
                claimed = await db.fetchrow(
                    """
                    UPDATE data_loss_reports
                    SET status = 'EXPIRED',
                        session_expired_at = CURRENT_TIMESTAMP,
                        session_deadline_at = NULL,
                        discord_close_pending = (discord_thread_id IS NOT NULL),
                        updated_at = CURRENT_TIMESTAMP
                    WHERE id = $1 AND UPPER(status) IN ('OPEN', 'IN_PROGRESS')
                    RETURNING *
                    """,
                    candidate["id"],
                )
                if not claimed:
                    continue

                try:
                    await db.execute(
                        """
                        INSERT INTO report_chat_messages (
                            report_id, sender_id, sender_name, sender_avatar,
                            sender_role, message, is_staff_reply, message_type
                        ) VALUES ($1, 'system', 'SyncInk System', NULL, 'ADMIN', $2, TRUE, 'SYSTEM')
                        """,
                        claimed["id"],
                        "This chat session expired automatically because no reply was received within 24 hours. Support staff can reopen the case if you still need help.",
                    )
                except Exception:
                    pass

                closed = await self._archive_report_thread(claimed, notify=True)
                await db.execute(
                    """
                    UPDATE data_loss_reports
                    SET discord_close_pending = $1, discord_close_attempted_at = CURRENT_TIMESTAMP
                    WHERE id = $2
                    """,
                    not closed,
                    claimed["id"],
                )
                log.info(f"[ReportDesk] Expired report #{claimed['id']} (#{claimed['report_code']}); Discord thread closed: {closed}")

            # Retry thread closes that previously failed (e.g. the bot was
            # missing Manage Threads), throttled like the dashboard.
            pending = await db.fetch(
                """
                SELECT * FROM data_loss_reports
                WHERE UPPER(status) = 'EXPIRED'
                  AND discord_close_pending = TRUE
                  AND discord_thread_id IS NOT NULL
                  AND (discord_close_attempted_at IS NULL
                       OR discord_close_attempted_at <= CURRENT_TIMESTAMP - INTERVAL '5 minutes')
                ORDER BY id ASC
                LIMIT 20
                """
            )
            for report in pending or []:
                closed = await self._archive_report_thread(report, notify=False)
                await db.execute(
                    """
                    UPDATE data_loss_reports
                    SET discord_close_pending = $1, discord_close_attempted_at = CURRENT_TIMESTAMP
                    WHERE id = $2
                    """,
                    not closed,
                    report["id"],
                )

        except Exception as e:
            log.debug(f"[ReportDesk] Expiry loop tick error: {e}")

    @expiry_loop.before_loop
    async def before_expiry(self):
        await self.bot.wait_until_ready()

async def setup(bot: commands.Bot):
    await bot.add_cog(ReportDeskCog(bot))
