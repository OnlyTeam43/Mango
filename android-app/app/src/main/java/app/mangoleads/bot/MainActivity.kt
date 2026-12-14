package app.mangoleads.bot

import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.bottomnavigation.BottomNavigationView

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var botContainer: ScrollView
    private lateinit var settingsContainer: ScrollView

    private lateinit var overlayStatusText: TextView
    private lateinit var notifStatusText: TextView
    private lateinit var accessStatusText: TextView
    private lateinit var livePreviewText: TextView

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun roundedCard(): GradientDrawable = GradientDrawable().apply {
        setColor(Color.WHITE)
        cornerRadius = dp(16).toFloat()
        setStroke(dp(1), Color.parseColor("#E5E5EA"))
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#F5F5F7"))
        }

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        val contentHost = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }

        // 1. Mobile-scaled Live Web CRM View (no excessive zoom)
        webView = WebView(this).apply {
            setInitialScale(0)
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                useWideViewPort = true
                loadWithOverviewMode = true
                textZoom = 100
                setSupportZoom(false)
                builtInZoomControls = false
                displayZoomControls = false
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                userAgentString = "$userAgentString MangoLeadsAndroid"
            }

            val wv = this
            CookieManager.getInstance().apply {
                setAcceptCookie(true)
                setAcceptThirdPartyCookies(wv, true)
            }

            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val uri = request?.url ?: return false
                    val scheme = uri.scheme?.lowercase() ?: return false
                    if (scheme == "http" || scheme == "https") {
                        // Open Google OAuth or external links outside embedded WebView so OAuth doesn't block user-agent
                        if (uri.host?.contains("accounts.google.com") == true) {
                            startActivity(Intent(Intent.ACTION_VIEW, uri))
                            return true
                        }
                        return false
                    }
                    runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                    return true
                }
            }

            loadUrl("${MangoBotState.getServerUrl(this@MainActivity)}/workspace?section=crm")
        }

        botContainer = buildBotTab()
        settingsContainer = buildSettingsTab()

        contentHost.addView(
            webView,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
            )
        )
        contentHost.addView(
            botContainer,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
            )
        )
        contentHost.addView(
            settingsContainer,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
            )
        )

        val navColors = ColorStateList(
            arrayOf(
                intArrayOf(android.R.attr.state_checked),
                intArrayOf(-android.R.attr.state_checked)
            ),
            intArrayOf(
                Color.parseColor("#FF9F0A"),
                Color.parseColor("#86868B")
            )
        )

        val nav = BottomNavigationView(this).apply {
            setBackgroundColor(Color.WHITE)
            itemIconTintList = navColors
            itemTextColor = navColors
            menu.add(0, 1, 0, "CRM").setIcon(R.drawable.ic_nav_crm)
            menu.add(0, 2, 1, "Bot").setIcon(R.drawable.ic_nav_bot)
            menu.add(0, 3, 2, "Settings").setIcon(R.drawable.ic_nav_settings)

            setOnItemSelectedListener { item ->
                webView.visibility = if (item.itemId == 1) View.VISIBLE else View.GONE
                botContainer.visibility = if (item.itemId == 2) View.VISIBLE else View.GONE
                settingsContainer.visibility = if (item.itemId == 3) View.VISIBLE else View.GONE
                true
            }
        }

        botContainer.visibility = View.GONE
        settingsContainer.visibility = View.GONE

        root.addView(contentHost)
        root.addView(nav)
        setContentView(root)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    if (webView.visibility == View.VISIBLE && webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                    }
                }
            }
        )

        MangoBotState.addListener { snap ->
            livePreviewText.post {
                livePreviewText.text =
                    "Unread: ${snap.unreadCount}\nLead: ${snap.contactName} (${snap.channel})\nScore: ${snap.aiScore}/100 · ${snap.statusText}\nDraft: ${snap.draftedReply}"
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refreshPermissionStatus()
    }

    private fun buildBotTab(): ScrollView {
        val scroll = ScrollView(this)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(20), dp(16), dp(24))
        }

        val header = TextView(this).apply {
            text = "MangoLeads Bot Copilot"
            textSize = 20f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        val sub = TextView(this).apply {
            text = "Reads open WhatsApp or Instagram chats, syncs leads to your CRM, and drafts replies for your review."
            textSize = 13f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(0, dp(4), 0, dp(16))
        }

        val toggleCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedCard()
            setPadding(dp(16), dp(14), dp(16), dp(14))
        }

        @SuppressLint("UseSwitchCompatOrMaterialCode")
        val masterSwitch = Switch(this).apply {
            text = "Floating Bot Bubble"
            isChecked = MangoBotState.isBotEnabled(this@MainActivity)
            textSize = 15f
            setTextColor(Color.parseColor("#1D1D1F"))
            setOnCheckedChangeListener { _, checked ->
                MangoBotState.setBotEnabled(this@MainActivity, checked)
                if (checked) {
                    startBubbleIfPermitted()
                } else {
                    stopService(Intent(this@MainActivity, MangoBubbleService::class.java))
                }
            }
        }
        toggleCard.addView(masterSwitch)

        val permsCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedCard()
            setPadding(dp(16), dp(14), dp(16), dp(14))
        }
        val permsLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(12) }

        overlayStatusText = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        val overlayBtn = Button(this).apply {
            text = "1. Grant Floating Bubble"
            setOnClickListener {
                startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                )
            }
        }

        notifStatusText = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(12), 0, 0)
        }
        val notifBtn = Button(this).apply {
            text = "2. Enable Unread Watcher"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            }
        }

        accessStatusText = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(12), 0, 0)
        }
        val accessBtn = Button(this).apply {
            text = "3. Enable Chat Copilot"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            }
        }

        val launchBubbleBtn = Button(this).apply {
            text = "Launch Bot Bubble"
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener { startBubbleIfPermitted() }
        }
        val launchLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(12) }

        permsCard.addView(overlayStatusText)
        permsCard.addView(overlayBtn)
        permsCard.addView(notifStatusText)
        permsCard.addView(notifBtn)
        permsCard.addView(accessStatusText)
        permsCard.addView(accessBtn)
        permsCard.addView(launchBubbleBtn, launchLp)

        livePreviewText = TextView(this).apply {
            text = "Waiting for WhatsApp or Instagram chat..."
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            background = roundedCard()
            setPadding(dp(16), dp(14), dp(16), dp(14))
        }
        val previewLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(12) }

        col.addView(header)
        col.addView(sub)
        col.addView(toggleCard)
        col.addView(permsCard, permsLp)
        col.addView(livePreviewText, previewLp)

        scroll.addView(col)
        return scroll
    }

    private fun buildSettingsTab(): ScrollView {
        val scroll = ScrollView(this)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(20), dp(16), dp(24))
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedCard()
            setPadding(dp(16), dp(16), dp(16), dp(16))
        }

        val title = TextView(this).apply {
            text = "Website Sync Settings"
            textSize = 17f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, 0, 0, dp(12))
        }

        val urlInput = EditText(this).apply {
            hint = "https://mangoleads.vercel.app"
            setText(MangoBotState.getServerUrl(this@MainActivity))
        }

        val tokenInput = EditText(this).apply {
            hint = "mango_mcp_... (from Workspace -> Bot)"
            setText(MangoBotState.getPairingToken(this@MainActivity))
        }

        val saveBtn = Button(this).apply {
            text = "Save & Reload CRM"
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                MangoBotState.setServerUrl(this@MainActivity, urlInput.text.toString())
                MangoBotState.setPairingToken(this@MainActivity, tokenInput.text.toString())
                webView.loadUrl("${MangoBotState.getServerUrl(this@MainActivity)}/workspace?section=crm")
                Toast.makeText(this@MainActivity, "Saved!", Toast.LENGTH_SHORT).show()
            }
        }
        val btnLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(14) }

        card.addView(title)
        card.addView(urlInput)
        card.addView(tokenInput)
        card.addView(saveBtn, btnLp)
        col.addView(card)
        scroll.addView(col)
        return scroll
    }

    private fun startBubbleIfPermitted() {
        if (!Settings.canDrawOverlays(this)) {
            Toast.makeText(this, "Grant Floating Bubble permission first", Toast.LENGTH_SHORT).show()
            return
        }
        val intent = Intent(this, MangoBubbleService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            startForegroundService(intent)
        } else {
            startService(intent)
        }
    }

    private fun refreshPermissionStatus() {
        val hasOverlay = Settings.canDrawOverlays(this)
        val hasNotif = NotificationManagerCompat.getEnabledListenerPackages(this)
            .contains(packageName)
        val hasAccess = MangoAccessibilityService.instance != null

        overlayStatusText.text = "1. Floating Bubble: ${if (hasOverlay) "Granted" else "Needed"}"
        notifStatusText.text = "2. Unread Listener: ${if (hasNotif) "Granted" else "Needed"}"
        accessStatusText.text = "3. Accessibility Copilot: ${if (hasAccess) "Active" else "Needed"}"
    }
}
