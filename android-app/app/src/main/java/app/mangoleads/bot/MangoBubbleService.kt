package app.mangoleads.bot

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.NotificationCompat

class MangoBubbleService : Service() {

    private lateinit var windowManager: WindowManager
    private var bubbleView: View? = null
    private var panelView: View? = null
    private var badgeText: TextView? = null
    private var titleText: TextView? = null
    private var metaText: TextView? = null
    private var draftEdit: EditText? = null
    private var saveNameEdit: EditText? = null
    private var saveContactRow: LinearLayout? = null
    private var lastSyncedContactKey: String = ""
    private val mainHandler = Handler(Looper.getMainLooper())

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private val listener: (BotLiveSnapshot) -> Unit = { snap ->
        badgeText?.post {
            if (snap.unreadCount > 0) {
                badgeText?.visibility = View.VISIBLE
                badgeText?.text = "${snap.unreadCount}"
            } else {
                badgeText?.visibility = View.GONE
            }
            titleText?.text = "⋮⋮ MONGA · ${snap.contactName}"
            metaText?.text = if (snap.aiScore > 0) {
                "Score ${snap.aiScore}/100 · ${snap.sentiment} · ${snap.statusText}"
            } else {
                snap.statusText
            }
            val cKey = "${snap.contactName}:${snap.phone}:${snap.suggestedName}:${snap.isUnsavedNumber}"
            if (saveNameEdit != null && cKey != lastSyncedContactKey) {
                lastSyncedContactKey = cKey
                val prefill = snap.suggestedName.ifBlank {
                    if (!snap.isUnsavedNumber && snap.contactName != "Open any chat in WhatsApp / IG") {
                        snap.contactName
                    } else ""
                }
                saveNameEdit?.setText(prefill)
                val targetLabel = snap.phone.ifBlank { snap.instagramHandle }.ifBlank { snap.contactName }
                saveNameEdit?.hint = if (snap.isUnsavedNumber) {
                    "Unsaved $targetLabel — enter name..."
                } else {
                    "Contact name..."
                }
            }
            saveContactRow?.visibility = if (
                snap.isUnsavedNumber || snap.phone.isNotBlank() || snap.instagramHandle.isNotBlank()
            ) View.VISIBLE else View.GONE

            if (snap.draftedReply.isNotBlank() && draftEdit?.text.toString() != snap.draftedReply) {
                draftEdit?.setText(snap.draftedReply)
            }
        }
    }

    override fun onCreate() {
        super.onCreate()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        startForegroundChannel()
        createBubble()
        MangoBotState.addListener(listener)
    }

    override fun onDestroy() {
        MangoBotState.removeListener(listener)
        bubbleView?.let { runCatching { windowManager.removeView(it) } }
        panelView?.let { runCatching { windowManager.removeView(it) } }
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun startForegroundChannel() {
        val channelId = "mangoleads_bot_bubble"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(
                NotificationChannel(
                    channelId,
                    "MangoLeads Bot Bubble",
                    NotificationManager.IMPORTANCE_LOW
                )
            )
        }
        val notif = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(R.drawable.ic_mango_mark)
            .setContentTitle("MONGA Bot Active")
            .setContentText("Reading open WhatsApp/IG chat (10-15 msgs) for reply review")
            .setOngoing(true)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(101, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(101, notif)
        }
    }

