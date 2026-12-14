package com.safenest.child

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.view.accessibility.AccessibilityEvent
import com.safenest.core.AppRule
import com.safenest.core.ChildDevice
import com.safenest.core.FirebaseConfigProvider
import com.safenest.core.SafeNestRepository
import kotlinx.coroutines.*

class SafeNestBlockerService : AccessibilityService() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var repo: SafeNestRepository

    @Volatile
    private var latestChild: ChildDevice? = null

    @Volatile
    private var latestRules: List<AppRule> = emptyList()

    private var lastAlertPackage: String = ""
    private var lastAlertTimeMs: Long = 0L
    private var lastActiveApp: String = ""
    private var lastActiveSyncMs: Long = 0L
    private var observersStarted: Boolean = false

    override fun onServiceConnected() {
        super.onServiceConnected()
        repo = SafeNestRepository(FirebaseConfigProvider.firestore(this))
        ensureObserversStarted()
    }

    private fun ensureObserversStarted() {
        if (observersStarted) return
        val parentId = ChildPrefs.getParentId(this) ?: return
        val childId = ChildPrefs.getChildId(this) ?: return
        observersStarted = true

        scope.launch {
            repo.observeChild(parentId, childId).collect { child ->
                latestChild = child
            }
        }
        scope.launch {
            repo.observeAppRules(parentId, childId).collect { rules ->
                latestRules = rules
            }
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) return
        val pkg = event.packageName?.toString() ?: return
        if (pkg == packageName || pkg == "com.android.systemui" || pkg.contains("launcher")) return

        val parentId = ChildPrefs.getParentId(this) ?: return
        val childId = ChildPrefs.getChildId(this) ?: return
        ensureObserversStarted()
        val child = latestChild

        val matchingRule = latestRules.firstOrNull { it.packageId == pkg }
        val isDeviceLocked = child?.isLocked == true
        val isOverDailyCap = child != null && child.usedMinutesToday >= child.dailyLimitMinutes
        val isRuleBlocked = matchingRule != null && (
            matchingRule.status == "blocked" ||
                (matchingRule.status == "limited" && matchingRule.usedMinutesToday >= matchingRule.dailyLimitMinutes)
            )

        if (isDeviceLocked || isOverDailyCap || isRuleBlocked) {
            val appLabel = matchingRule?.appName ?: pkg
            val reason = when {
                isDeviceLocked -> "Device is locked by parent"
                isOverDailyCap -> "Daily screen time allowance reached"
                else -> "Blocked by SafeNest app rule"
            }

            val overlay = Intent(this, BlockOverlayActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
                putExtra("blocked_app", appLabel)
                putExtra("block_reason", reason)
            }
            startActivity(overlay)

            val now = System.currentTimeMillis()
            if (pkg != lastAlertPackage || now - lastAlertTimeMs > 60_000L) {
                lastAlertPackage = pkg
                lastAlertTimeMs = now
                scope.launch {
                    runCatching {
                        repo.createAlert(
                            parentId = parentId,
                            childId = childId,
                            type = "app_blocked",
                            severity = "warning",
                            title = "Blocked launch attempt: $appLabel",
                            detail = "${ChildPrefs.getChildName(this@SafeNestBlockerService)} attempted to open $appLabel ($reason).",
                            appName = appLabel
                        )
                    }
                }
            }
        } else {
            val appLabel = matchingRule?.appName ?: pkg.substringAfterLast('.')
            val now = System.currentTimeMillis()
            if (appLabel != lastActiveApp || now - lastActiveSyncMs > 30_000L) {
                lastActiveApp = appLabel
                lastActiveSyncMs = now
                scope.launch {
                    runCatching {
                        repo.updateChildTelemetry(
                            parentId = parentId,
                            childId = childId,
                            activeApp = appLabel,
                            activeScreenTitle = "$appLabel · Active on device"
                        )
                    }
                }
            }
        }
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}
