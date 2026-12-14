package app.mangoleads.bot

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import com.google.android.material.bottomnavigation.BottomNavigationView

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var botContainer: ScrollView
    private lateinit var settingsContainer: ScrollView

    private lateinit var overlayStatusText: TextView
    private lateinit var notifStatusText: TextView
    private lateinit var accessStatusText: TextView
    private lateinit var livePreviewText: TextView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#F5F5F7"))
        }

        // Content Frame
        val contentHost = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }

        // 1. Live Web CRM View
        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = WebViewClient()
            webChromeClient = WebChromeClient()
            loadUrl("${MangoBotState.getServerUrl(this@MainActivity)}/workspace?section=crm")
        }

        // 2. Bot Control & Permissions Tab
        botContainer = buildBotTab()

        // 3. Pairing & Server Settings Tab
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

        val nav = BottomNavigationView(this).apply {
            setBackgroundColor(Color.WHITE)
            menu.add(0, 1, 0, "CRM")
            menu.add(0, 2, 1, "Bot")
            menu.add(0, 3, 2, "Settings")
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
            setPadding(40, 48, 40, 48)
        }

        val header = TextView(this).apply {
            text = "MangoLeads Bot Copilot"
            textSize = 20f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        val sub = TextView(this).apply {
            text = "Floating bubble for WhatsApp & Instagram: counts unread messages, reads open chat when clicked, syncs lead to Website, and drafts human reply for your review."
            textSize = 13f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(0, 8, 0, 28)
        }

        @SuppressLint("UseSwitchCompatOrMaterialCode")
        val masterSwitch = Switch(this).apply {
            text = "Floating Bot Bubble"
            isChecked = MangoBotState.isBotEnabled(this@MainActivity)
            textSize = 15f
            setPadding(0, 16, 0, 24)
            setOnCheckedChangeListener { _, checked ->
                MangoBotState.setBotEnabled(this@MainActivity, checked)
                if (checked) {
                    startBubbleIfPermitted()
                } else {
                    stopService(Intent(this@MainActivity, MangoBubbleService::class.java))
                }
            }
        }

        overlayStatusText = TextView(this).apply { textSize = 13f }
        val overlayBtn = Button(this).apply {
            text = "1. Grant Floating Bubble Permission"
            setOnClickListener {
                startActivity(
                    Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                )
            }
        }

        notifStatusText = TextView(this).apply { textSize = 13f; setPadding(0, 24, 0, 0) }
        val notifBtn = Button(this).apply {
            text = "2. Enable Unread Notification Listener"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            }
        }

        accessStatusText = TextView(this).apply { textSize = 13f; setPadding(0, 24, 0, 0) }
        val accessBtn = Button(this).apply {
            text = "3. Enable Chat Screen Accessibility"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            }
        }

        val launchBubbleBtn = Button(this).apply {
            text = "Launch Bot Bubble Now"
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener { startBubbleIfPermitted() }
        }

        livePreviewText = TextView(this).apply {
            text = "Waiting for WhatsApp or Instagram chat..."
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            setBackgroundColor(Color.WHITE)
            setPadding(24, 24, 24, 24)
        }

        col.addView(header)
        col.addView(sub)
        col.addView(masterSwitch)
        col.addView(overlayStatusText)
        col.addView(overlayBtn)
        col.addView(notifStatusText)
        col.addView(notifBtn)
        col.addView(accessStatusText)
        col.addView(accessBtn)
        col.addView(launchBubbleBtn)
        col.addView(livePreviewText)

        scroll.addView(col)
        return scroll
    }

    private fun buildSettingsTab(): ScrollView {
        val scroll = ScrollView(this)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(40, 48, 40, 48)
        }

        val title = TextView(this).apply {
            text = "Website Sync Settings"
            textSize = 18f
            setTextColor(Color.parseColor("#1D1D1F"))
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

        col.addView(title)
        col.addView(urlInput)
        col.addView(tokenInput)
        col.addView(saveBtn)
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

        overlayStatusText.text = "Floating Bubble Overlay: ${if (hasOverlay) "Granted" else "Needed"}"
        notifStatusText.text = "Unread Notification Watcher: ${if (hasNotif) "Granted" else "Needed"}"
        accessStatusText.text = "Accessibility Chat Copilot: ${if (hasAccess) "Active" else "Needed"}"
    }
}
