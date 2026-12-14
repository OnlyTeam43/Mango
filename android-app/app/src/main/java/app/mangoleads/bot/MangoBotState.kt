package app.mangoleads.bot

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.CopyOnWriteArrayList

data class ChatScreenMessage(
    val sender: String,
    val text: String
)

data class MobileContact(
    val id: String,
    val name: String,
    val phone: String,
    val socialDetail: String,
    val about: String,
    val approxDealPrice: String,
    val socialTag: String,
    val avatarPath: String = ""
)

data class MobileNote(
    val id: String,
    val title: String,
    val body: String,
    val fontFamily: String = "sans",
    val updatedAt: String
)

data class ScrapedMember(
    val phone: String,
    val displayName: String = ""
)

data class ScrapedGroup(
    val id: String,
    val groupName: String,
    val updatedAt: String,
    val members: List<ScrapedMember>
)

data class BotLiveSnapshot(
    val unreadCount: Int = 0,
    val contactName: String = "Open any chat in WhatsApp / IG",
    val phone: String = "",
    val instagramHandle: String = "",
    val isUnsavedNumber: Boolean = false,
    val suggestedName: String = "",
    val channel: String = "whatsapp",
    val messageCount: Int = 0,
    val aiScore: Int = 0,
    val sentiment: String = "neutral",
    val draftedReply: String = "",
    val statusText: String = "MONGA ready — open a chat",
    val persistedToCloud: Boolean = false
)

object MangoBotState {
    private const val PREF_NAME = "mangoleads_bot_prefs"
    private const val KEY_BOT_ENABLED = "bot_enabled"
    private const val KEY_SERVER_URL = "server_url"
    private const val KEY_TOKEN = "pairing_token"
    private const val KEY_GEMINI_KEY = "gemini_api_key"
    private const val KEY_CONTACTS_JSON = "mobile_contacts_json"
    private const val KEY_NOTES_JSON = "mobile_notes_json"
    private const val KEY_SCRAPED_GROUPS_JSON = "scraped_groups_json"
    private const val KEY_GROUP_SCRAPE_ENABLED = "group_scrape_enabled"

    const val DEFAULT_SERVER_URL = "https://mangoleads.vercel.app"

    @Volatile
    var snapshot: BotLiveSnapshot = BotLiveSnapshot()
        private set

    private val listeners = CopyOnWriteArrayList<(BotLiveSnapshot) -> Unit>()
    private val contactListeners = CopyOnWriteArrayList<(List<MobileContact>) -> Unit>()
    private val noteListeners = CopyOnWriteArrayList<(List<MobileNote>) -> Unit>()
    private val scrapperListeners = CopyOnWriteArrayList<(List<ScrapedGroup>) -> Unit>()

    fun addListener(listener: (BotLiveSnapshot) -> Unit) {
        listeners.add(listener)
        listener(snapshot)
    }

    fun removeListener(listener: (BotLiveSnapshot) -> Unit) {
        listeners.remove(listener)
    }

    fun addContactListener(context: Context, listener: (List<MobileContact>) -> Unit) {
        contactListeners.add(listener)
        listener(getContacts(context))
    }

    fun addNoteListener(context: Context, listener: (List<MobileNote>) -> Unit) {
        noteListeners.add(listener)
        listener(getNotes(context))
    }

    fun addScrapperListener(context: Context, listener: (List<ScrapedGroup>) -> Unit) {
        scrapperListeners.add(listener)
        listener(getScrapedGroups(context))
    }

