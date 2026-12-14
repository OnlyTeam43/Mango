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
import android.os.IBinder
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.EditText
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

    private val listener: (BotLiveSnapshot) -> Unit = { snap ->
        badgeText?.post {
            badgeText?.text = if (snap.unreadCount > 0) "${snap.unreadCount}" else "AI"
            titleText?.text = snap.contactName
            metaText?.text = if (snap.aiScore > 0) {
                "Score ${snap.aiScore}/100 · ${snap.sentiment} · ${snap.statusText}"
            } else {
                snap.statusText
            }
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
            .setSmallIcon(R.drawable.ic_mango_launcher)
            .setContentTitle("MangoLeads Bot Active")
            .setContentText("Floating assistant ready for WhatsApp & Instagram")
            .setOngoing(true)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(101, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(101, notif)
        }
    }

    private fun createBubble() {
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setBackgroundResource(R.drawable.bg_bubble)
            setPadding(24, 18, 24, 18)
            elevation = 14f
        }

        val label = TextView(this).apply {
            text = "Bot"
            setTextColor(Color.WHITE)
            textSize = 11f
            gravity = Gravity.CENTER
        }
        val badge = TextView(this).apply {
            text = "AI"
            setTextColor(Color.WHITE)
            textSize = 13f
            gravity = Gravity.CENTER
        }
        badgeText = badge
        container.addView(label)
        container.addView(badge)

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
            x = 24
            y = 320
        }

        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f

        container.setOnTouchListener { _, ev ->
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
                    windowManager.updateViewLayout(container, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    val moved = Math.abs(ev.rawX - touchX) + Math.abs(ev.rawY - touchY)
                    if (moved < 18) {
                        togglePanel()
                    }
                    true
                }
                else -> false
            }
        }

        bubbleView = container
        windowManager.addView(container, params)
    }

    private fun togglePanel() {
        if (panelView != null) {
            runCatching { windowManager.removeView(panelView) }
            panelView = null
            return
        }

        val cardBg = GradientDrawable().apply {
            setColor(Color.WHITE)
            cornerRadius = 36f
            setStroke(2, Color.parseColor("#E5E5EA"))
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg
            setPadding(36, 32, 36, 32)
            elevation = 20f
        }

        val title = TextView(this).apply {
            text = MangoBotState.snapshot.contactName
            textSize = 15f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        val meta = TextView(this).apply {
            text = MangoBotState.snapshot.statusText
            textSize = 12f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(0, 6, 0, 16)
        }
        val edit = EditText(this).apply {
            setText(MangoBotState.snapshot.draftedReply)
            hint = "Reviewed AI draft appears here..."
            textSize = 13f
            minLines = 3
            setTextColor(Color.parseColor("#1D1D1F"))
            setBackgroundColor(Color.parseColor("#F5F5F7"))
            setPadding(20, 16, 20, 16)
        }

        titleText = title
        metaText = meta
        draftEdit = edit

        val actionsRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 20, 0, 0)
        }

        val analyzeBtn = Button(this).apply {
            text = "Read & Draft"
            setOnClickListener {
                MangoAccessibilityService.instance?.triggerManualScreenAnalyze()
                    ?: Toast.makeText(
                        this@MangoBubbleService,
                        "Enable MangoLeads Accessibility in Settings",
                        Toast.LENGTH_SHORT
                    ).show()
            }
        }

        val pasteBtn = Button(this).apply {
            text = "Paste Draft"
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                val textToPaste = edit.text?.toString()?.trim().orEmpty()
                if (textToPaste.isNotEmpty()) {
                    val pasted = MangoAccessibilityService.instance
                        ?.insertDraftIntoOpenChat(textToPaste) ?: false
                    Toast.makeText(
                        this@MangoBubbleService,
                        if (pasted) "Draft pasted — review & tap Send!" else "Open chat box first",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }

        val closeBtn = Button(this).apply {
            text = "Hide"
            setOnClickListener { togglePanel() }
        }

        actionsRow.addView(analyzeBtn)
        actionsRow.addView(pasteBtn)
        actionsRow.addView(closeBtn)

        card.addView(title)
        card.addView(meta)
        card.addView(edit)
        card.addView(actionsRow)

        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            (resources.displayMetrics.widthPixels * 0.9).toInt(),
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.CENTER
        }

        panelView = card
        windowManager.addView(card, params)
    }
}
