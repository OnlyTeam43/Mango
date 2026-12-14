package app.mangoleads.bot

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognizerIntent
import android.widget.Toast
import java.util.Locale

class VoiceInputActivity : Activity() {

    companion object {
        private const val REQ_SPEECH = 701
    }

    private var writeToChat: Boolean = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        writeToChat = intent?.getBooleanExtra("write_to_chat", false) ?: false
        val speechIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            )
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault())
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak reply for MangoLeads Bot...")
        }
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(speechIntent, REQ_SPEECH)
        } catch (_: Exception) {
            Toast.makeText(this, "Speech input unavailable on this device", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_SPEECH && resultCode == RESULT_OK) {
            val spoken = data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()
                ?.trim()
            if (!spoken.isNullOrEmpty()) {
                MangoBotState.updateSnapshot { snap ->
                    val combined = if (snap.draftedReply.isBlank()) {
                        spoken
                    } else {
                        "${snap.draftedReply.trim()} $spoken"
                    }
                    snap.copy(
                        draftedReply = combined,
                        statusText = if (writeToChat) "Voice written into chat" else "Voice text added — review & send"
                    )
                }
                if (writeToChat) {
                    val appCtx = applicationContext
                    val handler = Handler(Looper.getMainLooper())
                    handler.postDelayed({
                        val ok = MangoAccessibilityService.instance
                            ?.writeIntoSocialChatInput(spoken, clickSendAfter = false) ?: false
                        if (ok) {
                            Toast.makeText(appCtx, "Voice written in chat!", Toast.LENGTH_SHORT).show()
                        } else {
                            handler.postDelayed({
                                val retryOk = MangoAccessibilityService.instance
                                    ?.writeIntoSocialChatInput(spoken, clickSendAfter = false) ?: false
                                Toast.makeText(
                                    appCtx,
                                    if (retryOk) "Voice written in chat!" else "Saved to draft (open chat box & tap Paste)",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }, 380L)
                        }
                    }, 320L)
                } else {
                    Toast.makeText(this, "Voice text added!", Toast.LENGTH_SHORT).show()
                }
            }
        }
        finish()
    }
}
