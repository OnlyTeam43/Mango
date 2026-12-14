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
import android.view.Gravity
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.floatingactionbutton.FloatingActionButton
import java.io.File
import java.io.FileOutputStream

class MainActivity : AppCompatActivity() {

    private lateinit var contactsFrame: FrameLayout
    private lateinit var contactsListLayout: LinearLayout
    private lateinit var syncStatusText: TextView

    private lateinit var notesFrame: FrameLayout
    private lateinit var notesListLayout: LinearLayout

    private lateinit var botContainer: ScrollView
    private lateinit var webView: WebView
    private lateinit var settingsContainer: ScrollView
    private lateinit var bottomNav: BottomNavigationView

    private lateinit var overlayStatusText: TextView
    private lateinit var notifStatusText: TextView
    private lateinit var accessStatusText: TextView
    private lateinit var livePreviewText: TextView

    private var pendingAvatarContact: MobileContact? = null

    private val pickAvatarLauncher = registerForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri: Uri? ->
        val target = pendingAvatarContact ?: return@registerForActivityResult
        pendingAvatarContact = null
        if (uri == null) return@registerForActivityResult

        runCatching {
            val avatarDir = File(filesDir, "avatars").apply { mkdirs() }
            val outFile = File(avatarDir, "${target.id}.jpg")
            contentResolver.openInputStream(uri)?.use { input ->
                FileOutputStream(outFile).use { output -> input.copyTo(output) }
            }
            val updated = target.copy(avatarPath = outFile.absolutePath)
            MangoBotState.upsertContact(this, updated)
            Toast.makeText(this, "Profile photo updated!", Toast.LENGTH_SHORT).show()
        }.onFailure {
            Toast.makeText(this, "Could not load selected image", Toast.LENGTH_SHORT).show()
        }
    }

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    private fun roundedCard(): GradientDrawable = GradientDrawable().apply {
        setColor(Color.WHITE)
        cornerRadius = dp(14).toFloat()
        setStroke(dp(1), Color.parseColor("#E5E5EA"))
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#F5F5F7"))
        }

        // Apply top & side insets only on root; BottomNavigationView handles bottom bar cleanly without double uplifting
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left, bars.top, bars.right, 0)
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

        contactsFrame = buildContactsTab()
        notesFrame = buildNotesTab()
        botContainer = buildBotTab()
        webView = buildWebViewTab()
        settingsContainer = buildSettingsTab()

        val matchParent = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        )
        contentHost.addView(contactsFrame, matchParent)
        contentHost.addView(notesFrame, matchParent)
        contentHost.addView(botContainer, matchParent)
        contentHost.addView(webView, matchParent)
        contentHost.addView(settingsContainer, matchParent)

        contactsFrame.visibility = View.VISIBLE
        notesFrame.visibility = View.GONE
        botContainer.visibility = View.GONE
        webView.visibility = View.GONE
        settingsContainer.visibility = View.GONE

        val divider = View(this).apply {
            setBackgroundColor(Color.parseColor("#E5E5EA"))
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                dp(1)
            )
        }

        val navColors = ColorStateList(
            arrayOf(
                intArrayOf(android.R.attr.state_checked),
                intArrayOf(-android.R.attr.state_checked)
            ),
            intArrayOf(
                Color.parseColor("#FF9F0A"),
                Color.parseColor("#6E6E73")
            )
        )

        bottomNav = BottomNavigationView(this).apply {
            setBackgroundColor(Color.WHITE)
            elevation = 0f
            isItemActiveIndicatorEnabled = false
            labelVisibilityMode = BottomNavigationView.LABEL_VISIBILITY_LABELED
            itemIconSize = dp(20)
            itemIconTintList = navColors
            itemTextColor = navColors
            menu.add(0, 1, 0, "Contacts").setIcon(R.drawable.ic_nav_crm)
            menu.add(0, 2, 1, "Notes").setIcon(R.drawable.ic_nav_notes)
            menu.add(0, 3, 2, "Bot").setIcon(R.drawable.ic_nav_bot)
            menu.add(0, 4, 3, "Web").setIcon(R.drawable.ic_nav_web)
            menu.add(0, 5, 4, "Settings").setIcon(R.drawable.ic_nav_settings)

            setOnItemSelectedListener { item ->
                contactsFrame.visibility = if (item.itemId == 1) View.VISIBLE else View.GONE
                notesFrame.visibility = if (item.itemId == 2) View.VISIBLE else View.GONE
                botContainer.visibility = if (item.itemId == 3) View.VISIBLE else View.GONE
                webView.visibility = if (item.itemId == 4) View.VISIBLE else View.GONE
                settingsContainer.visibility = if (item.itemId == 5) View.VISIBLE else View.GONE
                true
            }
        }

        root.addView(contentHost)
        root.addView(divider)
        root.addView(bottomNav)
        setContentView(root)
        handleAuthDeepLink(intent)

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

        MangoBotState.addContactListener(this) { list ->
            contactsListLayout.post {
                ContactsUiHelper.renderContacts(
                    ctx = this,
                    container = contactsListLayout,
                    contacts = list,
                    onPickAvatar = { c ->
                        pendingAvatarContact = c
                        pickAvatarLauncher.launch("image/*")
                    },
                    onSaveContact = { saved ->
                        MangoBotState.upsertContact(this, saved)
                        MangoApiClient.syncManualContactToCloud(this, saved)
                        Toast.makeText(this, "Saved ${saved.name}", Toast.LENGTH_SHORT).show()
                    },
                    onDeleteContact = { id ->
                        MangoBotState.saveContacts(
                            this,
                            MangoBotState.getContacts(this).filterNot { it.id == id }
                        )
                    }
                )
            }
        }

        MangoBotState.addNoteListener(this) { list ->
            notesListLayout.post {
                NotesUiHelper.renderNotes(
                    ctx = this,
                    container = notesListLayout,
                    notes = list,
                    onToggleCheckbox = { note, lineIdx, checked ->
                        val lines = note.body.split("\n").toMutableList()
                        if (lineIdx in lines.indices) {
                            val t = lines[lineIdx].trimStart()
                            if (t.startsWith("[ ] ") || t.startsWith("[x] ") || t.startsWith("[X] ")) {
                                lines[lineIdx] = (if (checked) "[x] " else "[ ] ") + t.substring(4)
                                MangoBotState.upsertNote(
                                    this,
                                    note.copy(body = lines.joinToString("\n"), updatedAt = "Updated now")
                                )
                            }
                        }
                    },
                    onEditNote = { note ->
                        NotesUiHelper.showRichNoteDialog(this, note) { updated ->
                            MangoBotState.upsertNote(this, updated)
                        }
                    },
                    onDeleteNote = { id -> MangoBotState.deleteNote(this, id) }
                )
            }
        }

        MangoBotState.addListener { snap ->
            livePreviewText.post {
                livePreviewText.text =
                    "Unread: ${snap.unreadCount}\nLead: ${snap.contactName} (${snap.channel})\nScore: ${snap.aiScore}/100 · ${snap.statusText}\nDraft: ${snap.draftedReply}"
            }
        }

        MangoApiClient.pullCloudContacts(this) { _, status ->
            syncStatusText.post { syncStatusText.text = status }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleAuthDeepLink(intent)
    }

    private fun handleAuthDeepLink(intent: Intent?) {
        val uri = intent?.data ?: return
        if (uri.scheme == "mangoleads" && uri.host == "auth") {
            val at = uri.getQueryParameter("access_token") ?: return
            val rt = uri.getQueryParameter("refresh_token") ?: return
            val base = MangoBotState.getServerUrl(this).trimEnd('/')
            bottomNav.selectedItemId = 4
            webView.loadUrl(
                "$base/workspace?section=crm#mobile_at=${Uri.encode(at)}&mobile_rt=${Uri.encode(rt)}"
            )
            Toast.makeText(this, "Signed in to MangoLeads!", Toast.LENGTH_SHORT).show()
        }
    }

    override fun onResume() {
        super.onResume()
        refreshPermissionStatus()
    }

    private fun buildContactsTab(): FrameLayout {
        val frame = FrameLayout(this)
        val outerCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(16), dp(12), dp(16), dp(12))
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTxt = TextView(this).apply {
            text = "Contacts"
            textSize = 19f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        syncStatusText = TextView(this).apply {
            text = "Tap any contact to view or edit"
            textSize = 11f
            setTextColor(Color.parseColor("#86868B"))
        }
        titleCol.addView(titleTxt)
        titleCol.addView(syncStatusText)

        val syncBtn = TextView(this).apply {
            text = "Sync"
            textSize = 12f
            setTextColor(Color.parseColor("#1D1D1F"))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F5F5F7"))
                cornerRadius = dp(8).toFloat()
            }
            setPadding(dp(12), dp(6), dp(12), dp(6))
            setOnClickListener {
                syncStatusText.text = "Syncing..."
                MangoApiClient.pullCloudContacts(this@MainActivity) { _, msg ->
                    syncStatusText.post { syncStatusText.text = msg }
                }
            }
        }
        topBar.addView(titleCol)
        topBar.addView(syncBtn)

        val scroll = ScrollView(this)
        contactsListLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(80))
        }
        scroll.addView(contactsListLayout)

        outerCol.addView(topBar)
        outerCol.addView(
            scroll,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        )

        val addFab = FloatingActionButton(this).apply {
            setImageResource(android.R.drawable.ic_input_add)
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FF9F0A"))
            imageTintList = ColorStateList.valueOf(Color.WHITE)
            setOnClickListener {
                ContactsUiHelper.showContactProfileDialog(
                    ctx = this@MainActivity,
                    existing = null,
                    onPickAvatar = null,
                    onSave = { created ->
                        MangoBotState.upsertContact(this@MainActivity, created)
                        MangoApiClient.syncManualContactToCloud(this@MainActivity, created)
                        Toast.makeText(this@MainActivity, "Saved ${created.name}", Toast.LENGTH_SHORT).show()
                    }
                )
            }
        }
        val fabLp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.END
        ).apply {
            marginEnd = dp(16)
            bottomMargin = dp(16)
        }

        frame.addView(
            outerCol,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        frame.addView(addFab, fabLp)
        return frame
    }

    private fun buildNotesTab(): FrameLayout {
        val frame = FrameLayout(this)
        val outerCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(16), dp(12), dp(16), dp(12))
        }
        val titleTxt = TextView(this).apply {
            text = "Notes"
            textSize = 19f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        topBar.addView(titleTxt)

        val scroll = ScrollView(this)
        notesListLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(80))
        }
        scroll.addView(notesListLayout)

        outerCol.addView(topBar)
        outerCol.addView(
            scroll,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        )

        val addFab = FloatingActionButton(this).apply {
            setImageResource(android.R.drawable.ic_input_add)
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FF9F0A"))
            imageTintList = ColorStateList.valueOf(Color.WHITE)
            setOnClickListener {
                NotesUiHelper.showRichNoteDialog(this@MainActivity, null) { created ->
                    MangoBotState.upsertNote(this@MainActivity, created)
                }
            }
        }
        val fabLp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.END
        ).apply {
            marginEnd = dp(16)
            bottomMargin = dp(16)
        }

        frame.addView(
            outerCol,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        frame.addView(addFab, fabLp)
        return frame
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun buildWebViewTab(): WebView = WebView(this).apply {
        isFocusable = true
        isFocusableInTouchMode = true
        setInitialScale(0)
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(false)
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
                val urlStr = uri.toString()
                if (scheme == "http" || scheme == "https") {
                    if (uri.host?.contains("accounts.google.com") == true ||
                        urlStr.contains("/auth/v1/authorize") ||
                        urlStr.contains("/auth/mobile-login")
                    ) {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                        return true
                    }
                    return false
                }
                if (scheme == "mangoleads") {
                    handleAuthDeepLink(Intent(Intent.ACTION_VIEW, uri))
                    return true
                }
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                return true
            }
        }

        loadUrl("${MangoBotState.getServerUrl(this@MainActivity)}/workspace?section=crm")
    }

    private fun buildBotTab(): ScrollView {
        val scroll = ScrollView(this)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(18), dp(16), dp(24))
        }

        val header = TextView(this).apply {
            text = "MangoLeads Bot Copilot"
            textSize = 19f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        val sub = TextView(this).apply {
            text = "Reads open WhatsApp/Instagram chat, syncs leads, and drafts text by AI or Voice."
            textSize = 12f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(0, dp(4), 0, dp(14))
        }

        val toggleCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedCard()
            setPadding(dp(16), dp(12), dp(16), dp(12))
        }

        @SuppressLint("UseSwitchCompatOrMaterialCode")
        val masterSwitch = Switch(this).apply {
            text = "Floating Bot Bubble"
            isChecked = MangoBotState.isBotEnabled(this@MainActivity)
            textSize = 15f
            setTextColor(Color.parseColor("#1D1D1F"))
            setOnCheckedChangeListener { _, checked ->
                MangoBotState.setBotEnabled(this@MainActivity, checked)
                if (checked) startBubbleIfPermitted()
                else stopService(Intent(this@MainActivity, MangoBubbleService::class.java))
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

        overlayStatusText = TextView(this).apply { textSize = 12f; setTextColor(Color.parseColor("#1D1D1F")) }
        val overlayBtn = Button(this).apply {
            text = "1. Grant Floating Bubble"
            textSize = 12f
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            }
        }

        notifStatusText = TextView(this).apply {
            textSize = 12f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(10), 0, 0)
        }
        val notifBtn = Button(this).apply {
            text = "2. Enable Unread Listener"
            textSize = 12f
            setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        }

        accessStatusText = TextView(this).apply {
            textSize = 12f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(10), 0, 0)
        }
        val accessBtn = Button(this).apply {
            text = "3. Enable Chat Copilot"
            textSize = 12f
            setOnClickListener { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
        }

        val voiceBtn = Button(this).apply {
            text = "Voice Write Message"
            textSize = 12f
            setOnClickListener {
                startActivity(Intent(this@MainActivity, VoiceInputActivity::class.java))
            }
        }

        val launchBubbleBtn = Button(this).apply {
            text = "Launch Bot Bubble"
            textSize = 12f
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener { startBubbleIfPermitted() }
        }
        val launchLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(10) }

        permsCard.addView(overlayStatusText)
        permsCard.addView(overlayBtn)
        permsCard.addView(notifStatusText)
        permsCard.addView(notifBtn)
        permsCard.addView(accessStatusText)
        permsCard.addView(accessBtn)
        permsCard.addView(voiceBtn, launchLp)
        permsCard.addView(launchBubbleBtn, launchLp)

        livePreviewText = TextView(this).apply {
            text = "Waiting for WhatsApp or Instagram chat..."
            textSize = 12f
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
            setPadding(dp(16), dp(18), dp(16), dp(24))
        }

        val card = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedCard()
            setPadding(dp(16), dp(16), dp(16), dp(16))
        }

        val title = TextView(this).apply {
            text = "Sync & AI Settings"
            textSize = 17f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, 0, 0, dp(12))
        }

        val urlInput = EditText(this).apply {
            hint = "Website URL (https://mangoleads.vercel.app)"
            setText(MangoBotState.getServerUrl(this@MainActivity))
        }

        val tokenInput = EditText(this).apply {
            hint = "Bot Pairing Key (mango_mcp_...)"
            setText(MangoBotState.getPairingToken(this@MainActivity))
        }

        val geminiInput = EditText(this).apply {
            hint = "Gemini API Key (AIza...)"
            setText(MangoBotState.getGeminiApiKey(this@MainActivity))
        }

        val saveBtn = Button(this).apply {
            text = "Save Settings & Sync"
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener {
                MangoBotState.setServerUrl(this@MainActivity, urlInput.text.toString())
                MangoBotState.setPairingToken(this@MainActivity, tokenInput.text.toString())
                MangoBotState.setGeminiApiKey(this@MainActivity, geminiInput.text.toString())
                webView.loadUrl("${MangoBotState.getServerUrl(this@MainActivity)}/workspace?section=crm")
                MangoApiClient.pullCloudContacts(this@MainActivity) { _, msg ->
                    syncStatusText.post { syncStatusText.text = msg }
                }
                Toast.makeText(this@MainActivity, "Saved!", Toast.LENGTH_SHORT).show()
            }
        }
        val btnLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = dp(14) }

        val googleBtn = Button(this).apply {
            text = "Sign In with Google"
            setOnClickListener {
                val base = MangoBotState.getServerUrl(this@MainActivity).trimEnd('/')
                runCatching {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("$base/auth/mobile-login")))
                }
            }
        }

        card.addView(title)
        card.addView(urlInput)
        card.addView(tokenInput)
        card.addView(geminiInput)
        card.addView(saveBtn, btnLp)
        card.addView(googleBtn, btnLp)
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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) startForegroundService(intent)
        else startService(intent)
    }

    private fun refreshPermissionStatus() {
        val hasOverlay = Settings.canDrawOverlays(this)
        val hasNotif = NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
        val hasAccess = MangoAccessibilityService.instance != null

        overlayStatusText.text = "1. Floating Bubble: ${if (hasOverlay) "Granted" else "Needed"}"
        notifStatusText.text = "2. Unread Listener: ${if (hasNotif) "Granted" else "Needed"}"
        accessStatusText.text = "3. Accessibility Copilot: ${if (hasAccess) "Active" else "Needed"}"
    }
}