    fun getScrapedGroups(context: Context): List<ScrapedGroup> {
        val raw = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_SCRAPED_GROUPS_JSON, null)
        if (raw.isNullOrBlank()) return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            val list = mutableListOf<ScrapedGroup>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                val memArr = obj.optJSONArray("members") ?: JSONArray()
                val members = mutableListOf<ScrapedMember>()
                for (j in 0 until memArr.length()) {
                    val mObj = memArr.getJSONObject(j)
                    members.add(
                        ScrapedMember(
                            phone = mObj.optString("phone"),
                            displayName = mObj.optString("displayName", "")
                        )
                    )
                }
                list.add(
                    ScrapedGroup(
                        id = obj.optString("id"),
                        groupName = obj.optString("groupName"),
                        updatedAt = obj.optString("updatedAt", "Today"),
                        members = members
                    )
                )
            }
            list
        }.getOrElse { emptyList() }
    }

    fun saveScrapedGroups(context: Context, list: List<ScrapedGroup>) {
        val arr = JSONArray()
        list.forEach { g ->
            val memArr = JSONArray()
            g.members.forEach { m ->
                memArr.put(
                    JSONObject().apply {
                        put("phone", m.phone)
                        put("displayName", m.displayName)
                    }
                )
            }
            arr.put(
                JSONObject().apply {
                    put("id", g.id)
                    put("groupName", g.groupName)
                    put("updatedAt", g.updatedAt)
                    put("members", memArr)
                }
            )
        }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_SCRAPED_GROUPS_JSON, arr.toString())
            .apply()
        for (l in scrapperListeners) l(list)
    }

    fun mergeScrapedGroup(
        context: Context,
        groupName: String,
        incoming: List<ScrapedMember>
    ): Pair<ScrapedGroup, Int> {
        val cleanName = groupName.trim().ifBlank { "WhatsApp Group" }
        val existing = getScrapedGroups(context).toMutableList()
        val idx = existing.indexOfFirst { it.groupName.equals(cleanName, ignoreCase = true) }
        val byDigits = linkedMapOf<String, ScrapedMember>()
        if (idx >= 0) {
            existing[idx].members.forEach { m ->
                val d = m.phone.replace(Regex("[^\\d]"), "")
                if (d.length >= 8) byDigits[d] = m
            }
        }
        var added = 0
        for (m in incoming) {
            val d = m.phone.replace(Regex("[^\\d]"), "")
            if (d.length !in 8..15) continue
            val normalizedPhone = if (m.phone.trim().startsWith("+")) "+$d" else m.phone.trim()
            val prev = byDigits[d]
            if (prev == null) {
                added += 1
                byDigits[d] = ScrapedMember(normalizedPhone, m.displayName.trim())
            } else if (prev.displayName.isBlank() && m.displayName.isNotBlank()) {
                byDigits[d] = prev.copy(displayName = m.displayName.trim())
            }
        }
        val group = ScrapedGroup(
            id = if (idx >= 0) existing[idx].id else "grp_${System.currentTimeMillis()}",
            groupName = cleanName,
            updatedAt = java.text.SimpleDateFormat("dd MMM HH:mm", java.util.Locale.getDefault())
                .format(java.util.Date()),
            members = byDigits.values.toList()
        )
        if (idx >= 0) existing.removeAt(idx)
        existing.add(0, group)
        saveScrapedGroups(context, existing)
        return group to added
    }

    fun deleteScrapedGroup(context: Context, groupId: String) {
        saveScrapedGroups(context, getScrapedGroups(context).filterNot { it.id == groupId })
    }

    fun extractPhonesFromText(raw: String): List<ScrapedMember> {
        val regex = Regex("\\+?\\d[\\d\\s().-]{6,18}\\d")
        val seen = linkedSetOf<String>()
        val out = mutableListOf<ScrapedMember>()
        for (rawLine in raw.lines()) {
            val line = rawLine.trim()
            if (line.isBlank()) continue
            val matches = regex.findAll(line).toList()
            for (match in matches) {
                val matched = match.value.trim()
                val digits = matched.replace(Regex("[^\\d]"), "")
                if (digits.length !in 8..15) continue
                if (matched.matches(Regex("^\\d{4}[-/]\\d{2}[-/]\\d{2}$"))) continue
                if (!seen.add(digits)) continue
                val formatted = if (matched.startsWith("+")) "+$digits"
                else if (digits.length == 10) "+91$digits" else "+$digits"
                val rem = line.replace(match.value, " ").replace(Regex("[~|,:;\\-•]+"), " ").trim()
                val name = if (rem.length in 2..48 && !rem.matches(Regex("^\\d+$"))) rem else ""
                out.add(ScrapedMember(formatted, name))
            }
        }
        return out
    }

    fun isGroupScrapeEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_GROUP_SCRAPE_ENABLED, false)

    fun setGroupScrapeEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_GROUP_SCRAPE_ENABLED, enabled).apply()
    }

    fun getNotes(context: Context): List<MobileNote> {
        val raw = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_NOTES_JSON, null)
        if (raw.isNullOrBlank()) return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            val list = mutableListOf<MobileNote>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                val id = obj.optString("id")
                val title = obj.optString("title")
                if (id == "n_1" && title == "Sales Call & WhatsApp Playbook") continue
                list.add(
                    MobileNote(
                        id = id,
                        title = title,
                        body = obj.optString("body"),
                        fontFamily = obj.optString("fontFamily", "sans"),
                        updatedAt = obj.optString("updatedAt", "Today")
                    )
                )
            }
            list
        }.getOrElse { emptyList() }
    }

    fun saveNotes(context: Context, list: List<MobileNote>) {
        val arr = JSONArray()
        list.forEach { n ->
            arr.put(
                JSONObject().apply {
                    put("id", n.id)
                    put("title", n.title)
                    put("body", n.body)
                    put("fontFamily", n.fontFamily)
                    put("updatedAt", n.updatedAt)
                }
            )
        }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_NOTES_JSON, arr.toString())
            .apply()
        for (l in noteListeners) l(list)
    }

    fun upsertNote(context: Context, note: MobileNote) {
        val existing = getNotes(context).toMutableList()
        val idx = existing.indexOfFirst { it.id == note.id }
        if (idx >= 0) existing[idx] = note else existing.add(0, note)
        saveNotes(context, existing)
    }

    fun deleteNote(context: Context, id: String) {
        saveNotes(context, getNotes(context).filterNot { it.id == id })
    }

    fun updateSnapshot(transform: (BotLiveSnapshot) -> BotLiveSnapshot) {
        val next = transform(snapshot)
        snapshot = next
        for (l in listeners) l(next)
    }

    fun getContacts(context: Context): List<MobileContact> {
        val raw = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_CONTACTS_JSON, null)
        if (raw.isNullOrBlank()) return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            val list = mutableListOf<MobileContact>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                val id = obj.optString("id")
                val about = obj.optString("about")
                if ((id == "c_ananya" && about.contains("Glow Studio")) ||
                    (id == "c_rohan" && about.contains("FitPulse"))
                ) continue
                list.add(
                    MobileContact(
                        id = id,
                        name = obj.optString("name"),
                        phone = obj.optString("phone"),
                        socialDetail = obj.optString("socialDetail"),
                        about = about,
                        approxDealPrice = obj.optString("approxDealPrice"),
                        socialTag = obj.optString("socialTag", "WhatsApp"),
                        avatarPath = obj.optString("avatarPath", "")
                    )
                )
            }
            list
        }.getOrElse { emptyList() }
    }

    fun saveContacts(context: Context, list: List<MobileContact>) {
        val arr = JSONArray()
        list.forEach { c ->
            arr.put(
                JSONObject().apply {
                    put("id", c.id)
                    put("name", c.name)
                    put("phone", c.phone)
                    put("socialDetail", c.socialDetail)
                    put("about", c.about)
                    put("approxDealPrice", c.approxDealPrice)
                    put("socialTag", c.socialTag)
                    put("avatarPath", c.avatarPath)
                }
            )
        }
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_CONTACTS_JSON, arr.toString())
            .apply()

        for (l in contactListeners) l(list)
    }

    fun upsertContact(context: Context, contact: MobileContact) {
        val existing = getContacts(context).toMutableList()
        val idx = existing.indexOfFirst {
            it.id == contact.id ||
                (contact.phone.isNotBlank() && it.phone.replace(Regex("[^\\d]"), "") == contact.phone.replace(Regex("[^\\d]"), "")) ||
                (contact.socialDetail.isNotBlank() && it.socialDetail.equals(contact.socialDetail, ignoreCase = true))
        }
        if (idx >= 0) {
            existing[idx] = contact
        } else {
            existing.add(0, contact)
        }
        saveContacts(context, existing)
    }

    fun isBotEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_BOT_ENABLED, true)

    fun setBotEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit().putBoolean(KEY_BOT_ENABLED, enabled).apply()
    }

    fun getServerUrl(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_SERVER_URL, DEFAULT_SERVER_URL)
            ?.ifBlank { DEFAULT_SERVER_URL } ?: DEFAULT_SERVER_URL

    fun setServerUrl(context: Context, url: String) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit().putString(KEY_SERVER_URL, url.trim().ifBlank { DEFAULT_SERVER_URL }).apply()
    }

    fun getPairingToken(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_TOKEN, "") ?: ""

    fun setPairingToken(context: Context, token: String) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit().putString(KEY_TOKEN, token.trim()).apply()
    }

    fun getGeminiApiKey(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_GEMINI_KEY, "") ?: ""

    fun setGeminiApiKey(context: Context, key: String) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit().putString(KEY_GEMINI_KEY, key.trim()).apply()
    }
}
