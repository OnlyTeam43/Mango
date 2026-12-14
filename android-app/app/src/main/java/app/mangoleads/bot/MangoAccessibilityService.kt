package app.mangoleads.bot

import android.accessibilityservice.AccessibilityService
import android.os.Bundle
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

class MangoAccessibilityService : AccessibilityService() {

    companion object {
        @Volatile
        var instance: MangoAccessibilityService? = null
            private set
    }

    private var lastAnalyzedKey: String = ""
    private var lastTriggerMs: Long = 0L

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
        if (!MangoBotState.isBotEnabled(this)) return

        val pkg = event.packageName?.toString() ?: return
        if (pkg != "com.whatsapp" && pkg != "com.whatsapp.w4b" && pkg != "com.instagram.android") {
            return
        }

        val now = System.currentTimeMillis()
        if (now - lastTriggerMs < 1500L) return

        val root = rootInActiveWindow ?: return
        val extracted = extractChatFromTree(root, pkg) ?: return
        val signature = "${extracted.channel}:${extracted.contactName}:${extracted.messages.lastOrNull()?.text ?: ""}"

        if (signature != lastAnalyzedKey && extracted.messages.isNotEmpty()) {
            lastTriggerMs = now
            lastAnalyzedKey = signature
            MangoApiClient.analyzeAndSyncChat(
                context = this,
                contactName = extracted.contactName,
                phone = extracted.phone,
                instagramHandle = extracted.instagramHandle,
                channel = extracted.channel,
                visibleMessages = extracted.messages
            )
        }
    }

    override fun onInterrupt() {}

    fun triggerManualScreenAnalyze() {
        val root = rootInActiveWindow ?: return
        val pkg = root.packageName?.toString() ?: return
        val extracted = extractChatFromTree(root, pkg) ?: return
        MangoApiClient.analyzeAndSyncChat(
            context = this,
            contactName = extracted.contactName,
            phone = extracted.phone,
            instagramHandle = extracted.instagramHandle,
            channel = extracted.channel,
            visibleMessages = extracted.messages
        )
    }

    /** Pastes reviewed text into the open reply input box. Never taps Send automatically. */
    fun insertDraftIntoOpenChat(draftText: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val inputNode = findEditableNode(root) ?: return false
        val args = Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, draftText)
        }
        val focusOk = inputNode.performAction(AccessibilityNodeInfo.ACTION_FOCUS)
        val setOk = inputNode.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
        return focusOk || setOk
    }

    private fun findEditableNode(node: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        if (node.isEditable && node.isVisibleToUser) {
            return node
        }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            val hit = findEditableNode(child)
            if (hit != null) return hit
        }
        return null
    }

    private data class ExtractedChat(
        val channel: String,
        val contactName: String,
        val phone: String?,
        val instagramHandle: String?,
        val messages: List<ChatScreenMessage>
    )

    private fun extractChatFromTree(root: AccessibilityNodeInfo, pkg: String): ExtractedChat? {
        val isIg = pkg == "com.instagram.android"
        val channel = if (isIg) "instagram_dm" else "whatsapp"

        val texts = mutableListOf<String>()
        collectVisibleTexts(root, texts)
        if (texts.size < 2) return null

        // Skip generic app chrome strings
        val ignoreSet = setOf(
            "Type a message", "Message", "Message...", "Voice call", "Video call",
            "Search", "Camera", "Send", "Emoji", "Attach", "Online", "typing...",
            "Back", "More options", "Chats", "Updates", "Calls"
        )
        val filtered = texts.filter { t ->
            t.length > 1 && t !in ignoreSet && !t.matches(Regex("^\\d{1,2}:\\d{2}(\\s?[AP]M)?$", RegexOption.IGNORE_CASE))
        }
        if (filtered.isEmpty()) return null

        val headerCandidate = filtered.first()
        val isPhone = headerCandidate.matches(Regex("^\\+?[\\d\\s()-]{7,}$"))
        val messages = filtered.drop(1).takeLast(10).map { line ->
            ChatScreenMessage(sender = "lead", text = line)
        }

        return ExtractedChat(
            channel = channel,
            contactName = headerCandidate,
            phone = if (!isIg && isPhone) headerCandidate else null,
            instagramHandle = if (isIg) "@${headerCandidate.trimStart('@')}" else null,
            messages = messages
        )
    }

    private fun collectVisibleTexts(node: AccessibilityNodeInfo, out: MutableList<String>) {
        if (!node.isVisibleToUser) return
        if (!node.isEditable) {
            val txt = node.text?.toString()?.trim()
            if (!txt.isNullOrEmpty() && out.size < 60) {
                out.add(txt)
            }
        }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            collectVisibleTexts(child, out)
        }
    }
}
