package app.mangoleads.bot

import android.content.Context
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.TextWatcher
import android.text.style.BackgroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import android.view.Gravity
import android.view.View
import android.widget.CheckBox
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

object NotesUiHelper {

    private fun dp(ctx: Context, v: Int): Int =
        (v * ctx.resources.displayMetrics.density).toInt()

    private fun typefaceFor(fontFamily: String): Typeface = when (fontFamily) {
        "serif" -> Typeface.SERIF
        "mono" -> Typeface.MONOSPACE
        else -> Typeface.SANS_SERIF
    }

    private fun formatNoteBody(body: String): SpannableStringBuilder {
        val sb = SpannableStringBuilder()
        val lines = body.split("\n")
        lines.forEachIndexed { idx, raw ->
            val trimmed = raw.trimStart()
            // Checkbox lines are rendered interactively below card; show non-checkbox blocks cleanly
            if (trimmed.startsWith("[ ] ") || trimmed.startsWith("[x] ") || trimmed.startsWith("[X] ")) {
                return@forEachIndexed
            }
            val start = sb.length
            when {
                trimmed.startsWith("# ") -> {
                    val content = trimmed.removePrefix("# ")
                    sb.append(content)
                    sb.setSpan(StyleSpan(Typeface.BOLD), start, sb.length, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                    sb.setSpan(RelativeSizeSpan(1.25f), start, sb.length, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
                trimmed.startsWith("## ") -> {
                    val content = trimmed.removePrefix("## ")
                    sb.append(content)
                    sb.setSpan(StyleSpan(Typeface.BOLD), start, sb.length, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                    sb.setSpan(RelativeSizeSpan(1.08f), start, sb.length, Spannable.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
                trimmed.startsWith("==") && trimmed.endsWith("==") && trimmed.length > 4 -> {
                    val content = trimmed.removeSurrounding("==")
                    sb.append(content)
                    sb.setSpan(
                        BackgroundColorSpan(Color.parseColor("#FFF0C2")),
                        start,
                        sb.length,
                        Spannable.SPAN_EXCLUSIVE_EXCLUSIVE
                    )
                }
                else -> sb.append(raw)
            }
            if (idx < lines.lastIndex) sb.append("\n")
        }
        return sb
    }

    fun renderNotes(
        ctx: Context,
        container: LinearLayout,
        notes: List<MobileNote>,
        onToggleCheckbox: (MobileNote, Int, Boolean) -> Unit,
        onEditNote: (MobileNote) -> Unit,
        onDeleteNote: (String) -> Unit
    ) {
        container.removeAllViews()
        if (notes.isEmpty()) {
            val empty = TextView(ctx).apply {
                text = "No notes yet. Tap + to write a formatted note or checklist."
                textSize = 13f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(dp(ctx, 12), dp(ctx, 32), dp(ctx, 12), dp(ctx, 12))
            }
            container.addView(empty)
            return
        }

        notes.forEach { note ->
            val tf = typefaceFor(note.fontFamily)
            val card = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                background = GradientDrawable().apply {
                    setColor(Color.WHITE)
                    cornerRadius = dp(ctx, 14).toFloat()
                    setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
                }
                setPadding(dp(ctx, 14), dp(ctx, 12), dp(ctx, 14), dp(ctx, 12))
                setOnClickListener { onEditNote(note) }
            }
            val cardLp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(ctx, 10) }

            val titleRow = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val titleTxt = TextView(ctx).apply {
                text = note.title
                textSize = 15f
                typeface = tf
                setTypeface(tf, Typeface.BOLD)
                setTextColor(Color.parseColor("#1D1D1F"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val fontPill = TextView(ctx).apply {
                text = note.fontFamily.uppercase()
                textSize = 10f
                setTextColor(Color.parseColor("#86868B"))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#F5F5F7"))
                    cornerRadius = dp(ctx, 6).toFloat()
                }
                setPadding(dp(ctx, 6), dp(ctx, 2), dp(ctx, 6), dp(ctx, 2))
            }
            titleRow.addView(titleTxt)
            titleRow.addView(fontPill)
            card.addView(titleRow)

            val formattedBody = formatNoteBody(note.body).toString().trim()
            if (formattedBody.isNotEmpty()) {
                val bodyTxt = TextView(ctx).apply {
                    text = formatNoteBody(note.body)
                    textSize = 13f
                    typeface = tf
                    setTextColor(Color.parseColor("#3A3A3C"))
                    setPadding(0, dp(ctx, 6), 0, dp(ctx, 4))
                }
                card.addView(bodyTxt)
            }

            // Interactive Checkboxes inside the note card
            val lines = note.body.split("\n")
            var totalTasks = 0
            var completedTasks = 0

            lines.forEachIndexed { lineIdx, raw ->
                val t = raw.trimStart()
                val isUnchecked = t.startsWith("[ ] ")
                val taskDone = t.startsWith("[x] ") || t.startsWith("[X] ")
                if (isUnchecked || taskDone) {
                    totalTasks += 1
                    if (taskDone) completedTasks += 1
                    val taskLabel = t.substring(4)
                    val cb = CheckBox(ctx).apply {
                        text = taskLabel
                        isChecked = taskDone
                        textSize = 13f
                        typeface = tf
                        setTextColor(
                            Color.parseColor(if (taskDone) "#86868B" else "#1D1D1F")
                        )
                        if (taskDone) {
                            paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
                        }
                        setOnCheckedChangeListener { _, checked ->
                            onToggleCheckbox(note, lineIdx, checked)
                        }
                    }
                    card.addView(cb)
                }
            }

            val footer = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(ctx, 6), 0, 0)
            }
            val remaining = totalTasks - completedTasks
            val metaTxt = TextView(ctx).apply {
                text = if (totalTasks > 0) {
                    "$completedTasks completed · $remaining remaining"
                } else {
                    note.updatedAt
                }
                textSize = 11f
                setTextColor(Color.parseColor(if (totalTasks > 0 && remaining == 0) "#248A3D" else "#86868B"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val delBtn = TextView(ctx).apply {
                text = "Delete"
                textSize = 11f
                setTextColor(Color.parseColor("#FF375F"))
                setPadding(dp(ctx, 8), dp(ctx, 4), dp(ctx, 4), dp(ctx, 4))
                setOnClickListener { onDeleteNote(note.id) }
            }

            footer.addView(metaTxt)
            footer.addView(delBtn)
            card.addView(footer)
            container.addView(card, cardLp)
        }
    }

    fun buildFullPageNoteEditor(
        ctx: Context,
        host: LinearLayout,
        existing: MobileNote?,
        onSave: (MobileNote) -> Unit,
        onDelete: ((String) -> Unit)? = null,
        onClose: () -> Unit
    ) {
        host.removeAllViews()
        var chosenFont = existing?.fontFamily ?: "sans"
        var deleted = false

        val root = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.MATCH_PARENT
            )
        }

        // Top Bar (Samsung Notes style: Back auto-save, checklist counter, Delete, Save)
        val topBar = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor("#FFFFFF"))
            setPadding(dp(ctx, 12), dp(ctx, 10), dp(ctx, 12), dp(ctx, 10))
        }
        val backBtn = TextView(ctx).apply {
            text = "← Back"
            textSize = 14f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(dp(ctx, 6), dp(ctx, 6), dp(ctx, 10), dp(ctx, 6))
        }
        val counterBadge = TextView(ctx).apply {
            text = ""
            textSize = 11f
            setTextColor(Color.parseColor("#86868B"))
            gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val saveBtn = TextView(ctx).apply {
            text = "Done"
            textSize = 13f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#FF9F0A"))
            setPadding(dp(ctx, 10), dp(ctx, 6), dp(ctx, 6), dp(ctx, 6))
        }
        topBar.addView(backBtn)
        topBar.addView(counterBadge)
        if (existing != null && onDelete != null) {
            val delTxt = TextView(ctx).apply {
                text = "Delete"
                textSize = 12f
                setTextColor(Color.parseColor("#FF375F"))
                setPadding(dp(ctx, 8), dp(ctx, 6), dp(ctx, 8), dp(ctx, 6))
                setOnClickListener {
                    deleted = true
                    onDelete(existing.id)
                    onClose()
                }
            }
            topBar.addView(delTxt)
        }
        topBar.addView(saveBtn)
        root.addView(topBar)

        val divider = View(ctx).apply {
            setBackgroundColor(Color.parseColor("#EFEFF4"))
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(ctx, 1))
        }
        root.addView(divider)

        // Full-page Scrollable Paper Canvas
        val scroll = ScrollView(ctx).apply {
            isFillViewport = true
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
        }
        val paper = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(ctx, 18), dp(ctx, 14), dp(ctx, 18), dp(ctx, 20))
        }

        val titleInput = EditText(ctx).apply {
            hint = "Title"
            textSize = 22f
            setTypeface(typefaceFor(chosenFont), Typeface.BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
            setHintTextColor(Color.parseColor("#AEAEB2"))
            background = null
            setPadding(0, 0, 0, dp(ctx, 10))
            setText(existing?.title ?: "")
        }

        val checklistContainer = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, 0, 0, dp(ctx, 8))
        }

        val bodyInput = EditText(ctx).apply {
            hint = "Start writing...\nUse toolbar below for Headings, Subheadings, Marks, Fonts & Checkboxes."
            textSize = 15f
            typeface = typefaceFor(chosenFont)
            setTextColor(Color.parseColor("#1D1D1F"))
            setHintTextColor(Color.parseColor("#AEAEB2"))
            setLineSpacing(dp(ctx, 4).toFloat(), 1.15f)
            gravity = Gravity.TOP or Gravity.START
            background = null
            minLines = 14
            setText(existing?.body ?: "")
        }

        var syncingCheckboxes = false
        fun refreshChecklistFromBody() {
            checklistContainer.removeAllViews()
            val lines = bodyInput.text.toString().split("\n")
            var total = 0
            var doneCount = 0
            lines.forEachIndexed { idx, raw ->
                val t = raw.trimStart()
                val isUnchecked = t.startsWith("[ ] ")
                val isDone = t.startsWith("[x] ") || t.startsWith("[X] ")
                if (isUnchecked || isDone) {
                    total += 1
                    if (isDone) doneCount += 1
                    val label = t.substring(4)
                    val cb = CheckBox(ctx).apply {
                        text = label.ifBlank { "(Task)" }
                        isChecked = isDone
                        textSize = 14f
                        typeface = typefaceFor(chosenFont)
                        setTextColor(Color.parseColor(if (isDone) "#86868B" else "#1D1D1F"))
                        if (isDone) paintFlags = paintFlags or Paint.STRIKE_THRU_TEXT_FLAG
                        setOnCheckedChangeListener { _, checked ->
                            if (syncingCheckboxes) return@setOnCheckedChangeListener
                            syncingCheckboxes = true
                            val updatedLines = bodyInput.text.toString().split("\n").toMutableList()
                            if (idx in updatedLines.indices) {
                                val oldLine = updatedLines[idx].trimStart()
                                val content = if (oldLine.length >= 4) oldLine.substring(4) else ""
                                updatedLines[idx] = (if (checked) "[x] " else "[ ] ") + content
                                bodyInput.setText(updatedLines.joinToString("\n"))
                                bodyInput.setSelection(bodyInput.text.length)
                            }
                            syncingCheckboxes = false
                            refreshChecklistFromBody()
                        }
                    }
                    checklistContainer.addView(cb)
                }
            }
            val rem = total - doneCount
            counterBadge.text = if (total > 0) "$doneCount completed · $rem remaining" else "Samsung Notes Mode"
            checklistContainer.visibility = if (total > 0) View.VISIBLE else View.GONE
        }

        bodyInput.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) {
                if (!syncingCheckboxes) refreshChecklistFromBody()
            }
        })

        paper.addView(titleInput)
        paper.addView(checklistContainer)
        paper.addView(bodyInput, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
        scroll.addView(paper)
        root.addView(scroll)

        fun commitAndClose(requireNonEmptyToast: Boolean) {
            if (deleted) {
                onClose()
                return
            }
            val rawTitle = titleInput.text.toString().trim()
            val rawBody = bodyInput.text.toString()
            if (rawTitle.isEmpty() && rawBody.trim().isEmpty()) {
                if (requireNonEmptyToast) {
                    Toast.makeText(ctx, "Empty note discarded", Toast.LENGTH_SHORT).show()
                }
                onClose()
                return
            }
            val finalTitle = rawTitle.ifEmpty {
                rawBody.lineSequence().firstOrNull { it.isNotBlank() }?.trim()?.take(36) ?: "Untitled Note"
            }
            onSave(
                MobileNote(
                    id = existing?.id ?: "n_${System.currentTimeMillis()}",
                    title = finalTitle,
                    body = rawBody,
                    fontFamily = chosenFont,
                    updatedAt = "Updated now"
                )
            )
            onClose()
        }

        backBtn.setOnClickListener { commitAndClose(false) }
        saveBtn.setOnClickListener { commitAndClose(true) }

        // Samsung Notes Bottom Formatting Toolbar
        val toolbarBg = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#F5F5F7"))
            setPadding(dp(ctx, 10), dp(ctx, 8), dp(ctx, 10), dp(ctx, 8))
        }
        val toolbarScroll = HorizontalScrollView(ctx).apply {
            isHorizontalScrollBarEnabled = false
        }
        val toolRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        fun toolbarChip(label: String, bgHex: String = "#FFFFFF", onClick: () -> Unit): TextView {
            return TextView(ctx).apply {
                text = label
                textSize = 11f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#1D1D1F"))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor(bgHex))
                    cornerRadius = dp(ctx, 6).toFloat()
                    setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
                }
                setPadding(dp(ctx, 10), dp(ctx, 6), dp(ctx, 10), dp(ctx, 6))
                setOnClickListener { onClick() }
            }
        }

        fun insertToken(prefix: String, suffix: String = "") {
            bodyInput.requestFocus()
            val pos = bodyInput.selectionStart.coerceAtLeast(0)
            val txt = bodyInput.text
            val needNewline = pos > 0 && txt.getOrNull(pos - 1) != '\n'
            val insertion = (if (needNewline) "\n" else "") + prefix + suffix
            txt.insert(pos, insertion)
            bodyInput.setSelection((pos + insertion.length - suffix.length).coerceAtMost(txt.length))
        }

        val chipLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = dp(ctx, 6) }

        fun applyFont(font: String) {
            chosenFont = font
            bodyInput.typeface = typefaceFor(font)
            titleInput.setTypeface(typefaceFor(font), Typeface.BOLD)
            refreshChecklistFromBody()
            Toast.makeText(ctx, "Font: ${font.uppercase()}", Toast.LENGTH_SHORT).show()
        }

        toolRow.addView(toolbarChip("☑ Task") { insertToken("[ ] ") }, chipLp)
        toolRow.addView(toolbarChip("H1") { insertToken("# ") }, chipLp)
        toolRow.addView(toolbarChip("H2") { insertToken("## ") }, chipLp)
        toolRow.addView(toolbarChip("Mark", "#FFF0C2") { insertToken("==", "==") }, chipLp)
        toolRow.addView(toolbarChip("• Bullet") { insertToken("- ") }, chipLp)
        toolRow.addView(toolbarChip("Sans") { applyFont("sans") }, chipLp)
        toolRow.addView(toolbarChip("Serif") { applyFont("serif") }, chipLp)
        toolRow.addView(toolbarChip("Mono") { applyFont("mono") })

        toolbarScroll.addView(toolRow)
        toolbarBg.addView(toolbarScroll)
        root.addView(toolbarBg)

        refreshChecklistFromBody()
        host.addView(root)
    }
}
