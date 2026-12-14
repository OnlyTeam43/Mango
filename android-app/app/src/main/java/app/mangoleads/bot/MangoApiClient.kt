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
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

object MangoApiClient {
    private val executor = Executors.newCachedThreadPool()
    private val analyzeSeq = AtomicLong(0)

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
        visibleMessages: List<ChatScreenMessage>,
        isUnsavedNumber: Boolean = false,
        suggestedName: String = ""
    ) {
        val serverUrl = MangoBotState.getServerUrl(context).trimEnd('/')
        val token = MangoBotState.getPairingToken(context)
        val geminiKey = MangoBotState.getGeminiApiKey(context)
        val unread = MangoBotState.snapshot.unreadCount
        val recentMsgs = visibleMessages.takeLast(15)
        val reqId = analyzeSeq.incrementAndGet()
        val directSucceeded = AtomicBoolean(false)

        MangoBotState.updateSnapshot {
            it.copy(
                contactName = contactName,
                phone = phone ?: "",
                instagramHandle = instagramHandle ?: "",
                isUnsavedNumber = isUnsavedNumber,
                suggestedName = suggestedName,
                channel = channel,
                messageCount = recentMsgs.size,
                statusText = "Monga reading ${recentMsgs.size} msgs..."
            )
        }

        // Fast direct Gemini path (~1s) when Gemini API key is configured on phone
        if (geminiKey.isNotBlank()) {
            executor.execute {
                val direct = callGeminiDirect(geminiKey, contactName, channel, recentMsgs, isUnsavedNumber)
                if (direct != null && analyzeSeq.get() == reqId) {
                    directSucceeded.set(true)
                    MangoBotState.updateSnapshot { snap ->
                        snap.copy(
                            draftedReply = direct.first,
                            suggestedName = snap.suggestedName.ifBlank { direct.second },
                            statusText = "Monga ready (${recentMsgs.size} msgs)"
                        )
                    }
                }
            }
        }

        executor.execute {
            try {
                val url = URL("$serverUrl/api/crm/copilot/analyze")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15000
                    readTimeout = 25000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json")
                    if (token.isNotBlank()) setRequestProperty("Authorization", "Bearer $token")
                    if (geminiKey.isNotBlank()) setRequestProperty("x-gemini-api-key", geminiKey)
                }

                val msgArray = JSONArray()
                recentMsgs.forEach { msg ->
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

                if (analyzeSeq.get() != reqId) return@execute

                var finalDraft = ""
                var finalAiScore = 0
                var finalSentiment = "neutral"
                var finalPersisted = false
                var finalSuggested = suggestedName
                var finalSummary = recentMsgs.lastOrNull()?.text ?: ""
                var finalContactId = "c_${contactName.hashCode()}"
                var finalDealPrice = ""
                var finalPhone = phone ?: ""
                var finalIg = instagramHandle ?: ""
                var statusMsg = "Monga ready"

                if (code in 200..299) {
                    val json = JSONObject(text)
                    val contact = json.optJSONObject("contact")
                    finalAiScore = contact?.optInt("aiScore", 0) ?: 0
                    finalSentiment = contact?.optString("sentiment", "neutral") ?: "neutral"
                    finalDraft = json.optString("draftedReply", "")
                    finalPersisted = json.optBoolean("persistedToCloud", false)
                    finalSummary = contact?.optString("summary", "").orEmpty().ifBlank { finalSummary }
                    finalContactId = contact?.optString("id")?.ifBlank { finalContactId } ?: finalContactId
                    finalDealPrice = contact?.optString("approxDealPrice", "")?.takeIf { it != "0" } ?: ""
                    finalPhone = finalPhone.ifBlank { contact?.optString("phone") ?: "" }
                    finalIg = finalIg.ifBlank { contact?.optString("instagramHandle") ?: "" }
                    statusMsg = if (finalPersisted) "Synced (${recentMsgs.size} msgs)" else "Monga ready (${recentMsgs.size} msgs)"
                } else {
                    statusMsg = if (directSucceeded.get()) "Monga ready (${recentMsgs.size} msgs)" else "Sync HTTP $code"
                }

                if (!isUnsavedNumber) {
                    MangoBotState.upsertContact(
                        context,
                        MobileContact(
                            id = finalContactId,
                            name = contactName,
                            phone = finalPhone,
                            socialDetail = finalIg,
                            about = finalSummary,
                            approxDealPrice = finalDealPrice,
                            socialTag = if (channel.contains("instagram")) "Instagram DM" else "WhatsApp"
                        )
                    )
                }

                MangoBotState.updateSnapshot { snap ->
                    val chosenDraft = when {
                        directSucceeded.get() && snap.draftedReply.isNotBlank() -> snap.draftedReply
                        finalDraft.isNotBlank() -> finalDraft
                        else -> snap.draftedReply
                    }
                    snap.copy(
                        contactName = contactName,
                        phone = finalPhone,
                        instagramHandle = finalIg,
                        isUnsavedNumber = isUnsavedNumber,
                        suggestedName = snap.suggestedName.ifBlank { finalSuggested },
                        channel = channel,
                        messageCount = recentMsgs.size,
                        aiScore = finalAiScore,
                        sentiment = finalSentiment,
                        draftedReply = chosenDraft,
                        persistedToCloud = finalPersisted,
                        statusText = statusMsg
                    )
                }
            } catch (e: Exception) {
                if (analyzeSeq.get() != reqId) return@execute
                // Never overwrite a working direct Gemini draft with a server timeout error
                if (!directSucceeded.get()) {
                    MangoBotState.updateSnapshot {
                        it.copy(
                            statusText = if (geminiKey.isBlank()) {
                                "Add Gemini Key in Settings (${e.message ?: "timeout"})"
                            } else {
                                "Network slow (${e.message ?: "retry"})"
                            }
                        )
                    }
                }
            }
        }
    }

    private fun callGeminiDirect(
        apiKey: String,
        contactName: String,
        channel: String,
        visibleMessages: List<ChatScreenMessage>,
        detectName: Boolean
    ): Pair<String, String>? {
        val models = listOf("gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3-flash-preview")
        val transcript = visibleMessages.takeLast(15).joinToString("\n") {
            val who = if (it.sender == "me") "Me (Account Owner)" else "Them ($contactName)"
            "$who: ${it.text}"
        }
        val prompt = if (detectName) {
            """
            You are Monga, drafting an outgoing reply FOR ME (the account owner / "Me") TO send to $contactName on $channel.
            CRITICAL RULE: Always speak from MY side answering $contactName ("Them"). NEVER speak as $contactName or from the customer's perspective.
            Chat header: $contactName
            Last ${visibleMessages.takeLast(15).size} messages:
            $transcript

            1. If $contactName mentioned their own name in the chat, write on line 1: NAME: <name> (otherwise write NAME: UNKNOWN)
            2. Then write ONLY the next outgoing reply from Me to $contactName (1-3 short natural sentences) starting with: REPLY: <message>
            """.trimIndent()
        } else {
            """
            You are Monga, drafting an outgoing reply FOR ME (the account owner / "Me") TO send to $contactName on $channel.
            CRITICAL RULE: Always speak from MY side answering $contactName ("Them"). NEVER speak as $contactName or from the customer's perspective.
            Last ${visibleMessages.takeLast(15).size} messages:
            $transcript

            Write ONLY the next outgoing reply from Me to $contactName (1-3 short natural sentences). Do not invent pricing or promises not in the chat.
            """.trimIndent()
        }

        for (model in models) {
            val out = runCatching {
                val url = URL("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent?key=${java.net.URLEncoder.encode(apiKey.trim(), "UTF-8")}")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 15000
                    readTimeout = 20000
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
                        put("temperature", 0.4)
                        put("maxOutputTokens", 260)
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
                val rawOut = sb.toString().trim()
                if (rawOut.isBlank()) return@runCatching null

                if (detectName && rawOut.contains("REPLY:", ignoreCase = true)) {
                    val nameMatch = Regex("NAME:\\s*(.+)", RegexOption.IGNORE_CASE).find(rawOut)
                    val extractedName = nameMatch?.groupValues?.getOrNull(1)?.trim()
                        ?.takeIf { !it.equals("UNKNOWN", ignoreCase = true) && it.length in 2..40 }
                        ?: ""
                    val replyPart = rawOut.substringAfter("REPLY:", rawOut).trim()
                    replyPart to extractedName
                } else {
                    rawOut to ""
                }
            }.getOrNull()
            if (out != null && out.first.isNotBlank()) return out
        }
        return null
    }
}
