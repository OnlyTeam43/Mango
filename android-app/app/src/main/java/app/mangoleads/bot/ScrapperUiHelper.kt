package app.mangoleads.bot

import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

object ScrapperUiHelper {

    private fun dp(ctx: Context, v: Int): Int =
        (v * ctx.resources.displayMetrics.density).toInt()

    private fun rectBtn(
        ctx: Context,
        label: String,
        bgHex: String,
        textHex: String = "#FFFFFF",
        onClick: () -> Unit
    ): TextView = TextView(ctx).apply {
        text = label
        textSize = 10f
        setTypeface(Typeface.DEFAULT_BOLD)
        setTextColor(Color.parseColor(textHex))
        background = GradientDrawable().apply {
            setColor(Color.parseColor(bgHex))
            cornerRadius = dp(ctx, 4).toFloat()
        }
        gravity = Gravity.CENTER
        setPadding(dp(ctx, 8), dp(ctx, 4), dp(ctx, 8), dp(ctx, 4))
        setOnClickListener { onClick() }
    }

    fun renderGroups(
        ctx: Context,
        container: LinearLayout,
        groups: List<ScrapedGroup>,
        onAddMembersToContacts: (ScrapedGroup) -> Unit,
        onSyncGroup: (ScrapedGroup) -> Unit,
        onDeleteGroup: (String) -> Unit
    ) {
        container.removeAllViews()
        if (groups.isEmpty()) {
            val emptyCard = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                background = GradientDrawable().apply {
                    setColor(Color.WHITE)
                    cornerRadius = dp(ctx, 14).toFloat()
                    setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
                }
                setPadding(dp(ctx, 14), dp(ctx, 16), dp(ctx, 14), dp(ctx, 16))
            }
            val h = TextView(ctx).apply {
                text = "No WhatsApp groups scraped yet"
                textSize = 14f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#1D1D1F"))
            }
            val sub = TextView(ctx).apply {
                text = "1. Turn on Auto Scrape above (or launch Bot Bubble).\n2. Open any WhatsApp Group -> Group Info & scroll members.\n3. Or tap + Extract to paste text and extract phone numbers."
                textSize = 12f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(0, dp(ctx, 6), 0, 0)
            }
            emptyCard.addView(h)
            emptyCard.addView(sub)
            container.addView(emptyCard)
            return
        }

