package app.mangoleads.bot

import android.app.AlertDialog
import android.content.Context
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Spannable
import android.text.SpannableStringBuilder
import android.text.style.BackgroundColorSpan
import android.text.style.RelativeSizeSpan
import android.text.style.StyleSpan
import android.view.Gravity
import android.widget.CheckBox
import android.widget.EditText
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

    fun showRichNoteDialog(
        ctx: Context,
        existing: MobileNote?,
        onSave: (MobileNote) -> Unit
    ) {
        var chosenFont = existing?.fontFamily ?: "sans"
        val scroll = ScrollView(ctx)
        val root = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(ctx, 16), dp(ctx, 12), dp(ctx, 16), dp(ctx, 8))
        }

        val titleInput = EditText(ctx).apply {
            hint = "Note Title *"
            setText(existing?.title ?: "")
        }

        val bodyInput = EditText(ctx).apply {
            hint = "Write note... Use toolbar below for Headings, Subheadings, Highlight marks & Checkboxes"
            minLines = 6
            gravity = Gravity.TOP or Gravity.START
            typeface = typefaceFor(chosenFont)
            setText(existing?.body ?: "")
        }

        fun toolbarPill(label: String, bgHex: String = "#F5F5F7", onClick: () -> Unit): TextView {
            return TextView(ctx).apply {
                text = label
                textSize = 11f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#1D1D1F"))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor(bgHex))
                    cornerRadius = dp(ctx, 8).toFloat()
                    setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
                }
                setPadding(dp(ctx, 8), dp(ctx, 5), dp(ctx, 8), dp(ctx, 5))
                setOnClickListener { onClick() }
            }
        }

        fun insertToken(prefix: String, suffix: String = "") {
            val pos = bodyInput.selectionStart.coerceAtLeast(0)
            val txt = bodyInput.text
            val needNewline = pos > 0 && txt.getOrNull(pos - 1) != '\n'
            val insertion = (if (needNewline) "\n" else "") + prefix + suffix
            txt.insert(pos, insertion)
            bodyInput.setSelection((pos + insertion.length - suffix.length).coerceAtMost(txt.length))
        }

        // Formatting Bar 1: H1, H2, Mark Highlight, Checkbox, Bullet
        val formatBar = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(ctx, 6), 0, dp(ctx, 6))
        }
        val pLp = LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.WRAP_CONTENT,
            LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { marginEnd = dp(ctx, 6) }

        formatBar.addView(toolbarPill("H1") { insertToken("# ") }, pLp)
        formatBar.addView(toolbarPill("H2") { insertToken("## ") }, pLp)
        formatBar.addView(toolbarPill("Mark", "#FFF0C2") { insertToken("==", "==") }, pLp)
        formatBar.addView(toolbarPill("☑ Check") { insertToken("[ ] ") }, pLp)
        formatBar.addView(toolbarPill("• List") { insertToken("- ") }, pLp)

        // Formatting Bar 2: Font selector (Sans / Serif / Mono)
        val fontBar = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, 0, 0, dp(ctx, 8))
        }
        val sansBtn = toolbarPill("Font: Sans") {
            chosenFont = "sans"
            bodyInput.typeface = typefaceFor("sans")
            titleInput.typeface = typefaceFor("sans")
        }
        val serifBtn = toolbarPill("Serif") {
            chosenFont = "serif"
            bodyInput.typeface = typefaceFor("serif")
            titleInput.typeface = typefaceFor("serif")
        }
        val monoBtn = toolbarPill("Mono") {
            chosenFont = "mono"
            bodyInput.typeface = typefaceFor("mono")
            titleInput.typeface = typefaceFor("mono")
        }
        fontBar.addView(sansBtn, pLp)
        fontBar.addView(serifBtn, pLp)
        fontBar.addView(monoBtn, pLp)

        root.addView(titleInput)
        root.addView(formatBar)
        root.addView(fontBar)
        root.addView(bodyInput)
        scroll.addView(root)

        AlertDialog.Builder(ctx)
            .setTitle(if (existing == null) "New Note" else "Edit Note")
            .setView(scroll)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val title = titleInput.text.toString().trim()
                if (title.isEmpty()) {
                    Toast.makeText(ctx, "Title is required", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                onSave(
                    MobileNote(
                        id = existing?.id ?: "n_${System.currentTimeMillis()}",
                        title = title,
                        body = bodyInput.text.toString(),
                        fontFamily = chosenFont,
                        updatedAt = "Updated now"
                    )
                )
            }
            .show()
    }
}
