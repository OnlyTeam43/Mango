package app.mangoleads.bot

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class MangoNotificationService : NotificationListenerService() {

    private val watchedPackages = setOf(
        "com.whatsapp",
        "com.whatsapp.w4b",
        "com.instagram.android"
    )

    override fun onListenerConnected() {
        super.onListenerConnected()
        recountUnread()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn != null && sbn.packageName in watchedPackages) {
            recountUnread()
        }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        if (sbn != null && sbn.packageName in watchedPackages) {
            recountUnread()
        }
    }

    private fun recountUnread() {
        try {
            val active = activeNotifications ?: emptyArray()
            val unread = active.count { sbn ->
                sbn.packageName in watchedPackages && !sbn.isOngoing
            }
            MangoBotState.updateSnapshot { it.copy(unreadCount = unread) }
        } catch (_: Exception) {
        }
    }
}