        groups.forEach { group ->
            val card = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = GradientDrawable().apply {
                    setColor(Color.WHITE)
                    cornerRadius = dp(ctx, 14).toFloat()
                    setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
                }
                setPadding(dp(ctx, 12), dp(ctx, 12), dp(ctx, 12), dp(ctx, 12))
                setOnClickListener {
                    showGroupDetailsDialog(
                        ctx = ctx,
                        group = group,
                        onAddMembersToContacts = { onAddMembersToContacts(group) },
                        onSyncGroup = { onSyncGroup(group) },
                        onDeleteGroup = { onDeleteGroup(group.id) }
                    )
                }
            }
            val cardLp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(ctx, 10) }

            val leftCol = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
                    marginEnd = dp(ctx, 10)
                }
            }

            val titleRow = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val nameTxt = TextView(ctx).apply {
                text = group.groupName
                textSize = 15f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#1D1D1F"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val countBadge = TextView(ctx).apply {
                text = "${group.members.size}"
                textSize = 11f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#D97706"))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#FFF4E0"))
                    cornerRadius = dp(ctx, 6).toFloat()
                }
                setPadding(dp(ctx, 7), dp(ctx, 2), dp(ctx, 7), dp(ctx, 2))
            }
            titleRow.addView(nameTxt)
            titleRow.addView(countBadge)

            val previewNums = group.members.take(3).joinToString(" · ") {
                if (it.displayName.isNotBlank()) "${it.displayName} (${it.phone})" else it.phone
            }
            val previewTxt = TextView(ctx).apply {
                text = if (previewNums.isNotBlank()) previewNums else "Tap to view numbers"
                textSize = 11f
                maxLines = 2
                setTextColor(Color.parseColor("#3A3A3C"))
                setPadding(0, dp(ctx, 4), 0, 0)
            }
            val metaTxt = TextView(ctx).apply {
                text = "Updated ${group.updatedAt}"
                textSize = 10f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(0, dp(ctx, 3), 0, 0)
            }

            leftCol.addView(titleRow)
            leftCol.addView(previewTxt)
            leftCol.addView(metaTxt)
            card.addView(leftCol)

            // Right-side rectangular action buttons
            val rightCol = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.END
            }
            val btnLp = LinearLayout.LayoutParams(dp(ctx, 72), LinearLayout.LayoutParams.WRAP_CONTENT).apply {
                bottomMargin = dp(ctx, 4)
            }

            val copyBtn = rectBtn(ctx, "Copy All", "#1D1D1F") {
                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                val text = group.members.joinToString("\n") { it.phone }
                cm.setPrimaryClip(ClipData.newPlainText(group.groupName, text))
                Toast.makeText(ctx, "Copied ${group.members.size} numbers!", Toast.LENGTH_SHORT).show()
            }
            val saveContactsBtn = rectBtn(ctx, "+Contacts", "#FF9F0A") {
                onAddMembersToContacts(group)
            }
            val shareCsvBtn = rectBtn(ctx, "Share CSV", "#25D366") {
                shareGroupCsv(ctx, group)
            }

            rightCol.addView(copyBtn, btnLp)
            rightCol.addView(saveContactsBtn, btnLp)
            rightCol.addView(shareCsvBtn, LinearLayout.LayoutParams(dp(ctx, 72), LinearLayout.LayoutParams.WRAP_CONTENT))
            card.addView(rightCol)

            container.addView(card, cardLp)
        }
    }

    private fun shareGroupCsv(ctx: Context, group: ScrapedGroup) {
        val sb = StringBuilder("Group Name,Phone Number,Name\n")
        group.members.forEach { m ->
            sb.append("\"${group.groupName.replace("\"", "\"\"")}\",")
                .append("\"${m.phone}\",")
                .append("\"${m.displayName.replace("\"", "\"\"")}\"\n")
        }
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/csv"
            putExtra(Intent.EXTRA_SUBJECT, "${group.groupName} Contacts")
            putExtra(Intent.EXTRA_TEXT, sb.toString())
        }
        runCatching {
            ctx.startActivity(Intent.createChooser(intent, "Share ${group.groupName} CSV"))
        }
    }

    fun showGroupDetailsDialog(
        ctx: Context,
        group: ScrapedGroup,
        onAddMembersToContacts: () -> Unit,
        onSyncGroup: () -> Unit,
        onDeleteGroup: () -> Unit
    ) {
        val scroll = ScrollView(ctx)
        val col = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(ctx, 18), dp(ctx, 12), dp(ctx, 18), dp(ctx, 8))
        }
        group.members.forEachIndexed { idx, m ->
            val line = TextView(ctx).apply {
                text = if (m.displayName.isNotBlank()) {
                    "${idx + 1}. ${m.phone}  ·  ${m.displayName}"
                } else {
                    "${idx + 1}. ${m.phone}"
                }
                textSize = 13f
                setTextColor(Color.parseColor("#1D1D1F"))
                setPadding(0, dp(ctx, 5), 0, dp(ctx, 5))
                setOnClickListener {
                    val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("Phone", m.phone))
                    Toast.makeText(ctx, "Copied ${m.phone}", Toast.LENGTH_SHORT).show()
                }
            }
            col.addView(line)
        }
        scroll.addView(col)

        AlertDialog.Builder(ctx)
            .setTitle("${group.groupName} (${group.members.size})")
            .setView(scroll)
            .setPositiveButton("+ Add to Contacts") { _, _ -> onAddMembersToContacts() }
            .setNeutralButton("Sync Web") { _, _ -> onSyncGroup() }
            .setNegativeButton("Delete") { _, _ -> onDeleteGroup() }
            .show()
    }

    fun showManualTextExtractDialog(
        ctx: Context,
        onSave: (String, List<ScrapedMember>) -> Unit
    ) {
        val col = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(ctx, 18), dp(ctx, 12), dp(ctx, 18), dp(ctx, 8))
        }
        val groupInput = EditText(ctx).apply {
            hint = "WhatsApp Group Name *"
        }
        val textInput = EditText(ctx).apply {
            hint = "Paste copied WhatsApp group text, phone numbers, or CSV lines..."
            minLines = 6
            gravity = Gravity.TOP or Gravity.START
        }
        col.addView(groupInput)
        col.addView(textInput)

        AlertDialog.Builder(ctx)
            .setTitle("Extract Group Numbers")
            .setView(col)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Extract & Save") { _, _ ->
                val gName = groupInput.text.toString().trim()
                val raw = textInput.text.toString()
                if (gName.isEmpty()) {
                    Toast.makeText(ctx, "Enter group name", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                val parsed = MangoBotState.extractPhonesFromText(raw)
                if (parsed.isEmpty()) {
                    Toast.makeText(ctx, "No valid phone numbers found", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                onSave(gName, parsed)
            }
            .show()
    }
}
