package app.mangoleads.bot

import android.accessibilityservice.AccessibilityServiceInfo
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.accessibility.AccessibilityManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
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
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class MainActivity : AppCompatActivity() {

    private lateinit var appTopBar: LinearLayout
    private lateinit var topDivider: View
    private lateinit var headerTitleText: TextView
    private lateinit var headerSyncBtn: TextView

    private lateinit var contactsFrame: FrameLayout
    private lateinit var contactsListLayout: LinearLayout
    private lateinit var syncStatusText: TextView

    private lateinit var notesFrame: FrameLayout
    private lateinit var notesListLayout: LinearLayout
    private lateinit var notesEditorFrame: LinearLayout

    private lateinit var scrapperFrame: FrameLayout
    private lateinit var scrapperListLayout: LinearLayout

    private lateinit var botContainer: ScrollView
    private lateinit var webView: WebView
    private lateinit var settingsContainer: ScrollView
    private lateinit var bottomNav: BottomNavigationView
    private lateinit var dividerView: View

    private lateinit var overlayStatusText: TextView
    private lateinit var notifStatusText: TextView
    private lateinit var accessStatusText: TextView
    private lateinit var livePreviewText: TextView
    private lateinit var accountStatusText: TextView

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

        appTopBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(12), dp(10), dp(14), dp(10))
        }
        val hamburgerBtn = ImageView(this).apply {
            setImageResource(R.drawable.ic_nav_hamburger)
            setPadding(dp(6), dp(6), dp(12), dp(6))
            layoutParams = LinearLayout.LayoutParams(dp(40), dp(34))
            scaleType = ImageView.ScaleType.CENTER_INSIDE
            setOnClickListener { showHamburgerMenu() }
        }
        headerTitleText = TextView(this).apply {
            text = "Contacts"
            textSize = 17f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        headerSyncBtn = TextView(this).apply {
            text = "Sync"
            textSize = 12f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F5F5F7"))
                cornerRadius = dp(6).toFloat()
            }
            setPadding(dp(10), dp(6), dp(10), dp(6))
            setOnClickListener {
                syncStatusText.text = "Syncing..."
                MangoApiClient.pullCloudContacts(this@MainActivity) { _, msg ->
                    syncStatusText.post { syncStatusText.text = msg }
                }
            }
        }
        appTopBar.addView(hamburgerBtn)
        appTopBar.addView(headerTitleText)
        appTopBar.addView(headerSyncBtn)

        topDivider = View(this).apply {
            setBackgroundColor(Color.parseColor("#EFEFF4"))
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1))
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
        notesEditorFrame = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        ViewCompat.setOnApplyWindowInsetsListener(notesEditorFrame) { v, insets ->
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            val nav = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
            v.setPadding(0, 0, 0, maxOf(ime.bottom, nav.bottom))
            insets
        }
        scrapperFrame = buildScrapperTab()
        botContainer = buildBotTab()
        webView = buildWebViewTab()
        settingsContainer = buildSettingsTab()

        val matchParent = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.MATCH_PARENT
        )
        contentHost.addView(contactsFrame, matchParent)
        contentHost.addView(notesFrame, matchParent)
        contentHost.addView(notesEditorFrame, matchParent)
        contentHost.addView(scrapperFrame, matchParent)
        contentHost.addView(botContainer, matchParent)
        contentHost.addView(webView, matchParent)
        contentHost.addView(settingsContainer, matchParent)

        contactsFrame.visibility = View.VISIBLE
        notesFrame.visibility = View.GONE
        notesEditorFrame.visibility = View.GONE
        scrapperFrame.visibility = View.GONE
        botContainer.visibility = View.GONE
        webView.visibility = View.GONE
        settingsContainer.visibility = View.GONE

        dividerView = View(this).apply {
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
            menu.add(0, 3, 2, "Scrapper").setIcon(R.drawable.ic_nav_scrapper)
            menu.add(0, 4, 3, "Monga").setIcon(R.drawable.ic_nav_bot)
            menu.add(0, 5, 4, "Settings").setIcon(R.drawable.ic_nav_settings)

            setOnItemSelectedListener { item ->
                showBottomTab(item.itemId)
                true
            }
        }

        root.addView(appTopBar)
        root.addView(topDivider)
        root.addView(contentHost)
        root.addView(dividerView)
        root.addView(bottomNav)
        setContentView(root)
        handleAuthDeepLink(intent)

        onBackPressedDispatcher.addCallback(
            this,
            object : OnBackPressedCallback(true) {
                override fun handleOnBackPressed() {
                    when {
                        notesEditorFrame.visibility == View.VISIBLE -> closeFullPageNote()
                        webView.visibility == View.VISIBLE && webView.canGoBack() -> webView.goBack()
                        webView.visibility == View.VISIBLE -> bottomNav.selectedItemId = 1
                        else -> {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                        }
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
                    onEditNote = { note -> openFullPageNote(note) },
                    onDeleteNote = { id -> MangoBotState.deleteNote(this, id) }
                )
            }
        }

        MangoBotState.addScrapperListener(this) { groups ->
            scrapperListLayout.post {
                ScrapperUiHelper.renderGroups(
                    ctx = this,
                    container = scrapperListLayout,
                    groups = groups,
                    onAddMembersToContacts = { grp ->
                        var added = 0
                        grp.members.forEach { m ->
                            val c = MobileContact(
                                id = "c_grp_${m.phone.replace(Regex("[^\\d]"), "")}",
                                name = m.displayName.ifBlank { "${grp.groupName} (${m.phone})" },
                                phone = m.phone,
                                socialDetail = "",
                                about = "Scraped from WhatsApp group: ${grp.groupName}",
                                approxDealPrice = "",
                                socialTag = "WhatsApp"
                            )
                            MangoBotState.upsertContact(this, c)
                            MangoApiClient.syncManualContactToCloud(this, c)
                            added += 1
                        }
                        Toast.makeText(
                            this,
                            "Added $added numbers from ${grp.groupName} to Contacts!",
                            Toast.LENGTH_SHORT
                        ).show()
                    },
                    onSyncGroup = { grp ->
                        MangoApiClient.pushScrapedGroupToCloud(this, grp) { _, msg ->
                            runOnUiThread {
                                Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                            }
                        }
                    },
                    onDeleteGroup = { id -> MangoBotState.deleteScrapedGroup(this, id) }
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

    private fun showBottomTab(tabId: Int) {
        appTopBar.visibility = View.VISIBLE
        topDivider.visibility = View.VISIBLE
        dividerView.visibility = View.VISIBLE
        bottomNav.visibility = View.VISIBLE
        notesEditorFrame.visibility = View.GONE
        webView.visibility = View.GONE

        contactsFrame.visibility = if (tabId == 1) View.VISIBLE else View.GONE
        notesFrame.visibility = if (tabId == 2) View.VISIBLE else View.GONE
        scrapperFrame.visibility = if (tabId == 3) View.VISIBLE else View.GONE
        botContainer.visibility = if (tabId == 4) View.VISIBLE else View.GONE
        settingsContainer.visibility = if (tabId == 5) View.VISIBLE else View.GONE

        headerTitleText.text = when (tabId) {
            1 -> "Contacts"
            2 -> "Notes"
            3 -> "Scrapper"
            4 -> "Monga"
            5 -> "Settings"
            else -> "MangoLeads"
        }
        headerSyncBtn.visibility = if (tabId == 1) View.VISIBLE else View.GONE
    }

    private fun showWebViewTab() {
        // Hide native top bar so Web CRM shows ONLY the single official website hamburger
        appTopBar.visibility = View.GONE
        topDivider.visibility = View.GONE
        dividerView.visibility = View.VISIBLE
        bottomNav.visibility = View.VISIBLE
        contactsFrame.visibility = View.GONE
        notesFrame.visibility = View.GONE
        notesEditorFrame.visibility = View.GONE
        scrapperFrame.visibility = View.GONE
        botContainer.visibility = View.GONE
        settingsContainer.visibility = View.GONE
        webView.visibility = View.VISIBLE
    }

    private fun showHamburgerMenu() {
        val base = MangoBotState.getServerUrl(this).trimEnd('/')
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(18), dp(16), dp(18), dp(16))
        }
        lateinit var dialog: AlertDialog

        // Brand Header (M + leaf logo + Mango People matching website sidebar)
        val top = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 0, 0, dp(12))
        }
        val logo = ImageView(this).apply { setImageResource(R.drawable.ic_mango_launcher) }
        val brandTxt = TextView(this).apply {
            text = "Mango People"
            textSize = 16f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val close = TextView(this).apply {
            text = "✕"
            textSize = 15f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(dp(8), dp(4), dp(4), dp(4))
            setOnClickListener { dialog.dismiss() }
        }
        top.addView(logo, LinearLayout.LayoutParams(dp(28), dp(28)).apply { marginEnd = dp(10) })
        top.addView(brandTxt)
        top.addView(close)
        container.addView(top)

        fun sectionHeader(label: String) {
            container.addView(TextView(this).apply {
                text = label
                textSize = 10f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#86868B"))
                setPadding(dp(4), dp(8), 0, dp(6))
            })
        }

        fun menuItem(title: String, iconRes: Int, highlight: Boolean = false, onClick: () -> Unit) {
            val row = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = GradientDrawable().apply {
                    setColor(Color.parseColor(if (highlight) "#FFF7EB" else "#FFFFFF"))
                    cornerRadius = dp(12).toFloat()
                    if (highlight) setStroke(dp(1), Color.parseColor("#FFD699"))
                }
                setPadding(dp(12), dp(10), dp(12), dp(10))
                setOnClickListener {
                    dialog.dismiss()
                    onClick()
                }
            }
            row.addView(ImageView(this).apply { setImageResource(iconRes) }, LinearLayout.LayoutParams(dp(18), dp(18)).apply { marginEnd = dp(12) })
            row.addView(TextView(this).apply {
                text = title
                textSize = 14f
                setTypeface(if (highlight) Typeface.DEFAULT_BOLD else Typeface.DEFAULT)
                setTextColor(Color.parseColor("#1D1D1F"))
            })
            container.addView(row, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { bottomMargin = dp(4) })
        }

        sectionHeader("WORKSPACE")
        menuItem("Mango Space", R.drawable.ic_mango_mark, webView.visibility == View.VISIBLE && (webView.url?.contains("section=mango-space") == true)) {
            showWebViewTab()
            webView.loadUrl("$base/workspace?section=mango-space")
        }
        menuItem("Notes & Docs", R.drawable.ic_nav_notes, notesFrame.visibility == View.VISIBLE) {
            bottomNav.selectedItemId = 2
        }
        menuItem("CRM", R.drawable.ic_nav_crm, webView.visibility == View.VISIBLE && (webView.url?.contains("section=crm") == true)) {
            showWebViewTab()
            webView.loadUrl("$base/workspace?section=crm")
        }
        menuItem("Monga", R.drawable.ic_nav_bot, botContainer.visibility == View.VISIBLE) {
            bottomNav.selectedItemId = 4
        }

        sectionHeader("MOBILE TOOLS")
        menuItem("Contacts", R.drawable.ic_nav_crm, contactsFrame.visibility == View.VISIBLE) {
            bottomNav.selectedItemId = 1
        }
        menuItem("Scrapper", R.drawable.ic_nav_scrapper, scrapperFrame.visibility == View.VISIBLE) {
            bottomNav.selectedItemId = 3
        }
        menuItem("Settings", R.drawable.ic_nav_settings, settingsContainer.visibility == View.VISIBLE) {
            bottomNav.selectedItemId = 5
        }

        dialog = AlertDialog.Builder(this).setView(container).create()
        dialog.show()
    }

    private fun openFullPageNote(existing: MobileNote?) {
        appTopBar.visibility = View.GONE
        topDivider.visibility = View.GONE
        dividerView.visibility = View.GONE
        bottomNav.visibility = View.GONE
        contactsFrame.visibility = View.GONE
        notesFrame.visibility = View.GONE
        scrapperFrame.visibility = View.GONE
        botContainer.visibility = View.GONE
        webView.visibility = View.GONE
        settingsContainer.visibility = View.GONE
        notesEditorFrame.visibility = View.VISIBLE
        ViewCompat.requestApplyInsets(notesEditorFrame)

        NotesUiHelper.buildFullPageNoteEditor(
            ctx = this,
            host = notesEditorFrame,
            existing = existing,
            onSave = { saved -> MangoBotState.upsertNote(this, saved) },
            onDelete = { id -> MangoBotState.deleteNote(this, id) },
            onClose = { closeFullPageNote() }
        )
    }

    private fun closeFullPageNote() {
        notesEditorFrame.removeAllViews()
        notesEditorFrame.visibility = View.GONE
        bottomNav.selectedItemId = 2
        showBottomTab(2)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleAuthDeepLink(intent)
    }

    private fun decodeEmailFromJwt(token: String): String {
        return runCatching {
            val parts = token.split(".")
            if (parts.size < 2) return@runCatching ""
            val payload = String(Base64.decode(parts[1], Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP))
            JSONObject(payload).optString("email", "")
        }.getOrDefault("")
    }

    private fun handleAuthDeepLink(intent: Intent?) {
        val uri = intent?.data ?: return
        if (uri.scheme == "mangoleads" && uri.host == "auth") {
            val at = uri.getQueryParameter("access_token") ?: return
            val rt = uri.getQueryParameter("refresh_token") ?: return
            val base = MangoBotState.getServerUrl(this).trimEnd('/')
            val email = decodeEmailFromJwt(at)
            if (email.isNotBlank()) {
                getSharedPreferences("mango_bot_prefs", Context.MODE_PRIVATE)
                    .edit()
                    .putString("signed_in_email", email)
                    .apply()
                if (::accountStatusText.isInitialized) {
                    accountStatusText.text = "Signed in: $email"
                    accountStatusText.setTextColor(Color.parseColor("#248A3D"))
                }
            }
            CookieManager.getInstance().flush()
            showWebViewTab()
            webView.loadUrl(
                "$base/workspace?section=crm&mobile_at=${Uri.encode(at)}&mobile_rt=${Uri.encode(rt)}&ts=${System.currentTimeMillis()}"
            )
            Toast.makeText(
                this,
                if (email.isNotBlank()) "Signed in as $email" else "Signed in to MangoLeads!",
                Toast.LENGTH_SHORT
            ).show()
        }
    }

    override fun onResume() {
        super.onResume()
        refreshPermissionStatus()
    }

    private fun buildContactsTab(): FrameLayout {
        val frame = FrameLayout(this)
        val outerCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        syncStatusText = TextView(this).apply {
            text = "Tap any contact card to edit or add photo"
            textSize = 11f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(dp(16), dp(8), dp(16), dp(4))
        }

        val scroll = ScrollView(this)
        contactsListLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(6), dp(14), dp(80))
        }
        scroll.addView(contactsListLayout)

        outerCol.addView(syncStatusText)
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

        val subHint = TextView(this).apply {
            text = "Tap any note to edit or write with tools"
            textSize = 11f
            setTextColor(Color.parseColor("#86868B"))
            setPadding(dp(16), dp(8), dp(16), dp(4))
        }

        val scroll = ScrollView(this)
        notesListLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(6), dp(14), dp(80))
        }
        scroll.addView(notesListLayout)

        outerCol.addView(subHint)
        outerCol.addView(
            scroll,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        )

        val addFab = FloatingActionButton(this).apply {
            setImageResource(android.R.drawable.ic_input_add)
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FF9F0A"))
            imageTintList = ColorStateList.valueOf(Color.WHITE)
            setOnClickListener { openFullPageNote(null) }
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

    private fun buildScrapperTab(): FrameLayout {
        val frame = FrameLayout(this)
        val outerCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        val topCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = roundedCard()
            setPadding(dp(14), dp(12), dp(14), dp(12))
        }
        val topCardLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply {
            setMargins(dp(14), dp(10), dp(14), dp(8))
        }

        val autoScrapeSwitch = Switch(this).apply {
            text = "Auto Scrape WhatsApp Group Info on Scroll"
            isChecked = MangoBotState.isGroupScrapeEnabled(this@MainActivity)
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            setOnCheckedChangeListener { _, checked ->
                MangoBotState.setGroupScrapeEnabled(this@MainActivity, checked)
                Toast.makeText(
                    this@MainActivity,
                    if (checked) "Open WhatsApp -> Group Info & scroll members!" else "Auto Scrape paused",
                    Toast.LENGTH_SHORT
                ).show()
            }
        }

        val actionBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(8), 0, 0)
        }
        val bubbleLaunchBtn = Button(this).apply {
            text = "Launch Bubble"
            textSize = 11f
            setBackgroundColor(Color.parseColor("#25D366"))
            setTextColor(Color.WHITE)
            setOnClickListener { startBubbleIfPermitted() }
        }
        val pasteExtractBtn = Button(this).apply {
            text = "+ Paste / Extract"
            textSize = 11f
            setOnClickListener {
                ScrapperUiHelper.showManualTextExtractDialog(this@MainActivity) { gName, members ->
                    val (grp, added) = MangoBotState.mergeScrapedGroup(this@MainActivity, gName, members)
                    MangoApiClient.pushScrapedGroupToCloud(this@MainActivity, grp)
                    Toast.makeText(
                        this@MainActivity,
                        "Saved +$added new to ${grp.groupName} (${grp.members.size} total)",
                        Toast.LENGTH_SHORT
                    ).show()
                }
            }
        }
        val bLp = LinearLayout.LayoutParams(0, dp(36), 1f).apply { marginEnd = dp(6) }
        actionBar.addView(bubbleLaunchBtn, bLp)
        actionBar.addView(pasteExtractBtn, LinearLayout.LayoutParams(0, dp(36), 1f))

        topCard.addView(autoScrapeSwitch)
        topCard.addView(actionBar)

        val scroll = ScrollView(this)
        scrapperListLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(4), dp(14), dp(80))
        }
        scroll.addView(scrapperListLayout)

        outerCol.addView(topCard, topCardLp)
        outerCol.addView(
            scroll,
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        )

        val addFab = FloatingActionButton(this).apply {
            setImageResource(android.R.drawable.ic_input_add)
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FF9F0A"))
            imageTintList = ColorStateList.valueOf(Color.WHITE)
            setOnClickListener {
                ScrapperUiHelper.showManualTextExtractDialog(this@MainActivity) { gName, members ->
                    val (grp, added) = MangoBotState.mergeScrapedGroup(this@MainActivity, gName, members)
                    MangoApiClient.pushScrapedGroupToCloud(this@MainActivity, grp)
                    Toast.makeText(
                        this@MainActivity,
                        "Saved +$added new to ${grp.groupName}",
                        Toast.LENGTH_SHORT
                    ).show()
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

        val headerRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val mascotView = ImageView(this).apply {
            setImageResource(R.drawable.ic_monga_mascot)
        }
        val header = TextView(this).apply {
            text = "Monga"
            textSize = 20f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        headerRow.addView(mascotView, LinearLayout.LayoutParams(dp(34), dp(34)).apply { marginEnd = dp(8) })
        headerRow.addView(header)
        val sub = TextView(this).apply {
            text = "Reads your open WhatsApp/IG chat (last 10-15 messages), detects unsaved names, and drafts replies to the other person."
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
            text = "Floating Monga Bubble"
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
            text = "Launch Monga"
            textSize = 12f
            setBackgroundColor(Color.parseColor("#FF9F0A"))
            setTextColor(Color.WHITE)
            setOnClickListener { startBubbleIfPermitted() }
        }
        val pinWidgetBtn = Button(this).apply {
            text = "Add Monga Quick Widget to Home"
            textSize = 12f
            setOnClickListener {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    val awm = getSystemService(AppWidgetManager::class.java)
                    val provider = ComponentName(this@MainActivity, MongaWidgetProvider::class.java)
                    if (awm != null && awm.isRequestPinAppWidgetSupported) {
                        awm.requestPinAppWidget(provider, null, null)
                    } else {
                        Toast.makeText(this@MainActivity, "Long-press Home screen -> Widgets -> Monga", Toast.LENGTH_LONG).show()
                    }
                } else {
                    Toast.makeText(this@MainActivity, "Long-press Home screen -> Widgets -> Monga", Toast.LENGTH_LONG).show()
                }
            }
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
        permsCard.addView(pinWidgetBtn, launchLp)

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

        col.addView(headerRow)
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
            setPadding(0, 0, 0, dp(6))
        }

        val savedEmail = getSharedPreferences("mango_bot_prefs", Context.MODE_PRIVATE)
            .getString("signed_in_email", "").orEmpty()
        accountStatusText = TextView(this).apply {
            text = if (savedEmail.isNotBlank()) "Signed in: $savedEmail" else "Not signed in with Google yet"
            textSize = 12f
            setTextColor(Color.parseColor(if (savedEmail.isNotBlank()) "#248A3D" else "#86868B"))
            setPadding(0, 0, 0, dp(10))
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
            hint = "Gemini API Key (AQ... or AIza...)"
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
        card.addView(accountStatusText)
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

    private fun isAccessibilityServiceEnabled(): Boolean {
        if (MangoAccessibilityService.instance != null) return true
        val am = getSystemService(Context.ACCESSIBILITY_SERVICE) as? AccessibilityManager
        val enabledList = am?.getEnabledAccessibilityServiceList(AccessibilityServiceInfo.FEEDBACK_ALL_MASK)
        if (enabledList?.any { it.resolveInfo?.serviceInfo?.packageName == packageName } == true) {
            return true
        }
        val flat = Settings.Secure.getString(
            contentResolver,
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        ) ?: return false
        return flat.split(':').any {
            it.startsWith("$packageName/") || it.contains(MangoAccessibilityService::class.java.name)
        }
    }

    private fun refreshPermissionStatus() {
        val hasOverlay = Settings.canDrawOverlays(this)
        val hasNotif = NotificationManagerCompat.getEnabledListenerPackages(this).contains(packageName)
        val hasAccess = isAccessibilityServiceEnabled()

        overlayStatusText.text = "1. Floating Bubble: ${if (hasOverlay) "Allowed ✓" else "Not Allowed"}"
        overlayStatusText.setTextColor(Color.parseColor(if (hasOverlay) "#248A3D" else "#FF375F"))

        notifStatusText.text = "2. Unread Listener: ${if (hasNotif) "Allowed ✓" else "Not Allowed"}"
        notifStatusText.setTextColor(Color.parseColor(if (hasNotif) "#248A3D" else "#FF375F"))

        accessStatusText.text = "3. Accessibility Copilot: ${if (hasAccess) "Allowed ✓" else "Not Allowed"}"
        accessStatusText.setTextColor(Color.parseColor(if (hasAccess) "#248A3D" else "#FF375F"))
    }
}