    private fun createBubble() {
        val wrapper = FrameLayout(this)

        val circle = FrameLayout(this).apply {
            setBackgroundResource(R.drawable.bg_bubble)
            elevation = dp(6).toFloat()
        }
        val icon = ImageView(this).apply {
            setImageResource(R.drawable.ic_monga_mascot)
        }
        circle.addView(icon, FrameLayout.LayoutParams(dp(34), dp(34), Gravity.CENTER))

        wrapper.addView(
            circle,
            FrameLayout.LayoutParams(dp(52), dp(52)).apply {
                topMargin = dp(4)
                marginEnd = dp(4)
            }
        )

        val badgeBg = GradientDrawable().apply {
            setColor(Color.parseColor("#1D1D1F"))
            cornerRadius = dp(10).toFloat()
            setStroke(dp(1), Color.WHITE)
        }
        val badge = TextView(this).apply {
            background = badgeBg
            setTextColor(Color.WHITE)
            textSize = 10f
            gravity = Gravity.CENTER
            setPadding(dp(5), dp(1), dp(5), dp(1))
            visibility = View.GONE
        }
        badgeText = badge
        wrapper.addView(
            badge,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.TOP or Gravity.END
            )
        )

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.END
            x = dp(12)
            y = dp(150)
        }

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f

        wrapper.setOnTouchListener { _, ev ->
            when (ev.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    touchX = ev.rawX
                    touchY = ev.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initialX - (ev.rawX - touchX).toInt()
                    params.y = initialY + (ev.rawY - touchY).toInt()
                    windowManager.updateViewLayout(wrapper, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    val moved = Math.abs(ev.rawX - touchX) + Math.abs(ev.rawY - touchY)
                    if (moved < dp(8)) {
                        togglePanel()
                    }
                    true
                }
                else -> false
            }
        }

        bubbleView = wrapper
        windowManager.addView(wrapper, params)
    }

    private fun hidePanel() {
        panelView?.let { runCatching { windowManager.removeView(it) } }
        panelView = null
        titleText = null
        metaText = null
        draftEdit = null
        saveNameEdit = null
        saveContactRow = null
        lastSyncedContactKey = ""
    }

    private fun togglePanel() {
        if (panelView != null) {
            hidePanel()
            return
        }

        val cardBg = GradientDrawable().apply {
            setColor(Color.WHITE)
            cornerRadius = dp(18).toFloat()
            setStroke(dp(1), Color.parseColor("#E5E5EA"))
        }

        var sizeMode = 1 // 0=S, 1=M, 2=L
        val screenWidth = resources.displayMetrics.widthPixels

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg
            setPadding(dp(14), dp(12), dp(14), dp(12))
            elevation = dp(10).toFloat()
        }

        val topRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        val mascotIcon = ImageView(this).apply {
            setImageResource(R.drawable.ic_monga_mascot)
        }
        val title = TextView(this).apply {
            text = "⋮⋮ MONGA · ${MangoBotState.snapshot.contactName}"
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val sizeBtn = Button(this).apply {
            text = "M"
            textSize = 11f
            setPadding(dp(8), 0, dp(8), 0)
        }
        val closeBtn = Button(this).apply {
            text = "✕"
            textSize = 11f
            setPadding(dp(8), 0, dp(8), 0)
            setOnClickListener { hidePanel() }
        }
        val miniBtnLp = LinearLayout.LayoutParams(dp(40), dp(34)).apply { marginStart = dp(4) }
        topRow.addView(mascotIcon, LinearLayout.LayoutParams(dp(22), dp(22)).apply { marginEnd = dp(6) })
        topRow.addView(title)
        topRow.addView(sizeBtn, miniBtnLp)
        topRow.addView(closeBtn, miniBtnLp)

        val meta = TextView(this).apply {
            text = MangoBotState.snapshot.statusText
            textSize = 11f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(0, dp(2), 0, dp(6))
        }

        val snapNow = MangoBotState.snapshot
        val quickSaveRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(6))
            visibility = if (
                snapNow.isUnsavedNumber || snapNow.phone.isNotBlank() || snapNow.instagramHandle.isNotBlank()
            ) View.VISIBLE else View.GONE
        }
        val nameBg = GradientDrawable().apply {
            setColor(Color.parseColor("#FFF9ED"))
            cornerRadius = dp(6).toFloat()
            setStroke(dp(1), Color.parseColor("#FFD68A"))
        }
        val nameInput = EditText(this).apply {
            val initialPrefill = snapNow.suggestedName.ifBlank {
                if (!snapNow.isUnsavedNumber && snapNow.contactName != "Open any chat in WhatsApp / IG") {
                    snapNow.contactName
                } else ""
            }
            setText(initialPrefill)
            hint = if (snapNow.isUnsavedNumber) {
                "Unsaved ${snapNow.phone.ifBlank { snapNow.contactName }} — enter name"
            } else {
                "Contact name to save..."
            }
            textSize = 12f
            setSingleLine(true)
            setTextColor(Color.parseColor("#1D1D1F"))
            background = nameBg
            setPadding(dp(8), dp(6), dp(8), dp(6))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(6)
            }
        }
        val saveContactBtn = Button(this).apply {
            text = "Save"
            textSize = 11f
            setBackgroundColor(Color.parseColor("#25D366"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                val snap = MangoBotState.snapshot
                val typedName = nameInput.text?.toString()?.trim().orEmpty()
                val finalName = typedName
                    .ifBlank { snap.suggestedName }
                    .ifBlank { snap.contactName }
                if (finalName.isBlank() || finalName == "Open any chat in WhatsApp / IG") {
                    Toast.makeText(this@MangoBubbleService, "Enter a name first", Toast.LENGTH_SHORT).show()
                    return@setOnClickListener
                }
                val newContact = MobileContact(
                    id = "c_${(snap.phone.ifBlank { snap.instagramHandle }.ifBlank { finalName }).hashCode()}",
                    name = finalName,
                    phone = snap.phone.ifBlank {
                        if (snap.contactName.matches(Regex("^\\+?[\\d\\s().-]{7,}$"))) snap.contactName else ""
                    },
                    socialDetail = snap.instagramHandle,
                    about = "Saved from ${snap.channel} via MONGA",
                    approxDealPrice = "",
                    socialTag = if (snap.channel.contains("instagram")) "Instagram DM" else "WhatsApp"
                )
                MangoBotState.upsertContact(this@MangoBubbleService, newContact)
                MangoApiClient.syncManualContactToCloud(this@MangoBubbleService, newContact)
                MangoBotState.updateSnapshot {
                    it.copy(
                        contactName = finalName,
                        suggestedName = finalName,
                        isUnsavedNumber = false,
                        statusText = "Saved '$finalName' to Contacts!"
                    )
                }
                Toast.makeText(this@MangoBubbleService, "Saved $finalName!", Toast.LENGTH_SHORT).show()
            }
        }
        quickSaveRow.addView(nameInput)
        quickSaveRow.addView(saveContactBtn, LinearLayout.LayoutParams(dp(64), dp(34)))

        val editBg = GradientDrawable().apply {
            setColor(Color.parseColor("#F5F5F7"))
            cornerRadius = dp(10).toFloat()
        }
        val edit = EditText(this).apply {
            setText(MangoBotState.snapshot.draftedReply)
            hint = "Open WhatsApp/IG chat (not list) & tap Read or Voice..."
            textSize = 13f
            minLines = 3
            setTextColor(Color.parseColor("#1D1D1F"))
            background = editBg
            setPadding(dp(10), dp(8), dp(10), dp(8))
        }

        titleText = title
        metaText = meta
        draftEdit = edit
        saveNameEdit = nameInput
        saveContactRow = quickSaveRow

        val actionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(10), 0, 0)
        }

        val voiceBtn = Button(this).apply {
            text = "Voice"
            textSize = 11f
            setOnClickListener {
                hidePanel()
                val vi = Intent(this@MangoBubbleService, VoiceInputActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    putExtra("write_to_chat", true)
                }
                startActivity(vi)
            }
        }

        val readBtn = Button(this).apply {
            text = "Read"
            textSize = 11f
            setOnClickListener {
                val ok = MangoAccessibilityService.instance?.triggerManualScreenAnalyze() ?: false
                if (!ok) {
                    Toast.makeText(
                        this@MangoBubbleService,
                        "Open WhatsApp/IG chat & enable Accessibility",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }

        val writeInAppBtn = Button(this).apply {
            text = "Paste"
            textSize = 11f
            setOnClickListener {
                val text = edit.text?.toString()?.trim().orEmpty()
                if (text.isEmpty()) return@setOnClickListener
                hidePanel()
                mainHandler.postDelayed({
                    val ok = MangoAccessibilityService.instance
                        ?.writeIntoSocialChatInput(text, clickSendAfter = false) ?: false
                    Toast.makeText(
                        this@MangoBubbleService,
                        if (ok) "Written in chat — review & send!" else "Open WhatsApp/IG chat input first",
                        Toast.LENGTH_SHORT
                    ).show()
                }, 140L)
            }
        }

        val sendNowBtn = Button(this).apply {
            text = "Send"
            textSize = 11f
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                val text = edit.text?.toString()?.trim().orEmpty()
                if (text.isEmpty()) return@setOnClickListener
                hidePanel()
                mainHandler.postDelayed({
                    val ok = MangoAccessibilityService.instance
                        ?.writeIntoSocialChatInput(text, clickSendAfter = true) ?: false
                    Toast.makeText(
                        this@MangoBubbleService,
                        if (ok) "Writing & sending..." else "Open WhatsApp/IG chat input first",
                        Toast.LENGTH_SHORT
                    ).show()
                }, 140L)
            }
        }

        val btnLp = LinearLayout.LayoutParams(0, dp(36), 1f).apply { marginEnd = dp(4) }
        val sendLp = LinearLayout.LayoutParams(0, dp(36), 1f)
        actionsRow.addView(voiceBtn, btnLp)
        actionsRow.addView(readBtn, btnLp)
        actionsRow.addView(writeInAppBtn, btnLp)
        actionsRow.addView(sendNowBtn, sendLp)

        val scrapeRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(6), 0, 0)
        }
        val scrapeGroupBtn = Button(this).apply {
            text = "Scrape WA Group"
            textSize = 11f
            setBackgroundColor(Color.parseColor("#25D366"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                val res = MangoAccessibilityService.instance?.triggerManualGroupScrape()
                if (res != null) {
                    val (grp, added, total) = res
                    title.text = "⋮⋮ $grp"
                    meta.text = "Scraped +$added new ($total total)"
                    Toast.makeText(
                        this@MangoBubbleService,
                        "Saved +$added from $grp ($total total)",
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    Toast.makeText(
                        this@MangoBubbleService,
                        "Open WhatsApp Group Info with numbers visible first",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
        val autoScrapeBtn = Button(this).apply {
            var active = MangoBotState.isGroupScrapeEnabled(this@MangoBubbleService)
            text = if (active) "Auto Scrape: ON" else "Auto Scrape: OFF"
            textSize = 10f
            setBackgroundColor(Color.parseColor(if (active) "#1D1D1F" else "#E5E5EA"))
            setTextColor(Color.parseColor(if (active) "#FFFFFF" else "#1D1D1F"))
            setOnClickListener {
                active = !active
                MangoBotState.setGroupScrapeEnabled(this@MangoBubbleService, active)
                text = if (active) "Auto Scrape: ON" else "Auto Scrape: OFF"
                setBackgroundColor(Color.parseColor(if (active) "#1D1D1F" else "#E5E5EA"))
                setTextColor(Color.parseColor(if (active) "#FFFFFF" else "#1D1D1F"))
                Toast.makeText(
                    this@MangoBubbleService,
                    if (active) "Auto Scrape ON — scroll WhatsApp Group Info" else "Auto Scrape paused",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }
        val scrapeLp = LinearLayout.LayoutParams(0, dp(34), 1.3f).apply { marginEnd = dp(4) }
        val autoLp = LinearLayout.LayoutParams(0, dp(34), 1f)
        scrapeRow.addView(scrapeGroupBtn, scrapeLp)
        scrapeRow.addView(autoScrapeBtn, autoLp)

        card.addView(topRow)
        card.addView(meta)
        card.addView(quickSaveRow)
        card.addView(edit)
        card.addView(actionsRow)
        card.addView(scrapeRow)

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val initialWidth = (screenWidth * 0.88).toInt()
        val params = WindowManager.LayoutParams(
            initialWidth,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = ((screenWidth - initialWidth) / 2).coerceAtLeast(0)
            y = dp(90)
        }

        // Drag header (⋮⋮) to move the Bot screen anywhere over WhatsApp/Instagram
        var pInitialX = 0
        var pInitialY = 0
        var pTouchX = 0f
        var pTouchY = 0f
        topRow.setOnTouchListener { _, ev ->
            when (ev.action) {
                MotionEvent.ACTION_DOWN -> {
                    pInitialX = params.x
                    pInitialY = params.y
                    pTouchX = ev.rawX
                    pTouchY = ev.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = (pInitialX + (ev.rawX - pTouchX).toInt()).coerceAtLeast(0)
                    params.y = (pInitialY + (ev.rawY - pTouchY).toInt()).coerceAtLeast(0)
                    windowManager.updateViewLayout(card, params)
                    true
                }
                else -> false
            }
        }

        // Cycle Bot panel size S -> M -> L
        sizeBtn.setOnClickListener {
            sizeMode = (sizeMode + 1) % 3
            val (ratio, lines, label) = when (sizeMode) {
                0 -> Triple(0.72, 2, "S")
                2 -> Triple(0.96, 6, "L")
                else -> Triple(0.88, 3, "M")
            }
            sizeBtn.text = label
            edit.minLines = lines
            params.width = (screenWidth * ratio).toInt()
            params.x = params.x.coerceAtMost((screenWidth - params.width).coerceAtLeast(0))
            windowManager.updateViewLayout(card, params)
        }

        panelView = card
        windowManager.addView(card, params)
    }
}
