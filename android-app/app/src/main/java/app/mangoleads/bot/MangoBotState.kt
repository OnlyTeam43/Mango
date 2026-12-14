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

data class BotLiveSnapshot(
    val unreadCount: Int = 0,
    val contactName: String = "Open any chat in WhatsApp / IG",
    val channel: String = "whatsapp",
    val aiScore: Int = 0,
    val sentiment: String = "neutral",
    val draftedReply: String = "",
    val statusText: String = "Waiting for open chat",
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

    const val DEFAULT_SERVER_URL = "https://mangoleads.vercel.app"

    @Volatile
    var snapshot: BotLiveSnapshot = BotLiveSnapshot()
        private set

    private val listeners = CopyOnWriteArrayList<(BotLiveSnapshot) -> Unit>()
    private val contactListeners = CopyOnWriteArrayList<(List<MobileContact>) -> Unit>()
    private val noteListeners = CopyOnWriteArrayList<(List<MobileNote>) -> Unit>()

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

    private fun starterNotes(): List<MobileNote> = listOf(
        MobileNote(
            id = "n_1",
            title = "Sales Call & WhatsApp Playbook",
            body = "# Daily Lead Routine\n## Qualification Steps\n[ ] Check unread Instagram & WhatsApp leads\n[x] Set up Brand Memory pricing rules\n==Important: Confirm budget before booking demo==",
            fontFamily = "sans",
            updatedAt = "Today"
        )
    )

    fun getNotes(context: Context): List<MobileNote> {
        val raw = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_NOTES_JSON, null)
        if (raw.isNullOrBlank()) return starterNotes()
        return runCatching {
            val arr = JSONArray(raw)
            val list = mutableListOf<MobileNote>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                list.add(
                    MobileNote(
                        id = obj.optString("id"),
                        title = obj.optString("title"),
                        body = obj.optString("body"),
                        fontFamily = obj.optString("fontFamily", "sans"),
                        updatedAt = obj.optString("updatedAt", "Today")
                    )
                )
            }
            list
        }.getOrElse { starterNotes() }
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

    private fun starterContacts(): List<MobileContact> = listOf(
        MobileContact(
            id = "c_ananya",
            name = "Ananya Sharma",
            phone = "+919820144120",
            socialDetail = "@ananya.glowstudio",
            about = "Glow Studio D2C · Wants IG DM to WhatsApp reply flow",
            approxDealPrice = "49990",
            socialTag = "Instagram DM"
        ),
        MobileContact(
            id = "c_rohan",
            name = "Rohan Malhotra",
            phone = "+919811277091",
            socialDetail = "@fitpulse.coaching",
            about = "FitPulse · Meta Click-to-WhatsApp ads lead qualification",
            approxDealPrice = "47990",
            socialTag = "WhatsApp"
        )
    )

    fun getContacts(context: Context): List<MobileContact> {
        val raw = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_CONTACTS_JSON, null)
        if (raw.isNullOrBlank()) return starterContacts()
        return runCatching {
            val arr = JSONArray(raw)
            val list = mutableListOf<MobileContact>()
            for (i in 0 until arr.length()) {
                val obj = arr.getJSONObject(i)
                list.add(
                    MobileContact(
                        id = obj.optString("id"),
                        name = obj.optString("name"),
                        phone = obj.optString("phone"),
                        socialDetail = obj.optString("socialDetail"),
                        about = obj.optString("about"),
                        approxDealPrice = obj.optString("approxDealPrice"),
                        socialTag = obj.optString("socialTag", "WhatsApp"),
                        avatarPath = obj.optString("avatarPath", "")
                    )
                )
            }
            list
        }.getOrElse { starterContacts() }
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
