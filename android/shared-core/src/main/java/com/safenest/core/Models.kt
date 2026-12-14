package com.safenest.core

import com.google.firebase.Timestamp

data class ChildDevice(
    val id: String = "",
    val parentId: String = "",
    val name: String = "",
    val age: Int = 10,
    val deviceName: String = "",
    val platform: String = "android",
    val avatarUrl: String = "",
    val pairingCode: String = "000000",
    val isLocked: Boolean = false,
    val dailyLimitMinutes: Int = 180,
    val usedMinutesToday: Int = 0,
    val batteryPercent: Int = 100,
    val activeApp: String = "",
    val activeScreenTitle: String = "",
    val locationLat: Double = 24.7136,
    val locationLng: Double = 46.6753,
    val locationLabel: String = "",
    val currentZone: String = "",
    val webFilterCategories: List<String> = emptyList(),
    val blockedDomains: List<String> = emptyList(),
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)

data class AppRule(
    val id: String = "",
    val parentId: String = "",
    val childId: String = "",
    val appName: String = "",
    val packageId: String = "",
    val category: String = "social",
    val status: String = "allowed",
    val dailyLimitMinutes: Int = 60,
    val usedMinutesToday: Int = 0,
    val updatedAt: Timestamp? = null
)

data class DowntimeSchedule(
    val id: String = "",
    val parentId: String = "",
    val childId: String = "",
    val title: String = "",
    val startTime: String = "21:00",
    val endTime: String = "07:00",
    val days: List<String> = listOf("Mon", "Tue", "Wed", "Thu", "Fri"),
    val enabled: Boolean = true,
    val mode: String = "bedtime",
    val updatedAt: Timestamp? = null
)

data class GeofenceZone(
    val id: String = "",
    val parentId: String = "",
    val childId: String = "",
    val name: String = "",
    val lat: Double = 24.7136,
    val lng: Double = 46.6753,
    val radiusMeters: Double = 250.0,
    val notifyEnter: Boolean = true,
    val notifyExit: Boolean = true,
    val zoneType: String = "home",
    val updatedAt: Timestamp? = null
)

data class SafetyAlert(
    val id: String = "",
    val parentId: String = "",
    val childId: String = "",
    val type: String = "info",
    val severity: String = "info",
    val title: String = "",
    val detail: String = "",
    val appName: String = "",
    val resolved: Boolean = false,
    val createdAt: Timestamp? = null
)

data class RemoteCommand(
    val id: String = "",
    val parentId: String = "",
    val childId: String = "",
    val command: String = "",
    val status: String = "pending",
    val resultSummary: String = "",
    val createdAt: Timestamp? = null,
    val updatedAt: Timestamp? = null
)
