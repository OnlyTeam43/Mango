package app.mangoleads.bot

import android.app.AlertDialog
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.text.InputType
import android.view.Gravity
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import java.io.File

object ContactsUiHelper {

    private fun dp(ctx: Context, v: Int): Int =
        (v * ctx.resources.displayMetrics.density).toInt()

    private fun smallRectButton(
        ctx: Context,
        label: String,
        bgHex: String,
        textHex: String = "#FFFFFF",
        onClick: () -> Unit
    ): TextView {
        val bg = GradientDrawable().apply {
            setColor(Color.parseColor(bgHex))
            cornerRadius = dp(ctx, 4).toFloat()
        }
        return TextView(ctx).apply {
            text = label
            textSize = 10f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor(textHex))
            background = bg
            gravity = Gravity.CENTER
            setPadding(dp(ctx, 8), dp(ctx, 4), dp(ctx, 8), dp(ctx, 4))
            setOnClickListener { onClick() }
        }
    }

    fun renderContacts(
        ctx: Context,
        container: LinearLayout,
        contacts: List<MobileContact>,
        onPickAvatar: (MobileContact) -> Unit,
        onSaveContact: (MobileContact) -> Unit,
        onDeleteContact: (String) -> Unit
    ) {
        container.removeAllViews()
        if (contacts.isEmpty()) {
            val emptyTxt = TextView(ctx).apply {
                text = "No contacts yet. Tap + to add your first contact."
                textSize = 13f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(dp(ctx, 12), dp(ctx, 32), dp(ctx, 12), dp(ctx, 12))
            }
            container.addView(emptyTxt)
            return
        }

        contacts.forEach { contact ->
            val cardBg = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(ctx, 14).toFloat()
                setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
            }
            val card = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                background = cardBg
                setPadding(dp(ctx, 12), dp(ctx, 11), dp(ctx, 12), dp(ctx, 11))
                setOnClickListener {
                    showContactDetailCardDialog(
                        ctx = ctx,
                        contact = contact,
                        onPickAvatar = { onPickAvatar(contact) },
                        onSave = onSaveContact,
                        onDelete = { onDeleteContact(contact.id) }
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

            val topRow = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }

            // Profile avatar (42dp circle)
            val avatarSize = dp(ctx, 42)
            val avatarView: android.view.View = if (contact.avatarPath.isNotBlank() && File(contact.avatarPath).exists()) {
                val bmp = BitmapFactory.decodeFile(contact.avatarPath)
                ImageView(ctx).apply {
                    setImageBitmap(bmp)
                    scaleType = ImageView.ScaleType.CENTER_CROP
                    clipToOutline = true
                    background = GradientDrawable().apply {
                        shape = GradientDrawable.OVAL
                        setColor(Color.parseColor("#F5F5F7"))
                    }
                }
            } else {
                TextView(ctx).apply {
                    text = contact.name.trim().take(2).uppercase()
                    textSize = 13f
                    setTypeface(Typeface.DEFAULT_BOLD)
                    setTextColor(Color.WHITE)
                    gravity = Gravity.CENTER
                    background = GradientDrawable().apply {
                        shape = GradientDrawable.OVAL
                        setColor(Color.parseColor("#FF9F0A"))
                    }
                }
            }
            val avatarLp = LinearLayout.LayoutParams(avatarSize, avatarSize).apply {
                marginEnd = dp(ctx, 10)
            }

            val infoCol = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val nameRow = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
            }
            val nameTxt = TextView(ctx).apply {
                text = contact.name
                textSize = 14f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#1D1D1F"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            }
            val tagTxt = TextView(ctx).apply {
                text = contact.socialTag
                textSize = 10f
                setTextColor(Color.parseColor("#D97706"))
                background = GradientDrawable().apply {
                    setColor(Color.parseColor("#FFF4E0"))
                    cornerRadius = dp(ctx, 6).toFloat()
                }
                setPadding(dp(ctx, 6), dp(ctx, 2), dp(ctx, 6), dp(ctx, 2))
            }
            nameRow.addView(nameTxt)
            nameRow.addView(tagTxt)

            val primaryNumber = contact.phone.ifBlank { contact.socialDetail }
            val metaParts = listOfNotNull(
                primaryNumber.ifBlank { null },
                contact.approxDealPrice.ifBlank { null }?.takeIf { it != "0" }?.let { "₹$it" }
            )
            val metaTxt = TextView(ctx).apply {
                text = metaParts.joinToString(" · ")
                textSize = 11f
                setTextColor(Color.parseColor("#86868B"))
                setPadding(0, dp(ctx, 2), 0, 0)
            }

            infoCol.addView(nameRow)
            if (metaParts.isNotEmpty()) infoCol.addView(metaTxt)

            topRow.addView(avatarView, avatarLp)
            topRow.addView(infoCol)
            leftCol.addView(topRow)
            card.addView(leftCol)

            // Right-side compact rectangular action buttons: Call, WA, IG
            val rightCol = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                gravity = Gravity.END
            }
            val rectLp = LinearLayout.LayoutParams(
                dp(ctx, 56),
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { bottomMargin = dp(ctx, 4) }

            val callBtn = smallRectButton(ctx, "Call", "#1D1D1F") {
                val digits = contact.phone.trim()
                if (digits.isBlank()) {
                    Toast.makeText(ctx, "No phone number saved", Toast.LENGTH_SHORT).show()
                } else {
                    runCatching {
                        ctx.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$digits")))
                    }
                }
            }

            val waBtn = smallRectButton(ctx, "WA", "#25D366") {
                val digits = contact.phone.replace(Regex("[^\\d]"), "")
                if (digits.isBlank()) {
                    Toast.makeText(ctx, "No phone number saved", Toast.LENGTH_SHORT).show()
                } else {
                    runCatching {
                        ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$digits")))
                    }
                }
            }

            val igBtn = smallRectButton(ctx, "IG", "#E1306C") {
                val handle = contact.socialDetail.trim().trimStart('@')
                if (handle.isBlank()) {
                    Toast.makeText(ctx, "No Instagram handle saved", Toast.LENGTH_SHORT).show()
                } else {
                    val url = if (handle.startsWith("http")) handle else "https://instagram.com/$handle"
                    runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
                }
            }

            rightCol.addView(callBtn, rectLp)
            rightCol.addView(waBtn, rectLp)
            rightCol.addView(igBtn, LinearLayout.LayoutParams(dp(ctx, 56), LinearLayout.LayoutParams.WRAP_CONTENT))
            card.addView(rightCol)
            container.addView(card, cardLp)
        }
    }

    /**
     * Renders the Mango Space–style Contact Detail Inspector Card on tap.
     */
    fun showContactDetailCardDialog(
        ctx: Context,
        contact: MobileContact,
        onPickAvatar: (() -> Unit)?,
        onSave: (MobileContact) -> Unit,
        onDelete: (() -> Unit)?
    ) {
        val scroll = ScrollView(ctx)
        val root = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(ctx, 18), dp(ctx, 16), dp(ctx, 18), dp(ctx, 16))
        }

        lateinit var dialog: AlertDialog

        // Top Eyebrow + Close/Edit Header
        val topMetaRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val eyebrow = TextView(ctx).apply {
            text = listOfNotNull(
                contact.socialTag.ifBlank { null },
                contact.socialDetail.ifBlank { null }
            ).joinToString(" · ").ifBlank { "Contact" }
            textSize = 12f
            setTextColor(Color.parseColor("#86868B"))
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val editBtn = smallRectButton(ctx, "Edit", "#F5F5F7", "#1D1D1F") {
            dialog.dismiss()
            showContactProfileDialog(ctx, contact, onPickAvatar, onSave, onDelete)
        }
        val closeBtn = TextView(ctx).apply {
            text = "✕"
            textSize = 15f
            setTextColor(Color.parseColor("#86868B"))
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F5F5F7"))
                cornerRadius = dp(ctx, 8).toFloat()
            }
            setPadding(dp(ctx, 9), dp(ctx, 4), dp(ctx, 9), dp(ctx, 4))
            setOnClickListener { dialog.dismiss() }
        }
        topMetaRow.addView(eyebrow)
        topMetaRow.addView(editBtn, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginEnd = dp(ctx, 6) })
        topMetaRow.addView(closeBtn)
        root.addView(topMetaRow)

        // Avatar + Name Header
        val profileRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(ctx, 8), 0, dp(ctx, 12))
        }
        val avatarSize = dp(ctx, 46)
        val avatarView: android.view.View = if (contact.avatarPath.isNotBlank() && File(contact.avatarPath).exists()) {
            val bmp = BitmapFactory.decodeFile(contact.avatarPath)
            ImageView(ctx).apply {
                setImageBitmap(bmp)
                scaleType = ImageView.ScaleType.CENTER_CROP
                clipToOutline = true
                background = GradientDrawable().apply { shape = GradientDrawable.OVAL }
            }
        } else {
            TextView(ctx).apply {
                text = contact.name.trim().take(2).uppercase()
                textSize = 15f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.parseColor("#FF9F0A"))
                }
            }
        }
        val nameCol = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val titleTxt = TextView(ctx).apply {
            text = contact.name
            textSize = 20f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
        }
        nameCol.addView(titleTxt)
        if (contact.socialDetail.isNotBlank()) {
            nameCol.addView(TextView(ctx).apply {
                text = contact.socialDetail
                textSize = 12f
                setTextColor(Color.parseColor("#86868B"))
            })
        }
        profileRow.addView(avatarView, LinearLayout.LayoutParams(avatarSize, avatarSize).apply { marginEnd = dp(ctx, 12) })
        profileRow.addView(nameCol)
        root.addView(profileRow)

        // Highlighted Summary Card (SOURCE & VALUE / FORECAST matching Mango Space Inspector)
        val summaryCard = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#F5F5F7"))
                cornerRadius = dp(ctx, 12).toFloat()
                setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
            }
            setPadding(dp(ctx, 12), dp(ctx, 12), dp(ctx, 12), dp(ctx, 12))
        }
        val stageCol = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        stageCol.addView(TextView(ctx).apply {
            text = "SOURCE / TAG"
            textSize = 10f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#86868B"))
        })
        stageCol.addView(TextView(ctx).apply {
            text = contact.socialTag.ifBlank { "WhatsApp" }
            textSize = 12f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#D97706"))
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(ctx, 8).toFloat()
                setStroke(dp(ctx, 1), Color.parseColor("#FF9F0A"))
            }
            setPadding(dp(ctx, 10), dp(ctx, 5), dp(ctx, 10), dp(ctx, 5))
        }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(ctx, 4) })

        val valueCol = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        valueCol.addView(TextView(ctx).apply {
            text = "VALUE / DEAL"
            textSize = 10f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#86868B"))
        })
        valueCol.addView(TextView(ctx).apply {
            text = contact.approxDealPrice.ifBlank { null }?.takeIf { it != "0" }?.let { "₹$it" } ?: "—"
            textSize = 14f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#1D1D1F"))
            setPadding(0, dp(ctx, 6), 0, 0)
        })
        summaryCard.addView(stageCol)
        summaryCard.addView(valueCol)
        root.addView(summaryCard)

        // ABOUT / STRATEGY SECTION
        if (contact.about.isNotBlank()) {
            val aboutBox = LinearLayout(ctx).apply {
                orientation = LinearLayout.VERTICAL
                background = GradientDrawable().apply {
                    setColor(Color.WHITE)
                    cornerRadius = dp(ctx, 12).toFloat()
                    setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
                }
                setPadding(dp(ctx, 12), dp(ctx, 12), dp(ctx, 12), dp(ctx, 12))
            }
            aboutBox.addView(TextView(ctx).apply {
                text = "ABOUT & NOTES"
                textSize = 10f
                setTypeface(Typeface.DEFAULT_BOLD)
                setTextColor(Color.parseColor("#86868B"))
            })
            aboutBox.addView(TextView(ctx).apply {
                text = contact.about
                textSize = 13f
                setTextColor(Color.parseColor("#1D1D1F"))
                setPadding(0, dp(ctx, 4), 0, 0)
            })
            root.addView(aboutBox, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(ctx, 12) })
        }

        // CONTACT DETAILS BOX
        val contactBox = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            background = GradientDrawable().apply {
                setColor(Color.WHITE)
                cornerRadius = dp(ctx, 12).toFloat()
                setStroke(dp(ctx, 1), Color.parseColor("#E5E5EA"))
            }
            setPadding(dp(ctx, 12), dp(ctx, 12), dp(ctx, 12), dp(ctx, 12))
        }
        contactBox.addView(TextView(ctx).apply {
            text = "CONTACT"
            textSize = 10f
            setTypeface(Typeface.DEFAULT_BOLD)
            setTextColor(Color.parseColor("#86868B"))
            setPadding(0, 0, 0, dp(ctx, 6))
        })

        fun addCopyRow(label: String, value: String) {
            if (value.isBlank()) return
            val row = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, dp(ctx, 4), 0, dp(ctx, 4))
            }
            row.addView(TextView(ctx).apply {
                text = "$label  $value"
                textSize = 13f
                setTextColor(Color.parseColor("#1D1D1F"))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            row.addView(smallRectButton(ctx, "Copy", "#F5F5F7", "#1D1D1F") {
                val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText(label, value))
                Toast.makeText(ctx, "Copied $value", Toast.LENGTH_SHORT).show()
            })
            contactBox.addView(row)
        }
        addCopyRow("Phone:", contact.phone)
        addCopyRow("Social:", contact.socialDetail)
        if (contact.phone.isBlank() && contact.socialDetail.isBlank()) {
            contactBox.addView(TextView(ctx).apply {
                text = "No phone or social handle saved yet"
                textSize = 12f
                setTextColor(Color.parseColor("#86868B"))
            })
        }
        root.addView(contactBox, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = dp(ctx, 12) })

        // Quick Action Row (matching Mango Space bottom action pills)
        val actionsRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(ctx, 14), 0, 0)
        }
        val actLp = LinearLayout.LayoutParams(0, dp(ctx, 38), 1f).apply { marginEnd = dp(ctx, 6) }
        val waCardBtn = smallRectButton(ctx, "WhatsApp", "#E8FBF0", "#248A3D") {
            val digits = contact.phone.replace(Regex("[^\\d]"), "")
            if (digits.isBlank()) {
                Toast.makeText(ctx, "No phone number saved", Toast.LENGTH_SHORT).show()
            } else {
                runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/$digits"))) }
            }
        }
        val igCardBtn = smallRectButton(ctx, "Instagram", "#FDEBF2", "#E1306C") {
            val handle = contact.socialDetail.trim().trimStart('@')
            if (handle.isBlank()) {
                Toast.makeText(ctx, "No Instagram handle saved", Toast.LENGTH_SHORT).show()
            } else {
                val url = if (handle.startsWith("http")) handle else "https://instagram.com/$handle"
                runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
            }
        }
        val callCardBtn = smallRectButton(ctx, "Call", "#1D1D1F", "#FFFFFF") {
            val digits = contact.phone.trim()
            if (digits.isBlank()) {
                Toast.makeText(ctx, "No phone number saved", Toast.LENGTH_SHORT).show()
            } else {
                runCatching { ctx.startActivity(Intent(Intent.ACTION_DIAL, Uri.parse("tel:$digits"))) }
            }
        }
        actionsRow.addView(waCardBtn, actLp)
        actionsRow.addView(igCardBtn, actLp)
        actionsRow.addView(callCardBtn, LinearLayout.LayoutParams(0, dp(ctx, 38), 1f))
        root.addView(actionsRow)

        // Footer photo / edit / delete row
        val footerRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(ctx, 10), 0, 0)
        }
        if (onPickAvatar != null) {
            footerRow.addView(smallRectButton(ctx, "+ Profile Photo", "#FF9F0A", "#FFFFFF") {
                dialog.dismiss()
                onPickAvatar()
            }, LinearLayout.LayoutParams(0, dp(ctx, 34), 1f).apply { marginEnd = dp(ctx, 6) })
        }
        if (onDelete != null) {
            footerRow.addView(smallRectButton(ctx, "Delete", "#FFF1F3", "#FF375F") {
                dialog.dismiss()
                onDelete()
            }, LinearLayout.LayoutParams(dp(ctx, 76), dp(ctx, 34)))
        }
        if (footerRow.childCount > 0) root.addView(footerRow)

        scroll.addView(root)
        dialog = AlertDialog.Builder(ctx).setView(scroll).create()
        dialog.show()
    }

    fun showContactProfileDialog(
        ctx: Context,
        existing: MobileContact?,
        onPickAvatar: (() -> Unit)?,
        onSave: (MobileContact) -> Unit,
        onDelete: (() -> Unit)? = null
    ) {
        val scroll = ScrollView(ctx)
        val form = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(ctx, 18), dp(ctx, 12), dp(ctx, 18), dp(ctx, 8))
        }

        if (existing != null && onPickAvatar != null) {
            val photoRow = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(0, 0, 0, dp(ctx, 10))
            }
            val photoBtn = smallRectButton(
                ctx,
                if (existing.avatarPath.isNotBlank()) "Change Profile Photo" else "+ Add Profile Photo",
                "#FF9F0A"
            ) {
                onPickAvatar()
            }
            photoRow.addView(photoBtn)
            form.addView(photoRow)
        }

        val nameInput = EditText(ctx).apply {
            hint = "Name *"
            setText(existing?.name ?: "")
        }
        val phoneInput = EditText(ctx).apply {
            hint = "Phone Number (e.g. +9198...)"
            inputType = InputType.TYPE_CLASS_PHONE
            setText(existing?.phone ?: "")
        }
        val socialInput = EditText(ctx).apply {
            hint = "Social Media Detail (@instagram / URL)"
            setText(existing?.socialDetail ?: "")
        }
        val aboutInput = EditText(ctx).apply {
            hint = "About / Requirement"
            minLines = 2
            setText(existing?.about ?: "")
        }
        val priceInput = EditText(ctx).apply {
            hint = "Approx Deal Price (₹)"
            inputType = InputType.TYPE_CLASS_NUMBER
            setText(existing?.approxDealPrice ?: "")
        }

        val tags = arrayOf("Instagram DM", "WhatsApp", "Meta Ad", "Google Ad", "Website", "Other")
        val tagSpinner = Spinner(ctx).apply {
            adapter = ArrayAdapter(ctx, android.R.layout.simple_spinner_dropdown_item, tags)
            val idx = tags.indexOf(existing?.socialTag)
            if (idx >= 0) setSelection(idx)
        }

        form.addView(nameInput)
        form.addView(phoneInput)
        form.addView(socialInput)
        form.addView(aboutInput)
        form.addView(priceInput)
        form.addView(tagSpinner)
        scroll.addView(form)

        val builder = AlertDialog.Builder(ctx)
            .setTitle(if (existing == null) "Add Contact" else "Contact Profile")
            .setView(scroll)
            .setNegativeButton("Cancel", null)
            .setPositiveButton("Save") { _, _ ->
                val name = nameInput.text.toString().trim()
                if (name.isEmpty()) {
                    Toast.makeText(ctx, "Name is required", Toast.LENGTH_SHORT).show()
                    return@setPositiveButton
                }
                onSave(
                    MobileContact(
                        id = existing?.id ?: "c_${System.currentTimeMillis()}",
                        name = name,
                        phone = phoneInput.text.toString().trim(),
                        socialDetail = socialInput.text.toString().trim(),
                        about = aboutInput.text.toString().trim(),
                        approxDealPrice = priceInput.text.toString().trim(),
                        socialTag = tagSpinner.selectedItem?.toString() ?: "WhatsApp",
                        avatarPath = existing?.avatarPath ?: ""
                    )
                )
            }

        if (existing != null && onDelete != null) {
            builder.setNeutralButton("Delete") { _, _ -> onDelete() }
        }
        builder.show()
    }
}
