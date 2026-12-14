import groovy.json.JsonSlurper

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

val configFile = rootProject.file("../firebase-applet-config.json")
@Suppress("UNCHECKED_CAST")
val firebaseJson: Map<String, Any?> = if (configFile.exists()) {
    JsonSlurper().parse(configFile) as Map<String, Any?>
} else {
    emptyMap()
}

fun cfg(envKey: String, jsonKey: String): String {
    val envVal = System.getenv(envKey)
    if (!envVal.isNullOrBlank()) return envVal
    return (firebaseJson[jsonKey]?.toString() ?: "").replace("\"", "\\\"")
}

android {
    namespace = "com.safenest.core"
    compileSdk = 34

    defaultConfig {
        minSdk = 26
        buildConfigField("String", "FIREBASE_API_KEY", "\"${cfg("FIREBASE_API_KEY", "apiKey")}\"")
        buildConfigField("String", "FIREBASE_PROJECT_ID", "\"${cfg("FIREBASE_PROJECT_ID", "projectId")}\"")
        buildConfigField("String", "FIREBASE_APP_ID", "\"${cfg("FIREBASE_APP_ID", "appId")}\"")
        buildConfigField("String", "FIREBASE_STORAGE_BUCKET", "\"${cfg("FIREBASE_STORAGE_BUCKET", "storageBucket")}\"")
        buildConfigField("String", "FIREBASE_MESSAGING_SENDER_ID", "\"${cfg("FIREBASE_MESSAGING_SENDER_ID", "messagingSenderId")}\"")
        buildConfigField("String", "FIRESTORE_DB_ID", "\"${cfg("FIRESTORE_DB_ID", "firestoreDatabaseId")}\"")
        buildConfigField("String", "OAUTH_CLIENT_ID", "\"${cfg("OAUTH_CLIENT_ID", "oAuthClientId")}\"")
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    api(platform("com.google.firebase:firebase-bom:33.5.1"))
    api("com.google.firebase:firebase-auth-ktx")
    api("com.google.firebase:firebase-firestore-ktx")
    api("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.8.1")
    api("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.8.1")
    implementation("androidx.core:core-ktx:1.13.1")
}
