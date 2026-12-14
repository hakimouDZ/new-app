package com.safenest.core

import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await
import java.util.UUID

class SafeNestRepository(private val db: FirebaseFirestore) {

    suspend fun ensureParentProfile(uid: String, displayName: String, email: String) {
        val ref = db.collection("parents").document(uid)
        val snap = ref.get().await()
        if (!snap.exists()) {
            val payload = mapOf(
                "uid" to uid,
                "displayName" to displayName.trim().take(80).ifBlank { "Parent" },
                "email" to email.trim().take(160).ifBlank { "parent@example.com" },
                "preferredLang" to "en",
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
            ref.set(payload).await()
        }
    }

    fun observeChildren(parentId: String): Flow<List<ChildDevice>> = callbackFlow {
        val reg: ListenerRegistration = db.collection("parents").document(parentId)
            .collection("children")
            .whereEqualTo("parentId", parentId)
            .limit(20)
            .addSnapshotListener { snap, err ->
                if (err != null || snap == null) return@addSnapshotListener
                val items = snap.documents.mapNotNull { doc ->
                    doc.toObject(ChildDevice::class.java)?.copy(id = doc.id)
                }.sortedBy { it.name }
                trySend(items)
            }
        awaitClose { reg.remove() }
    }

    fun observeChild(parentId: String, childId: String): Flow<ChildDevice?> = callbackFlow {
        val reg = db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .addSnapshotListener { doc, err ->
                if (err != null || doc == null) return@addSnapshotListener
                trySend(doc.toObject(ChildDevice::class.java)?.copy(id = doc.id))
            }
        awaitClose { reg.remove() }
    }

    fun observeAppRules(parentId: String, childId: String): Flow<List<AppRule>> = callbackFlow {
        val reg = db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("appRules")
            .whereEqualTo("parentId", parentId)
            .limit(50)
            .addSnapshotListener { snap, err ->
                if (err != null || snap == null) return@addSnapshotListener
                val items = snap.documents.mapNotNull { doc ->
                    doc.toObject(AppRule::class.java)?.copy(id = doc.id)
                }.sortedByDescending { it.usedMinutesToday }
                trySend(items)
            }
        awaitClose { reg.remove() }
    }

    fun observeSchedules(parentId: String, childId: String): Flow<List<DowntimeSchedule>> = callbackFlow {
        val reg = db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("schedules")
            .whereEqualTo("parentId", parentId)
            .limit(25)
            .addSnapshotListener { snap, err ->
                if (err != null || snap == null) return@addSnapshotListener
                val items = snap.documents.mapNotNull { doc ->
                    doc.toObject(DowntimeSchedule::class.java)?.copy(id = doc.id)
                }
                trySend(items)
            }
        awaitClose { reg.remove() }
    }

    fun observeGeofences(parentId: String, childId: String): Flow<List<GeofenceZone>> = callbackFlow {
        val reg = db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("geofences")
            .whereEqualTo("parentId", parentId)
            .limit(25)
            .addSnapshotListener { snap, err ->
                if (err != null || snap == null) return@addSnapshotListener
                val items = snap.documents.mapNotNull { doc ->
                    doc.toObject(GeofenceZone::class.java)?.copy(id = doc.id)
                }
                trySend(items)
            }
        awaitClose { reg.remove() }
    }

    fun observeAlerts(parentId: String, childId: String): Flow<List<SafetyAlert>> = callbackFlow {
        val reg = db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("alerts")
            .whereEqualTo("parentId", parentId)
            .limit(40)
            .addSnapshotListener { snap, err ->
                if (err != null || snap == null) return@addSnapshotListener
                val items = snap.documents.mapNotNull { doc ->
                    doc.toObject(SafetyAlert::class.java)?.copy(id = doc.id)
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
                trySend(items)
            }
        awaitClose { reg.remove() }
    }

    fun observePendingCommands(parentId: String, childId: String): Flow<List<RemoteCommand>> = callbackFlow {
        val reg = db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("commands")
            .whereEqualTo("parentId", parentId)
            .limit(20)
            .addSnapshotListener { snap, err ->
                if (err != null || snap == null) return@addSnapshotListener
                val items = snap.documents.mapNotNull { doc ->
                    doc.toObject(RemoteCommand::class.java)?.copy(id = doc.id)
                }.sortedByDescending { it.createdAt?.seconds ?: 0L }
                trySend(items)
            }
        awaitClose { reg.remove() }
    }

    suspend fun toggleLock(parentId: String, childId: String, locked: Boolean) {
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .update(
                mapOf(
                    "isLocked" to locked,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun updateDailyLimit(parentId: String, childId: String, minutes: Int) {
        val clamped = minutes.coerceIn(15, 720)
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .update(
                mapOf(
                    "dailyLimitMinutes" to clamped,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun updateAppRule(
        parentId: String,
        childId: String,
        ruleId: String,
        status: String,
        dailyLimitMinutes: Int
    ) {
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("appRules").document(ruleId)
            .update(
                mapOf(
                    "status" to status,
                    "dailyLimitMinutes" to dailyLimitMinutes.coerceIn(0, 720),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun toggleSchedule(parentId: String, childId: String, scheduleId: String, enabled: Boolean) {
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("schedules").document(scheduleId)
            .update(
                mapOf(
                    "enabled" to enabled,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun createGeofence(
        parentId: String,
        childId: String,
        name: String,
        lat: Double,
        lng: Double,
        radiusMeters: Double,
        zoneType: String
    ) {
        val id = "zone_${System.currentTimeMillis()}"
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("geofences").document(id)
            .set(
                mapOf(
                    "parentId" to parentId,
                    "childId" to childId,
                    "name" to name.take(50).ifBlank { "Safe Zone" },
                    "lat" to lat.coerceIn(-90.0, 90.0),
                    "lng" to lng.coerceIn(-180.0, 180.0),
                    "radiusMeters" to radiusMeters.coerceIn(50.0, 5000.0),
                    "notifyEnter" to true,
                    "notifyExit" to true,
                    "zoneType" to zoneType,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun resolveAlert(parentId: String, childId: String, alertId: String) {
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("alerts").document(alertId)
            .update(mapOf("resolved" to true))
            .await()
    }

    suspend fun sendCommand(parentId: String, childId: String, command: String) {
        val cmdId = "cmd_${UUID.randomUUID().toString().take(8)}"
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("commands").document(cmdId)
            .set(
                mapOf(
                    "parentId" to parentId,
                    "childId" to childId,
                    "command" to command,
                    "status" to "pending",
                    "resultSummary" to "",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun completeCommand(
        parentId: String,
        childId: String,
        commandId: String,
        status: String,
        summary: String
    ) {
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("commands").document(commandId)
            .update(
                mapOf(
                    "status" to status,
                    "resultSummary" to summary.take(300),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun createAlert(
        parentId: String,
        childId: String,
        type: String,
        severity: String,
        title: String,
        detail: String,
        appName: String = ""
    ) {
        val alertId = "alert_${UUID.randomUUID().toString().take(8)}"
        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .collection("alerts").document(alertId)
            .set(
                mapOf(
                    "parentId" to parentId,
                    "childId" to childId,
                    "type" to type,
                    "severity" to severity,
                    "title" to title.trim().take(100).ifBlank { "SafeNest Alert" },
                    "detail" to detail.trim().take(300),
                    "appName" to appName.trim().take(50),
                    "resolved" to false,
                    "createdAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun updateChildTelemetry(
        parentId: String,
        childId: String,
        activeApp: String? = null,
        activeScreenTitle: String? = null,
        usedMinutesToday: Int? = null,
        batteryPercent: Int? = null,
        lat: Double? = null,
        lng: Double? = null,
        locationLabel: String? = null,
        currentZone: String? = null
    ) {
        val payload = mutableMapOf<String, Any>(
            "updatedAt" to FieldValue.serverTimestamp()
        )
        if (activeApp != null) payload["activeApp"] = activeApp.take(60)
        if (activeScreenTitle != null) payload["activeScreenTitle"] = activeScreenTitle.take(80)
        if (usedMinutesToday != null) payload["usedMinutesToday"] = usedMinutesToday.coerceIn(0, 1440)
        if (batteryPercent != null) payload["batteryPercent"] = batteryPercent.coerceIn(0, 100)
        if (lat != null) payload["locationLat"] = lat.coerceIn(-90.0, 90.0)
        if (lng != null) payload["locationLng"] = lng.coerceIn(-180.0, 180.0)
        if (locationLabel != null) payload["locationLabel"] = locationLabel.take(80)
        if (currentZone != null) payload["currentZone"] = currentZone.take(60)

        db.collection("parents").document(parentId)
            .collection("children").document(childId)
            .update(payload)
            .await()
    }

    suspend fun createChildDevice(
        parentId: String,
        name: String,
        age: Int,
        deviceName: String,
        pairingCode: String
    ): String {
        val childId = "child_${System.currentTimeMillis()}"
        val batch = db.batch()
        val childRef = db.collection("parents").document(parentId)
            .collection("children").document(childId)

        val safeCode = pairingCode.trim().filter(Char::isDigit).let {
            if (it.length == 6) it else (100000..999999).random().toString()
        }

        batch.set(
            childRef,
            mapOf(
                "parentId" to parentId,
                "name" to name.trim().take(50).ifBlank { "Child" },
                "age" to age.coerceIn(3, 18),
                "deviceName" to deviceName.trim().take(60).ifBlank { "Android Phone" },
                "platform" to "android",
                "avatarUrl" to "",
                "pairingCode" to safeCode,
                "isLocked" to false,
                "dailyLimitMinutes" to 180,
                "usedMinutesToday" to 0,
                "batteryPercent" to 100,
                "activeApp" to "Home",
                "activeScreenTitle" to "Paired with SafeNest",
                "locationLat" to 24.7136,
                "locationLng" to 46.6753,
                "locationLabel" to "Home",
                "currentZone" to "Home",
                "webFilterCategories" to listOf("adult", "gambling", "violence"),
                "blockedDomains" to emptyList<String>(),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        )

        val defaultApps = listOf(
            Triple("YouTube", "com.google.android.youtube", "video") to ("limited" to 45),
            Triple("TikTok", "com.zhiliaoapp.musically", "social") to ("blocked" to 0),
            Triple("WhatsApp", "com.whatsapp", "messaging") to ("allowed" to 90),
            Triple("Roblox", "com.roblox.client", "games") to ("limited" to 30),
            Triple("Khan Academy", "org.khanacademy.android", "education") to ("allowed" to 240)
        )

        defaultApps.forEachIndexed { index, (appMeta, ruleMeta) ->
            val ruleRef = childRef.collection("appRules").document("app_$index")
            batch.set(
                ruleRef,
                mapOf(
                    "parentId" to parentId,
                    "childId" to childId,
                    "appName" to appMeta.first,
                    "packageId" to appMeta.second,
                    "category" to appMeta.third,
                    "status" to ruleMeta.first,
                    "dailyLimitMinutes" to ruleMeta.second,
                    "usedMinutesToday" to 0,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            )
        }

        batch.commit().await()
        return childId
    }

    suspend fun findChildByPairingCode(parentId: String, code: String): ChildDevice? {
        val snap = db.collection("parents").document(parentId)
            .collection("children")
            .whereEqualTo("parentId", parentId)
            .limit(20)
            .get()
            .await()
        return snap.documents
            .mapNotNull { it.toObject(ChildDevice::class.java)?.copy(id = it.id) }
            .firstOrNull { it.pairingCode == code.trim() }
    }
}
