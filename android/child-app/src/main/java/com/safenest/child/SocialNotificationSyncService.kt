package com.safenest.child

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.safenest.core.FirebaseConfigProvider
import com.safenest.core.SafeNestRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class SocialNotificationSyncService : NotificationListenerService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var repo: SafeNestRepository
    private var lastSyncedKey: String = ""
    private var lastSyncMs: Long = 0L

    private val monitoredSocialPackages = mapOf(
        "com.whatsapp" to "WhatsApp",
        "com.zhiliaoapp.musically" to "TikTok",
        "com.instagram.android" to "Instagram",
        "com.snapchat.android" to "Snapchat",
        "org.telegram.messenger" to "Telegram",
        "com.google.android.youtube" to "YouTube"
    )

    override fun onCreate() {
        super.onCreate()
        repo = SafeNestRepository(FirebaseConfigProvider.firestore(this))
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val appName = monitoredSocialPackages[sbn.packageName] ?: return
        val parentId = ChildPrefs.getParentId(this) ?: return
        val childId = ChildPrefs.getChildId(this) ?: return

        val extras = sbn.notification.extras
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (title.isBlank() && text.isBlank()) return

        val dedupKey = "$appName|$title|$text"
        val now = System.currentTimeMillis()
        if (dedupKey == lastSyncedKey && now - lastSyncMs < 15_000L) return
        lastSyncedKey = dedupKey
        lastSyncMs = now

        val lower = "$title $text".lowercase()
        val isFlagged = listOf("unknown", "meet", "secret", "password", "gift", "link").any {
            lower.contains(it)
        }

        scope.launch {
            runCatching {
                repo.createAlert(
                    parentId = parentId,
                    childId = childId,
                    type = "social_flag",
                    severity = if (isFlagged) "critical" else "info",
                    title = "Synced $appName notification${if (title.isNotBlank()) " from $title" else ""}",
                    detail = text.ifBlank { "New activity notification on $appName" }.take(280),
                    appName = appName
                )
            }
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
