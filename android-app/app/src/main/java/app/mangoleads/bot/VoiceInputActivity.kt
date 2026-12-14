package app.mangoleads.bot

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.Toast
import java.util.Locale

class VoiceInputActivity : Activity() {

    companion object {
        private const val REQ_SPEECH = 701
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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
                        statusText = "Voice text added — review & send"
                    )
                }
            }
        }
        finish()
    }
}
