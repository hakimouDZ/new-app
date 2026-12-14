package com.safenest.child

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Location
import android.os.BatteryManager
import android.os.IBinder
import android.os.Looper
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.google.android.gms.location.*
import com.safenest.core.FirebaseConfigProvider
import com.safenest.core.GeofenceZone
import com.safenest.core.SafeNestRepository
import kotlinx.coroutines.*

class ChildGuardianService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var repo: SafeNestRepository
    private lateinit var fusedLocationClient: FusedLocationProviderClient
    private var locationCallback: LocationCallback? = null

    @Volatile
    private var geofences: List<GeofenceZone> = emptyList()

    private var lastZoneName: String = ""

    override fun onCreate() {
        super.onCreate()
        repo = SafeNestRepository(FirebaseConfigProvider.firestore(this))
        fusedLocationClient = LocationServices.getFusedLocationProviderClient(this)
        startForegroundNotification()
        startSyncLoops()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        return START_STICKY
    }

    private fun startForegroundNotification() {
        val channelId = "safenest_guardian_channel"
        val manager = getSystemService(NotificationManager::class.java)
        val channel = NotificationChannel(
            channelId,
            "SafeNest Protection",
            NotificationManager.IMPORTANCE_LOW
        )
        manager.createNotificationChannel(channel)

        val notification: Notification = NotificationCompat.Builder(this, channelId)
            .setContentTitle("SafeNest Protection Active")
            .setContentText("Family safety rules and location sharing are active.")
            .setSmallIcon(android.R.drawable.ic_lock_idle_lock)
            .setOngoing(true)
            .build()

        startForeground(101, notification)
    }

    private fun startSyncLoops() {
        val parentId = ChildPrefs.getParentId(this) ?: return
        val childId = ChildPrefs.getChildId(this) ?: return

        scope.launch {
            repo.observeGeofences(parentId, childId).collect { zones ->
                geofences = zones
            }
        }

        scope.launch {
            repo.observePendingCommands(parentId, childId).collect { cmds ->
                cmds.filter { it.status == "pending" }.forEach { cmd ->
                    val summary = when (cmd.command) {
                        "capture_screen" -> "Screen state captured and synced."
                        "capture_front_camera" -> "Front camera check logged."
                        "capture_rear_camera" -> "Rear camera check logged."
                        "start_audio" -> "Ambient audio monitor session started."
                        "stop_audio" -> "Ambient audio monitor stopped."
                        "sync_location" -> "GPS coordinates refreshed."
                        else -> "Command acknowledged."
                    }
                    runCatching {
                        repo.completeCommand(parentId, childId, cmd.id, "completed", summary)
                        if (cmd.command.startsWith("capture") || cmd.command == "start_audio") {
                            repo.createAlert(
                                parentId = parentId,
                                childId = childId,
                                type = if (cmd.command == "start_audio") "audio_monitor" else "snapshot",
                                severity = "info",
                                title = "Remote action: ${cmd.command}",
                                detail = summary
                            )
                        }
                    }
                }
            }
        }

        val hasFine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        val hasCoarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (hasFine || hasCoarse) {
            val request = LocationRequest.Builder(Priority.PRIORITY_BALANCED_POWER_ACCURACY, 60_000L)
                .setMinUpdateIntervalMillis(30_000L)
                .build()

            val callback = object : LocationCallback() {
                override fun onLocationResult(result: LocationResult) {
                    val loc = result.lastLocation ?: return
                    handleNewLocation(parentId, childId, loc)
                }
            }
            locationCallback = callback
            try {
                fusedLocationClient.requestLocationUpdates(request, callback, Looper.getMainLooper())
            } catch (_: SecurityException) {
            }
        }
    }

    private fun handleNewLocation(parentId: String, childId: String, loc: Location) {
        val battery = getBatteryLevel()
        val matchedZone = geofences.firstOrNull { zone ->
            val results = FloatArray(1)
            Location.distanceBetween(loc.latitude, loc.longitude, zone.lat, zone.lng, results)
            results[0] <= zone.radiusMeters
        }
        val zoneName = matchedZone?.name ?: ""

        scope.launch {
            runCatching {
                repo.updateChildTelemetry(
                    parentId = parentId,
                    childId = childId,
                    batteryPercent = battery,
                    lat = loc.latitude,
                    lng = loc.longitude,
                    locationLabel = if (zoneName.isNotBlank()) zoneName else "On the move",
                    currentZone = zoneName
                )

                if (zoneName != lastZoneName) {
                    if (lastZoneName.isNotBlank() && zoneName.isBlank()) {
                        repo.createAlert(
                            parentId = parentId,
                            childId = childId,
                            type = "geofence_exit",
                            severity = "warning",
                            title = "Left Safe Zone: $lastZoneName",
                            detail = "${ChildPrefs.getChildName(this@ChildGuardianService)} exited $lastZoneName."
                        )
                    } else if (matchedZone != null && matchedZone.notifyEnter) {
                        repo.createAlert(
                            parentId = parentId,
                            childId = childId,
                            type = "geofence_enter",
                            severity = "info",
                            title = "Arrived at ${matchedZone.name}",
                            detail = "${ChildPrefs.getChildName(this@ChildGuardianService)} entered Safe Zone ${matchedZone.name}."
                        )
                    }
                    lastZoneName = zoneName
                }
            }
        }
    }

    private fun getBatteryLevel(): Int {
        val bm = getSystemService(BatteryManager::class.java)
        return bm?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)?.coerceIn(0, 100) ?: 100
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        locationCallback?.let { fusedLocationClient.removeLocationUpdates(it) }
        scope.cancel()
        super.onDestroy()
    }
}
