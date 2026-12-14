package app.mangoleads.bot

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Intent
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.Gravity
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.Switch
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.bottomnavigation.BottomNavigationView
import com.google.android.material.floatingactionbutton.FloatingActionButton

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

        // Tab 1 (Default on App Open): Native Contacts Hub with Direct WhatsApp/Instagram & + Add Contact
        contactsFrame = buildContactsTab()

        // Tab 2: Quick Notes
        notesFrame = buildNotesTab()

        // Tab 3: Bot Control & Permissions
        botContainer = buildBotTab()

        // Tab 4: Live Web CRM
        webView = buildWebViewTab()

        // Tab 5: Pairing & Gemini Settings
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

        // Default landing: Contacts visible first!
        contactsFrame.visibility = View.VISIBLE
        notesFrame.visibility = View.GONE
        botContainer.visibility = View.GONE
        webView.visibility = View.GONE
        settingsContainer.visibility = View.GONE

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

        bottomNav = BottomNavigationView(this).apply {
            setBackgroundColor(Color.WHITE)
            labelVisibilityMode = BottomNavigationView.LABEL_VISIBILITY_LABELED
            itemIconTintList = navColors
            itemTextColor = navColors
            menu.add(0, 1, 0, "Contacts").setIcon(R.drawable.ic_nav_crm)
            menu.add(0, 2, 1, "Notes").setIcon(R.drawable.ic_nav_notes)
            menu.add(0, 3, 2, "Bot").setIcon(R.drawable.ic_nav_bot)
            menu.add(0, 4, 3, "Web CRM").setIcon(R.drawable.ic_mango_mark)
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
            contactsListLayout.post { renderContactsList(list) }
        }

        MangoBotState.addNoteListener(this) { list ->
            notesListLayout.post { renderNotesList(list) }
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

        val outerCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }

        // Clean Header Bar
        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(16), dp(14), dp(16), dp(14))
        }
        val titleCol = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTxt = TextView(this).apply {
            text = "Contacts"
            textSize = 20f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        syncStatusText = TextView(this).apply {
            text = "Ready"
            textSize = 11f
            setTextColor(Color.parseColor("#86868B"))
        }
        titleCol.addView(titleTxt)
        titleCol.addView(syncStatusText)

        val syncBtn = Button(this).apply {
            text = "Sync"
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
            setPadding(dp(14), dp(12), dp(14), dp(84))
        }
        scroll.addView(contactsListLayout)

        outerCol.addView(topBar)
        outerCol.addView(
            scroll,
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        )

        val addFab = FloatingActionButton(this).apply {
            setImageResource(android.R.drawable.ic_input_add)
            backgroundTintList = ColorStateList.valueOf(Color.parseColor("#FF9F0A"))
            imageTintList = ColorStateList.valueOf(Color.WHITE)
            setOnClickListener { showAddContactDialog() }
        }
        val fabLp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.END
        ).apply {
            marginEnd = dp(18)
            bottomMargin = dp(18)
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

    private fun renderContactsList(contacts: List<MobileContact>) {
        contactsListLayout.removeAllViews()

        if (contacts.isEmpty()) {
            val emptyTxt = TextView(this).apply {
                text = "No contacts yet. Tap + to add your first lead."
                textSize = 13f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(dp(12), dp(32), dp(12), dp(12))
            }
            contactsListLayout.addView(emptyTxt)
            return
        }

        contacts.forEach { contact ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = roundedCard()
                setPadding(dp(14), dp(14), dp(14), dp(14))
            }
            val cardLp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(10) }

            val topRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val nameTxt = TextView(this).apply {
                text = contact.name
                textSize = 15f
                setTextColor(Color.parseColor("#1D1D1F"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }

            val tagBg = GradientDrawable().apply {
                setColor(Color.parseColor("#FFF4E0"))
                cornerRadius = dp(8).toFloat()
            }
            val tagTxt = TextView(this).apply {
                text = contact.socialTag
                textSize = 11f
                setTextColor(Color.parseColor("#D97706"))
                background = tagBg
                setPadding(dp(8), dp(3), dp(8), dp(3))
            }
            topRow.addView(nameTxt)
            topRow.addView(tagTxt)

            val metaParts = listOfNotNull(
                contact.phone.ifBlank { null },
                contact.socialDetail.ifBlank { null },
                contact.approxDealPrice.ifBlank { null }?.let { "₹$it" }
            )
            val metaTxt = TextView(this).apply {
                text = metaParts.joinToString(" · ")
                textSize = 12f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(0, dp(4), 0, dp(4))
            }

            card.addView(topRow)
            if (metaParts.isNotEmpty()) card.addView(metaTxt)

            if (contact.about.isNotBlank()) {
                val aboutTxt = TextView(this).apply {
                    text = contact.about
                    textSize = 12f
                    setTextColor(Color.parseColor("#1D1D1F"))
                    setPadding(0, dp(2), 0, dp(10))
                }
                card.addView(aboutTxt)
            }

            val btnRow = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                setPadding(0, dp(6), 0, 0)
            }

            val waBtn = Button(this).apply {
                text = "WhatsApp"
                setBackgroundColor(Color.parseColor("#25D366"))
                setTextColor(Color.WHITE)
                textSize = 12f
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginEnd = dp(8)
                }
                setOnClickListener { openWhatsAppDirect(contact.phone) }
            }

            val igBtn = Button(this).apply {
                text = "Instagram"
                setBackgroundColor(Color.parseColor("#E1306C"))
                setTextColor(Color.WHITE)
                textSize = 12f
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
                setOnClickListener { openInstagramDirect(contact.socialDetail) }
            }

            btnRow.addView(waBtn)
            btnRow.addView(igBtn)
            card.addView(btnRow)
            contactsListLayout.addView(card, cardLp)
        }
    }

    private fun openWhatsAppDirect(rawPhone: String) {
        val digits = rawPhone.replace(Regex("[^\\d]"), "")
        if (digits.isBlank()) {
            Toast.makeText(this, "No phone number saved for this contact", Toast.LENGTH_SHORT).show()
            return
        }
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$digits"))
        runCatching { startActivity(intent) }.onFailure {
            Toast.makeText(this, "Could not open WhatsApp", Toast.LENGTH_SHORT).show()
        }
    }

    private fun openInstagramDirect(rawHandle: String) {
        val handle = rawHandle.trim().trimStart('@')
        if (handle.isBlank()) {
            Toast.makeText(this, "No Instagram handle saved for this contact", Toast.LENGTH_SHORT).show()
            return
        }
        val url = if (handle.startsWith("http")) handle else "https://instagram.com/$handle"
        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }.onFailure {
            Toast.makeText(this, "Could not open Instagram", Toast.LENGTH_SHORT).show()
        }
    }

    private fun showAddContactDialog() {
        val form = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(14), dp(20), dp(8))
        }

        val nameInput = EditText(this).apply { hint = "Name *" }
        val phoneInput = EditText(this).apply {
            hint = "Phone Number (e.g. +9198...)"
            inputType = InputType.TYPE_CLASS_PHONE
        }
        val socialInput = EditText(this).apply { hint = "Social Media Detail (@instagram / URL)" }
        val aboutInput = EditText(this).apply { hint = "About / Requirement" }
        val priceInput = EditText(this).apply {
            hint = "Approx Deal Price (₹)"
            inputType = InputType.TYPE_CLASS_NUMBER
        }
        val tags = arrayOf("Instagram DM", "WhatsApp", "Meta Ad", "Google Ad", "Website", "Other")
        val tagSpinner = Spinner(this).apply {
            adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, tags)
        }

        form.addView(nameInput)
        form.addView(phoneInput)
        form.addView(socialInput)
        form.addView(aboutInput)
        form.addView(priceInput)
        form.addView(tagSpinner)

        AlertDialog.Builder(this)
            .setTitle("Add Contact")
            .setView(form)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val name = nameInput.text.toString().trim()
                if (name.isEmpty()) {
                    Toast.makeText(this, "Name is required", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val newContact = MobileContact(
                    id = "c_${System.currentTimeMillis()}",
                    name = name,
                    phone = phoneInput.text.toString().trim(),
                    socialDetail = socialInput.text.toString().trim(),
                    about = aboutInput.text.toString().trim(),
                    approxDealPrice = priceInput.text.toString().trim(),
                    socialTag = tagSpinner.selectedItem?.toString() ?: "WhatsApp"
                )
                MangoBotState.upsertContact(this, newContact)
                MangoApiClient.syncManualContactToCloud(this, newContact)
                Toast.makeText(this, "Saved $name", Toast.LENGTH_SHORT).show()
            }
            .show()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun buildWebViewTab(): WebView = WebView(this).apply {
        isFocusable = true
        isFocusableInTouchMode = true
        setInitialScale(0)
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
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
                        urlStr.contains("/auth/v1/authorize")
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

    private fun buildNotesTab(): FrameLayout {
        val frame = FrameLayout(this)
        val outerCol = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(16), dp(14), dp(16), dp(14))
        }
        val titleTxt = TextView(this).apply {
            text = "Notes"
            textSize = 20f
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        topBar.addView(titleTxt)

        val scroll = ScrollView(this)
        notesListLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(84))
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
            setOnClickListener { showNoteDialog(null) }
        }
        val fabLp = FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.END
        ).apply {
            marginEnd = dp(18)
            bottomMargin = dp(18)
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

    private fun renderNotesList(notes: List<MobileNote>) {
        notesListLayout.removeAllViews()
        if (notes.isEmpty()) {
            val emptyTxt = TextView(this).apply {
                text = "No notes yet. Tap + to create a quick note."
                textSize = 13f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(dp(12), dp(32), dp(12), dp(12))
            }
            notesListLayout.addView(emptyTxt)
            return
        }

        notes.forEach { note ->
            val card = LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                background = roundedCard()
                setPadding(dp(14), dp(14), dp(14), dp(14))
                setOnClickListener { showNoteDialog(note) }
            }
            val cardLp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(10) }

            val titleTxt = TextView(this).apply {
                text = note.title
                textSize = 15f
                setTextColor(Color.parseColor("#1D1D1F"))
            }
            val bodyTxt = TextView(this).apply {
                text = note.body
                textSize = 13f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(0, dp(4), 0, dp(8))
            }
            val footer = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val dateTxt = TextView(this).apply {
                text = note.updatedAt
                textSize = 11f
                setTextColor(Color.parseColor("#86868B"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val delBtn = Button(this).apply {
                text = "Delete"
                textSize = 11f
                setOnClickListener { MangoBotState.deleteNote(this@MainActivity, note.id) }
            }

            footer.addView(dateTxt)
            footer.addView(delBtn)
            card.addView(titleTxt)
            card.addView(bodyTxt)
            card.addView(footer)
            notesListLayout.addView(card, cardLp)
        }
    }

    private fun showNoteDialog(existing: MobileNote?) {
        val form = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(14), dp(20), dp(8))
        }
        val titleInput = EditText(this).apply {
            hint = "Note Title *"
            setText(existing?.title ?: "")
        }
        val bodyInput = EditText(this).apply {
            hint = "Write note, pitch, or reminder..."
            minLines = 3
            setText(existing?.body ?: "")
        }
        form.addView(titleInput)
        form.addView(bodyInput)

        AlertDialog.Builder(this)
            .setTitle(if (existing == null) "Add Note" else "Edit Note")
            .setView(form)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val title = titleInput.text.toString().trim()
                if (title.isEmpty()) {
                    Toast.makeText(this, "Title is required", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                MangoBotState.upsertNote(
                    this,
                    MobileNote(
                        id = existing?.id ?: "n_${System.currentTimeMillis()}",
                        title = title,
                        body = bodyInput.text.toString().trim(),
                        updatedAt = "Updated now"
                    )
                )
            }
            .show()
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
            text = "Reads WhatsApp/Instagram chat, syncs to Contacts & Website, and writes drafted reply directly into the app."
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

        overlayStatusText = TextView(this).apply { textSize = 13f; setTextColor(Color.parseColor("#1D1D1F")) }
        val overlayBtn = Button(this).apply {
            text = "1. Grant Floating Bubble"
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
            }
        }

        notifStatusText = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(12), 0, 0)
        }
        val notifBtn = Button(this).apply {
            text = "2. Enable Unread Listener"
            setOnClickListener { startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)) }
        }

        accessStatusText = TextView(this).apply {
            textSize = 13f
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(12), 0, 0)
        }
        val accessBtn = Button(this).apply {
            text = "3. Enable Chat Copilot"
            setOnClickListener { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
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
            hint = "Gemini API Key (AIza... for live human replies)"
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

        card.addView(title)
        card.addView(urlInput)
        card.addView(tokenInput)
        card.addView(geminiInput)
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
