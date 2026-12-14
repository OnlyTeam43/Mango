package app.mangoleads.bot

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

object MangoApiClient {
    private val executor = Executors.newSingleThreadExecutor()

    fun analyzeAndSyncChat(
        context: Context,
        contactName: String,
        phone: String?,
        instagramHandle: String?,
        channel: String,
        visibleMessages: List<ChatScreenMessage>
    ) {
        val serverUrl = MangoBotState.getServerUrl(context).trimEnd('/')
        val token = MangoBotState.getPairingToken(context)
        val unread = MangoBotState.snapshot.unreadCount

        MangoBotState.updateSnapshot {
            it.copy(
                contactName = contactName,
                channel = channel,
                statusText = "Analyzing chat & syncing to website..."
            )
        }

        executor.execute {
            try {
                val url = URL("$serverUrl/api/crm/copilot/analyze")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    if (token.isNotBlank()) {
                        setRequestProperty("Authorization", "Bearer $token")
                    }
                }

                val msgArray = JSONArray()
                visibleMessages.takeLast(10).forEach { msg ->
                    msgArray.put(
                        JSONObject().apply {
                            put("sender", msg.sender)
                            put("text", msg.text)
                        }
                    )
                }

                val body = JSONObject().apply {
                    put("contactName", contactName)
                    if (!phone.isNullOrBlank()) put("phone", phone)
                    if (!instagramHandle.isNullOrBlank()) put("instagramHandle", instagramHandle)
                    put("channel", channel)
                    put("unreadCount", unread)
                    put("visibleMessages", msgArray)
                }

                OutputStreamWriter(conn.outputStream).use { writer ->
                    writer.write(body.toString())
                    writer.flush()
                }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val text = BufferedReader(InputStreamReader(stream)).use { it.readText() }

                if (code in 200..299) {
                    val json = JSONObject(text)
                    val contact = json.optJSONObject("contact")
                    val aiScore = contact?.optInt("aiScore", 0) ?: 0
                    val sentiment = contact?.optString("sentiment", "neutral") ?: "neutral"
                    val drafted = json.optString("draftedReply", "")
                    val persisted = json.optBoolean("persistedToCloud", false)

                    MangoBotState.updateSnapshot {
                        it.copy(
                            contactName = contactName,
                            channel = channel,
                            aiScore = aiScore,
                            sentiment = sentiment,
                            draftedReply = drafted,
                            persistedToCloud = persisted,
                            statusText = if (persisted) "Synced to Website DB" else "Draft ready (pair token to cloud-save)"
                        )
                    }
                } else {
                    MangoBotState.updateSnapshot {
                        it.copy(statusText = "Sync error HTTP $code")
                    }
                }
            } catch (e: Exception) {
                MangoBotState.updateSnapshot {
                    it.copy(statusText = "Offline / error: ${e.message ?: "check network"}")
                }
            }
        }
    }
}
