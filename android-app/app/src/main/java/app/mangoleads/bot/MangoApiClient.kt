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

    private fun mapTagToSource(tag: String): String = when {
        tag.contains("WhatsApp", ignoreCase = true) -> "whatsapp"
        tag.contains("Instagram", ignoreCase = true) -> "instagram_dm"
        tag.contains("Meta", ignoreCase = true) || tag.contains("Facebook", ignoreCase = true) -> "facebook_ad"
        tag.contains("Google", ignoreCase = true) -> "google_ad"
        else -> "website_form"
    }

    fun syncManualContactToCloud(context: Context, contact: MobileContact) {
        val serverUrl = MangoBotState.getServerUrl(context).trimEnd('/')
        val token = MangoBotState.getPairingToken(context)
        val geminiKey = MangoBotState.getGeminiApiKey(context)

        executor.execute {
            runCatching {
                val url = URL("$serverUrl/api/crm/leads/capture")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    if (token.isNotBlank()) setRequestProperty("Authorization", "Bearer $token")
                    if (geminiKey.isNotBlank()) setRequestProperty("x-gemini-api-key", geminiKey)
                }

                val body = JSONObject().apply {
                    put("name", contact.name)
                    if (contact.phone.isNotBlank()) put("phone", contact.phone)
                    if (contact.socialDetail.isNotBlank()) {
                        if (contact.socialDetail.contains("@") && contact.socialDetail.contains(".")) {
                            put("email", contact.socialDetail)
                        } else {
                            put("instagramHandle", contact.socialDetail)
                        }
                    }
                    if (contact.about.isNotBlank()) put("about", contact.about)
                    val numericPrice = contact.approxDealPrice.replace(Regex("[^\\d]"), "").toIntOrNull()
                    if (numericPrice != null && numericPrice > 0) {
                        put("approxDealPrice", numericPrice)
                    }
                    put("source", mapTagToSource(contact.socialTag))
                    put("message", contact.about.ifBlank { "Manual mobile contact" })
                }

                OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
                conn.responseCode
            }
        }
    }

    fun pushScrapedGroupToCloud(
        context: Context,
        group: ScrapedGroup,
        onDone: ((Boolean, String) -> Unit)? = null
    ) {
        val serverUrl = MangoBotState.getServerUrl(context).trimEnd('/')
        val token = MangoBotState.getPairingToken(context)
        if (token.isBlank()) {
            onDone?.invoke(false, "Saved locally (add Pairing Key in Settings to sync to Web CRM)")
            return
        }

        executor.execute {
            try {
                val url = URL("$serverUrl/api/crm/scrapper")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Authorization", "Bearer $token")
                }

                val memArr = JSONArray()
                group.members.forEach { m ->
                    memArr.put(
                        JSONObject().apply {
                            put("phone", m.phone)
                            if (m.displayName.isNotBlank()) put("displayName", m.displayName)
                        }
                    )
                }

                val body = JSONObject().apply {
                    put("groupName", group.groupName)
                    put("source", "whatsapp_group")
                    put("members", memArr)
                }

                OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
                val code = conn.responseCode
                if (code in 200..299) {
                    onDone?.invoke(true, "Synced '${group.groupName}' (${group.members.size} numbers)")
                } else {
                    onDone?.invoke(false, "Sync HTTP $code")
                }
            } catch (e: Exception) {
                onDone?.invoke(false, "Sync failed: ${e.message ?: "network error"}")
            }
        }
    }

    fun pullCloudContacts(context: Context, onDone: (Boolean, String) -> Unit) {
        val serverUrl = MangoBotState.getServerUrl(context).trimEnd('/')
        val token = MangoBotState.getPairingToken(context)
        if (token.isBlank()) {
            onDone(false, "Showing local contacts (add Pairing Key in Settings to sync)")
            return
        }

        executor.execute {
            try {
                val url = URL("$serverUrl/api/crm/state")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 10000
                    readTimeout = 15000
                    setRequestProperty("Authorization", "Bearer $token")
                }
                val code = conn.responseCode
                if (code !in 200..299) {
                    onDone(false, "Sync HTTP $code")
                    return@execute
                }
                val text = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                val json = JSONObject(text)
                val contactsArr = json.optJSONObject("state")?.optJSONArray("contacts")
                if (contactsArr != null) {
                    val synced = mutableListOf<MobileContact>()
                    for (i in 0 until contactsArr.length()) {
                        val c = contactsArr.getJSONObject(i)
                        val src = c.optString("source", "whatsapp")
                        val tag = when (src) {
                            "instagram_dm", "instagram_comment" -> "Instagram DM"
                            "whatsapp" -> "WhatsApp"
                            "facebook_ad" -> "Meta Ad"
                            "google_ad" -> "Google Ad"
                            else -> "Website"
                        }
                        synced.add(
                            MobileContact(
                                id = c.optString("id"),
                                name = c.optString("name"),
                                phone = c.optString("phone"),
                                socialDetail = c.optString("instagramHandle").ifBlank { c.optString("email") },
                                about = c.optString("about").ifBlank {
                                    c.optJSONObject("memory")?.optString("summary") ?: ""
                                },
                                approxDealPrice = c.optString("approxDealPrice", ""),
                                socialTag = tag
                            )
                        )
                    }
                    MangoBotState.saveContacts(context, synced)
                    onDone(true, "Synced ${synced.size} contacts")
                }
            } catch (e: Exception) {
                onDone(false, "Offline: ${e.message ?: "network error"}")
            }
        }
    }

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
        val geminiKey = MangoBotState.getGeminiApiKey(context)
        val unread = MangoBotState.snapshot.unreadCount

        MangoBotState.updateSnapshot {
            it.copy(
                contactName = contactName,
                channel = channel,
                statusText = "Reading chat & drafting reply..."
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
                    if (token.isNotBlank()) setRequestProperty("Authorization", "Bearer $token")
                    if (geminiKey.isNotBlank()) setRequestProperty("x-gemini-api-key", geminiKey)
                }

                val msgArray = JSONArray()
                visibleMessages.takeLast(12).forEach { msg ->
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

                OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }

                val code = conn.responseCode
                val stream = if (code in 200..299) conn.inputStream else conn.errorStream
                val text = BufferedReader(InputStreamReader(stream)).use { it.readText() }

                if (code in 200..299) {
                    val json = JSONObject(text)
                    val contact = json.optJSONObject("contact")
                    val aiScore = contact?.optInt("aiScore", 0) ?: 0
                    val sentiment = contact?.optString("sentiment", "neutral") ?: "neutral"
                    var drafted = json.optString("draftedReply", "")
                    val providerUsed = json.optString("providerUsed", "")
                    val persisted = json.optBoolean("persistedToCloud", false)
                    val summary = contact?.optString("summary", "") ?: ""

                    if (geminiKey.isNotBlank() && (drafted.isBlank() || providerUsed.contains("sandbox"))) {
                        val direct = callGeminiDirect(geminiKey, contactName, channel, visibleMessages)
                        if (!direct.isNullOrBlank()) drafted = direct
                    }

                    // Save/update directly into Android Contacts list too
                    MangoBotState.upsertContact(
                        context,
                        MobileContact(
                            id = contact?.optString("id")?.ifBlank { "c_${contactName.hashCode()}" }
                                ?: "c_${contactName.hashCode()}",
                            name = contactName,
                            phone = phone ?: contact?.optString("phone") ?: "",
                            socialDetail = instagramHandle ?: contact?.optString("instagramHandle") ?: "",
                            about = summary.ifBlank { visibleMessages.lastOrNull()?.text ?: "" },
                            approxDealPrice = contact?.optString("approxDealPrice", "")?.takeIf { it != "0" } ?: "",
                            socialTag = if (channel.contains("instagram")) "Instagram DM" else "WhatsApp"
                        )
                    )

                    MangoBotState.updateSnapshot {
                        it.copy(
                            contactName = contactName,
                            channel = channel,
                            aiScore = aiScore,
                            sentiment = sentiment,
                            draftedReply = drafted,
                            persistedToCloud = persisted,
                            statusText = if (persisted) "Synced & Gemini Ready" else "Draft Ready"
                        )
                    }
                } else {
                    val direct = if (geminiKey.isNotBlank()) {
                        callGeminiDirect(geminiKey, contactName, channel, visibleMessages)
                    } else null
                    if (!direct.isNullOrBlank()) {
                        MangoBotState.upsertContact(
                            context,
                            MobileContact(
                                id = "c_${contactName.hashCode()}",
                                name = contactName,
                                phone = phone ?: "",
                                socialDetail = instagramHandle ?: "",
                                about = visibleMessages.lastOrNull()?.text ?: "",
                                approxDealPrice = "",
                                socialTag = if (channel.contains("instagram")) "Instagram DM" else "WhatsApp"
                            )
                        )
                        MangoBotState.updateSnapshot {
                            it.copy(
                                contactName = contactName,
                                channel = channel,
                                draftedReply = direct,
                                statusText = "Gemini Draft Ready (Local)"
                            )
                        }
                    } else {
                        MangoBotState.updateSnapshot {
                            it.copy(statusText = "Sync HTTP $code")
                        }
                    }
                }
            } catch (e: Exception) {
                val direct = if (geminiKey.isNotBlank()) {
                    callGeminiDirect(geminiKey, contactName, channel, visibleMessages)
                } else null
                if (!direct.isNullOrBlank()) {
                    MangoBotState.upsertContact(
                        context,
                        MobileContact(
                            id = "c_${contactName.hashCode()}",
                            name = contactName,
                            phone = phone ?: "",
                            socialDetail = instagramHandle ?: "",
                            about = visibleMessages.lastOrNull()?.text ?: "",
                            approxDealPrice = "",
                            socialTag = if (channel.contains("instagram")) "Instagram DM" else "WhatsApp"
                        )
                    )
                    MangoBotState.updateSnapshot {
                        it.copy(
                            contactName = contactName,
                            channel = channel,
                            draftedReply = direct,
                            statusText = "Gemini Draft Ready (Offline Server)"
                        )
                    }
                } else {
                    MangoBotState.updateSnapshot {
                        it.copy(statusText = "Offline: ${e.message ?: "check network"}")
                    }
                }
            }
        }
    }

    private fun callGeminiDirect(
        apiKey: String,
        contactName: String,
        channel: String,
        visibleMessages: List<ChatScreenMessage>
    ): String? {
        val models = listOf("gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3-flash-preview")
        val transcript = visibleMessages.takeLast(8).joinToString("\n") { "${it.sender}: ${it.text}" }
        val prompt = """
            You are a helpful human sales/support assistant replying on $channel.
            Lead name: $contactName
            Recent chat messages:
            $transcript

            Write one warm, concise, human-sounding reply (1-3 short sentences). Do not invent pricing or promises not present in the chat. Output ONLY the reply text.
        """.trimIndent()

        for (model in models) {
            val out = runCatching {
                val url = URL("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=${java.net.URLEncoder.encode(apiKey.trim(), "UTF-8")}")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                }
                val payload = JSONObject().apply {
                    put("contents", JSONArray().apply {
                        put(JSONObject().apply {
                            put("role", "user")
                            put("parts", JSONArray().apply {
                                put(JSONObject().apply { put("text", prompt) })
                            })
                        })
                    })
                    put("generationConfig", JSONObject().apply {
                        put("temperature", 0.45)
                        put("maxOutputTokens", 220)
                    })
                }
                OutputStreamWriter(conn.outputStream).use { it.write(payload.toString()) }
                val code = conn.responseCode
                if (code !in 200..299) return@runCatching null
                val resp = BufferedReader(InputStreamReader(conn.inputStream)).use { it.readText() }
                val json = JSONObject(resp)
                val parts = json.optJSONArray("candidates")
                    ?.optJSONObject(0)
                    ?.optJSONObject("content")
                    ?.optJSONArray("parts")
                val sb = StringBuilder()
                if (parts != null) {
                    for (i in 0 until parts.length()) {
                        sb.append(parts.optJSONObject(i)?.optString("text", "") ?: "")
                    }
                }
                sb.toString().trim().ifBlank { null }
            }.getOrNull()
            if (!out.isNullOrBlank()) return out
        }
        return null
    }
}
