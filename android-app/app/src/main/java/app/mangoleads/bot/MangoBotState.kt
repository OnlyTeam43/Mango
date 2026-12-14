package app.mangoleads.bot

import android.content.Context
import java.util.concurrent.CopyOnWriteArrayList

data class ChatScreenMessage(
    val sender: String,
    val text: String
)

data class BotLiveSnapshot(
    val unreadCount: Int = 0,
    val contactName: String = "No chat opened yet",
    val channel: String = "whatsapp",
    val aiScore: Int = 0,
    val sentiment: String = "neutral",
    val draftedReply: String = "",
    val statusText: String = "Open WhatsApp or Instagram and tap a chat",
    val persistedToCloud: Boolean = false
)

object MangoBotState {
    private const val PREF_NAME = "mangoleads_bot_prefs"
    private const val KEY_BOT_ENABLED = "bot_enabled"
    private const val KEY_SERVER_URL = "server_url"
    private const val KEY_TOKEN = "pairing_token"

    const val DEFAULT_SERVER_URL = "https://mangoleads.vercel.app"

    @Volatile
    var snapshot: BotLiveSnapshot = BotLiveSnapshot()
        private set

    private val listeners = CopyOnWriteArrayList<(BotLiveSnapshot) -> Unit>()

    fun addListener(listener: (BotLiveSnapshot) -> Unit) {
        listeners.add(listener)
        listener(snapshot)
    }

    fun removeListener(listener: (BotLiveSnapshot) -> Unit) {
        listeners.remove(listener)
    }

    fun updateSnapshot(transform: (BotLiveSnapshot) -> BotLiveSnapshot) {
        val next = transform(snapshot)
        snapshot = next
        for (l in listeners) {
            l(next)
        }
    }

    fun isBotEnabled(context: Context): Boolean =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_BOT_ENABLED, true)

    fun setBotEnabled(context: Context, enabled: Boolean) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_BOT_ENABLED, enabled)
            .apply()
    }

    fun getServerUrl(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_SERVER_URL, DEFAULT_SERVER_URL)
            ?.ifBlank { DEFAULT_SERVER_URL } ?: DEFAULT_SERVER_URL

    fun setServerUrl(context: Context, url: String) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_SERVER_URL, url.trim().ifBlank { DEFAULT_SERVER_URL })
            .apply()
    }

    fun getPairingToken(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .getString(KEY_TOKEN, "") ?: ""

    fun setPairingToken(context: Context, token: String) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_TOKEN, token.trim())
            .apply()
    }
}
