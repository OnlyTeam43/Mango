package app.mangoleads.bot

import android.accessibilityservice.AccessibilityService
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Rect
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

class MangoAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: MangoAccessibilityService? = null
            private set

        private val TARGET_PACKAGES = setOf(
            "com.whatsapp",
            "com.whatsapp.w4b",
            "com.instagram.android"
        )
    }

    private var lastAnalyzedKey: String = ""
    private var lastTriggerMs: Long = 0L
    private var lastGroupScrapeMs: Long = 0L
    private var lastGroupNameSeen: String = ""
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event == null) return

        val pkg = event.packageName?.toString() ?: return
        if (pkg !in TARGET_PACKAGES) return

        val now = System.currentTimeMillis()
        val root = findTargetAppWindowRoot()?.first ?: return

        // Auto Group Scrape while scrolling WhatsApp Group Info when enabled in Scrapper tab or Bot panel
        if (pkg.startsWith("com.whatsapp") && MangoBotState.isGroupScrapeEnabled(this)) {
            if (now - lastGroupScrapeMs >= 700L) {
                lastGroupScrapeMs = now
                val autoResult = scrapeGroupInfoFromRoot(root, requireGroupHints = true)
                if (autoResult != null && autoResult.second > 0) {
                    MangoBotState.updateSnapshot { snap ->
                        snap.copy(
                            contactName = autoResult.first,
                            statusText = "Scraped +${autoResult.second} (${autoResult.third} total)"
                        )
                    }
                }
            }
        }

        if (!MangoBotState.isBotEnabled(this)) return
        if (now - lastTriggerMs < 1800L) return

        val extracted = extractChatFromTree(root, pkg) ?: return
        val signature = "${extracted.channel}:${extracted.contactName}:${extracted.messages.size}:${extracted.messages.lastOrNull()?.text ?: ""}"

        if (signature != lastAnalyzedKey && extracted.messages.isNotEmpty()) {
            lastTriggerMs = now
            lastAnalyzedKey = signature
            MangoApiClient.analyzeAndSyncChat(
                context = this,
                contactName = extracted.contactName,
                phone = extracted.phone,
                instagramHandle = extracted.instagramHandle,
                channel = extracted.channel,
                visibleMessages = extracted.messages,
                isUnsavedNumber = extracted.isUnsavedNumber,
                suggestedName = extracted.suggestedName
            )
        }
    }

    override fun onInterrupt() {}

    private fun findTargetAppWindowRoot(): Pair<AccessibilityNodeInfo, String>? {
        val activeRoot = rootInActiveWindow
        val activePkg = activeRoot?.packageName?.toString()
        if (activeRoot != null && activePkg in TARGET_PACKAGES) {
            return activeRoot to activePkg!!
        }

        // Fallback across interactive windows so floating overlay doesn't mask WhatsApp/Instagram
        val allWindows = windows ?: emptyList()
        for (w in allWindows) {
            val r = w.root ?: continue
            val pkg = r.packageName?.toString() ?: continue
            if (pkg in TARGET_PACKAGES && pkg != packageName) {
                return r to pkg
            }
        }
        return null
    }

    fun triggerManualScreenAnalyze(): Boolean {
        val (root, pkg) = findTargetAppWindowRoot() ?: return false
        val extracted = extractChatFromTree(root, pkg) ?: return false
        MangoApiClient.analyzeAndSyncChat(
            context = this,
            contactName = extracted.contactName,
            phone = extracted.phone,
            instagramHandle = extracted.instagramHandle,
            channel = extracted.channel,
            visibleMessages = extracted.messages,
            isUnsavedNumber = extracted.isUnsavedNumber,
            suggestedName = extracted.suggestedName
        )
        return true
    }

    /**
     * Captures WhatsApp Group Name + all visible member phone numbers from the current screen.
     * Returns Triple(groupName, newlyAddedCount, totalSavedCountInGroup) or null if none found.
     */
    fun triggerManualGroupScrape(): Triple<String, Int, Int>? {
        val (root, pkg) = findTargetAppWindowRoot() ?: return null
        if (!pkg.startsWith("com.whatsapp")) return null
        return scrapeGroupInfoFromRoot(root, requireGroupHints = false)
    }

    private fun scrapeGroupInfoFromRoot(
        root: AccessibilityNodeInfo,
        requireGroupHints: Boolean
    ): Triple<String, Int, Int>? {
        val orderedTexts = mutableListOf<String>()
        var explicitGroupTitle: String? = null

        fun walk(node: AccessibilityNodeInfo) {
            if (!node.isVisibleToUser) return
            if (!node.isEditable) {
                val id = node.viewIdResourceName.orEmpty().lowercase()
                val raw = node.text?.toString()?.trim()
                    ?: node.contentDescription?.toString()?.trim()
                if (!raw.isNullOrBlank()) {
                    if (id.contains("subject") ||
                        id.contains("group_name") ||
                        id.contains("conversation_contact_name") ||
                        id.contains("toolbar_title")
                    ) {
                        if (explicitGroupTitle == null &&
                            !raw.equals("WhatsApp", true) &&
                            !raw.equals("Group info", true)
                        ) {
                            explicitGroupTitle = raw
                        }
                    }
                    orderedTexts.add(raw)
                }
            }
            for (i in 0 until node.childCount) {
                node.getChild(i)?.let { walk(it) }
            }
        }

        walk(root)
        if (orderedTexts.isEmpty()) return null

        val hasGroupIndicators = orderedTexts.any { t ->
            val lc = t.lowercase()
            lc.contains("members") ||
                lc.contains("participants") ||
                lc == "group info" ||
                lc.contains("invite via link") ||
                lc.contains("group permissions") ||
                lc.contains("group settings") ||
                lc == "add"
        }
        if (requireGroupHints && !hasGroupIndicators) return null

        val ignoredHeaders = setOf(
            "whatsapp", "group info", "members", "participants", "search",
            "back", "more options", "audio", "video", "add", "invite via link",
            "community", "encryption", "disappearing messages", "mute notifications"
        )
        val groupHeaderCandidate = explicitGroupTitle ?: orderedTexts.firstOrNull { t ->
            val lc = t.lowercase()
            t.length in 2..64 &&
                lc !in ignoredHeaders &&
                !t.matches(Regex("^\\+?[\\d\\s().-]{7,}$")) &&
                !lc.endsWith("members") &&
                !lc.endsWith("participants") &&
                !t.matches(Regex("^\\d{1,2}:\\d{2}(\\s?[AP]M)?$", RegexOption.IGNORE_CASE))
        }

        if (!groupHeaderCandidate.isNullOrBlank() &&
            !groupHeaderCandidate.startsWith("Group ·", ignoreCase = true)
        ) {
            lastGroupNameSeen = groupHeaderCandidate
        }
        val groupName = (if (!groupHeaderCandidate.isNullOrBlank() && hasGroupIndicators) {
            groupHeaderCandidate
        } else {
            lastGroupNameSeen.ifBlank { groupHeaderCandidate ?: "WhatsApp Group" }
        })

        val phoneRegex = Regex("\\+?\\d[\\d\\s().-]{6,18}\\d")
        val seenDigits = linkedSetOf<String>()
        val extracted = mutableListOf<ScrapedMember>()
        var lastNonPhoneLabel = ""

        for (t in orderedTexts) {
            val trimmed = t.trim()
            if (trimmed.isBlank()) continue
            if (trimmed.matches(Regex("^\\d{1,2}:\\d{2}(\\s?[AP]M)?$", RegexOption.IGNORE_CASE))) continue
            val lc = trimmed.lowercase()
            if (lc.contains("members") || lc.contains("participants")) continue

            val matches = phoneRegex.findAll(trimmed).toList()
            if (matches.isEmpty()) {
                if (trimmed.length in 2..40 && lc !in ignoredHeaders && trimmed != groupName) {
                    lastNonPhoneLabel = trimmed.trimStart('~').trim()
                }
                continue
            }

            for (m in matches) {
                val digits = m.value.replace(Regex("[^\\d]"), "")
                if (digits.length !in 8..15) continue
                if (m.value.matches(Regex("^\\d{4}[-/]\\d{2}[-/]\\d{2}$"))) continue
                if (!seenDigits.add(digits)) continue
                val formatted = if (m.value.trim().startsWith("+")) "+$digits"
                else if (digits.length == 10) "+91$digits" else "+$digits"
                val sameLineRemainder = trimmed.replace(m.value, " ")
                    .replace(Regex("[~|,:;\\-•]+"), " ")
                    .trim()
                val name = when {
                    sameLineRemainder.length in 2..40 && !sameLineRemainder.matches(Regex("^\\d+$")) -> sameLineRemainder
                    lastNonPhoneLabel.isNotBlank() -> lastNonPhoneLabel
                    else -> ""
                }
                extracted.add(ScrapedMember(phone = formatted, displayName = name))
                lastNonPhoneLabel = ""
            }
        }

        if (extracted.isEmpty()) return null
        val (savedGroup, addedCount) = MangoBotState.mergeScrapedGroup(this, groupName, extracted)
        if (addedCount > 0) {
            MangoApiClient.pushScrapedGroupToCloud(this, savedGroup)
        }
        return Triple(savedGroup.groupName, addedCount, savedGroup.members.size)
    }

    /**
     * Writes the reviewed text directly into WhatsApp / Instagram's open chat box.
     * If `clickSendAfter` is true (triggered ONLY when user manually taps Send in the review card),
     * it also taps the app's Send button after writing the text.
     */
    fun writeIntoSocialChatInput(draftText: String, clickSendAfter: Boolean): Boolean {
        val (root, pkg) = findTargetAppWindowRoot() ?: return false
        val inputNode = findComposerInputNode(root, pkg) ?: return false

        inputNode.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        inputNode.performAction(AccessibilityNodeInfo.ACTION_CLICK)

        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, draftText)
        }
        var setOk = inputNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)

        if (!setOk) {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("MangoLeads", draftText))
            setOk = inputNode.performAction(AccessibilityNodeInfo.ACTION_PASTE)
        }

        if (setOk && clickSendAfter) {
            mainHandler.postDelayed({
                val (freshRoot, freshPkg) = findTargetAppWindowRoot() ?: return@postDelayed
                val sendBtn = findSendButtonNode(freshRoot, freshPkg)
                sendBtn?.performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }, 180L)
        }

        return setOk
    }

    private fun findComposerInputNode(root: AccessibilityNodeInfo, pkg: String): AccessibilityNodeInfo? {
        val candidates = mutableListOf<AccessibilityNodeInfo>()
        collectEditableNodes(root, candidates)
        if (candidates.isEmpty()) return null

        val preferredId = candidates.firstOrNull { node ->
            val id = node.viewIdResourceName.orEmpty().lowercase()
            when {
                pkg.startsWith("com.whatsapp") -> id.contains("entry")
                pkg == "com.instagram.android" -> id.contains("composer") || id.contains("edittext")
                else -> false
            }
        }
        // Fallback: bottom-most visible editable node (composer is always at bottom of chat)
        return preferredId ?: candidates.lastOrNull()
    }

    private fun collectEditableNodes(node: AccessibilityNodeInfo, out: MutableList<AccessibilityNodeInfo>) {
        if (node.isEditable && node.isVisibleToUser) {
            out.add(node)
        }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            collectEditableNodes(child, out)
        }
    }

    private fun findSendButtonNode(node: AccessibilityNodeInfo, pkg: String): AccessibilityNodeInfo? {
        if (node.isVisibleToUser && node.isClickable) {
            val id = node.viewIdResourceName.orEmpty().lowercase()
            val desc = node.contentDescription?.toString().orEmpty().lowercase()
            val txt = node.text?.toString().orEmpty().lowercase()

            val idMatch = when {
                pkg.startsWith("com.whatsapp") -> id.endsWith(":id/send")
                pkg == "com.instagram.android" -> id.contains("button_send") || id.contains("send")
                else -> false
            }
            if (idMatch || desc == "send" || txt == "send") {
                return node
            }
        }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            val hit = findSendButtonNode(child, pkg)
            if (hit != null) return hit
        }
        return null
    }

    private data class ExtractedChat(
        val channel: String,
        val contactName: String,
        val phone: String?,
        val instagramHandle: String?,
        val isUnsavedNumber: Boolean,
        val suggestedName: String,
        val messages: List<ChatScreenMessage>
    )

    private data class PositionedText(
        val text: String,
        val rect: Rect,
        val viewId: String,
        val hasTick: Boolean
    )

    private fun hasOutgoingTickInRow(node: AccessibilityNodeInfo?): Boolean {
        var row = node?.parent
        for (depth in 0 until 2) {
            if (row == null) break
            for (i in 0 until row.childCount) {
                val c = row.getChild(i) ?: continue
                val cid = c.viewIdResourceName.orEmpty().lowercase()
                val desc = c.contentDescription?.toString().orEmpty().lowercase()
                if (cid.contains("status") || desc == "sent" || desc == "delivered" || desc == "read") {
                    return true
                }
            }
            row = row.parent
        }
        return false
    }

    private fun extractChatFromTree(root: AccessibilityNodeInfo, pkg: String): ExtractedChat? {
        // Strict open-chat guard: only read when an actual chat composer input is open on screen!
        // Prevents reading contact lists / home feed / inbox preview screens.
        val composer = findComposerInputNode(root, pkg) ?: return null
        val composerRect = Rect().also { composer.getBoundsInScreen(it) }

        val dm = resources.displayMetrics
        val screenWidth = dm.widthPixels.coerceAtLeast(1)
        val screenHeight = dm.heightPixels.coerceAtLeast(1)
        val isIg = pkg == "com.instagram.android"
        val channel = if (isIg) "instagram_dm" else "whatsapp"

        var explicitHeader: String? = null
        val toolbarCandidates = mutableListOf<PositionedText>()
        val explicitMessages = mutableListOf<PositionedText>()
        val bodyCandidates = mutableListOf<PositionedText>()

        fun walkChat(node: AccessibilityNodeInfo) {
            if (!node.isVisibleToUser) return
            if (!node.isEditable) {
                val txt = node.text?.toString()?.trim()
                if (!txt.isNullOrEmpty()) {
                    val rect = Rect().also { node.getBoundsInScreen(it) }
                    val id = node.viewIdResourceName.orEmpty().lowercase()
                    if ((pkg.startsWith("com.whatsapp") && id.contains("conversation_contact_name")) ||
                        (pkg == "com.instagram.android" && (id.contains("header_title") || id.contains("thread_title")))
                    ) {
                        if (explicitHeader == null) explicitHeader = txt
                    } else if ((pkg.startsWith("com.whatsapp") && id.contains("message_text")) ||
                        (pkg == "com.instagram.android" && id.contains("thread_item"))
                    ) {
                        explicitMessages.add(PositionedText(txt, rect, id, hasOutgoingTickInRow(node)))
                    } else if (rect.top < (screenHeight * 0.16).toInt() && rect.bottom < composerRect.top) {
                        toolbarCandidates.add(PositionedText(txt, rect, id, false))
                    } else if (rect.top >= (screenHeight * 0.11).toInt() && rect.bottom <= composerRect.top) {
                        bodyCandidates.add(PositionedText(txt, rect, id, hasOutgoingTickInRow(node)))
                    }
                }
            }
            for (i in 0 until node.childCount) {
                val child = node.getChild(i) ?: continue
                walkChat(child)
            }
        }

        walkChat(root)

        val ignoreSet = setOf(
            "Type a message", "Message", "Message...", "Voice call", "Video call",
            "Search", "Camera", "Send", "Emoji", "Attach", "Online", "typing...",
            "Back", "More options", "Chats", "Updates", "Calls", "Communities", "Tools",
            "Today", "Yesterday", "Unread messages", "Tap for more info"
        )

        val contactName = explicitHeader ?: toolbarCandidates.firstOrNull { pt ->
            val t = pt.text
            t.length > 1 &&
                t !in ignoreSet &&
                !t.equals("last seen", ignoreCase = true) &&
                !t.startsWith("last seen", ignoreCase = true) &&
                !t.matches(Regex("^\\d{1,2}:\\d{2}(\\s?[AP]M)?$", RegexOption.IGNORE_CASE))
        }?.text ?: return null

        val rawMsgNodes = if (explicitMessages.isNotEmpty()) explicitMessages else bodyCandidates
        val cleanedMessages = rawMsgNodes
            .filter { pt ->
                val t = pt.text
                t.length > 1 &&
                    t != contactName &&
                    t !in ignoreSet &&
                    !t.startsWith("Messages and calls are end-to-end encrypted", ignoreCase = true) &&
                    !t.matches(Regex("^\\d{1,2}:\\d{2}(\\s?[AP]M)?$", RegexOption.IGNORE_CASE)) &&
                    !t.matches(Regex("^\\d+\\s+unread\\s+messages?$", RegexOption.IGNORE_CASE))
            }
            .takeLast(15)
            .map { pt ->
                val leftGap = pt.rect.left.coerceAtLeast(0)
                val rightGap = (screenWidth - pt.rect.right).coerceAtLeast(0)
                val isMyOutgoing = pt.hasTick ||
                    (rightGap < (leftGap * 0.78).toInt() && leftGap > (screenWidth * 0.14).toInt())
                val sender = if (isMyOutgoing) "me" else "lead"
                ChatScreenMessage(sender = sender, text = pt.text)
            }

        if (cleanedMessages.isEmpty()) return null

        val isPhone = contactName.matches(Regex("^\\+?[\\d\\s().-]{7,}$"))
        val headerPhone = if (!isIg && isPhone) {
            contactName
        } else {
            toolbarCandidates.firstOrNull { it.text.matches(Regex("^\\+?[\\d\\s().-]{7,}$")) }?.text
        }
        val normalizedHeaderDigits = headerPhone?.replace(Regex("[^\\d]"), "").orEmpty()
        val alreadySaved = MangoBotState.getContacts(this).any { c ->
            val cd = c.phone.replace(Regex("[^\\d]"), "")
            (normalizedHeaderDigits.length >= 7 && cd == normalizedHeaderDigits) ||
                c.name.equals(contactName, ignoreCase = true) ||
                (isIg && c.socialDetail.trimStart('@').equals(contactName.trimStart('@'), ignoreCase = true))
        }

        // Try extracting a self-introduced name from the last 10-15 messages if unsaved
        val introRegex = Regex("(?:i am|i'm|my name is|this is|naam)\\s+([A-Za-z]{2,18}(?:\\s+[A-Za-z]{2,18})?)", RegexOption.IGNORE_CASE)
        var suggested = ""
        if (isPhone || !alreadySaved) {
            for (msg in cleanedMessages.filter { it.sender == "lead" }.asReversed()) {
                val m = introRegex.find(msg.text)
                if (m != null) {
                    suggested = m.groupValues[1].trim()
                    break
                }
            }
        }

        return ExtractedChat(
            channel = channel,
            contactName = contactName,
            phone = headerPhone,
            instagramHandle = if (isIg) "@${contactName.trimStart('@')}" else null,
            isUnsavedNumber = isPhone || !alreadySaved,
            suggestedName = suggested,
            messages = cleanedMessages
        )
    }
}
