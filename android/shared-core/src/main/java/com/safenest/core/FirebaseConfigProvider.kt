package com.safenest.core

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore

object FirebaseConfigProvider {
    @Volatile
    private var initialized = false

    @Synchronized
    fun init(context: Context): FirebaseApp {
        val existing = FirebaseApp.getApps(context).firstOrNull()
        if (existing != null) {
            initialized = true
            return existing
        }
        val options = FirebaseOptions.Builder()
            .setApiKey(BuildConfig.FIREBASE_API_KEY.trim())
            .setApplicationId(BuildConfig.FIREBASE_APP_ID.trim())
            .setProjectId(BuildConfig.FIREBASE_PROJECT_ID.trim())
            .setStorageBucket(BuildConfig.FIREBASE_STORAGE_BUCKET.trim())
            .setGcmSenderId(BuildConfig.FIREBASE_MESSAGING_SENDER_ID.trim())
            .build()
        val app = FirebaseApp.initializeApp(context.applicationContext, options)
        initialized = true
        return app
    }

    fun auth(context: Context): FirebaseAuth {
        val app = init(context)
        return FirebaseAuth.getInstance(app)
    }

    fun firestore(context: Context): FirebaseFirestore {
        val app = init(context)
        val dbId = BuildConfig.FIRESTORE_DB_ID.trim()
        return if (dbId.isNotBlank()) {
            FirebaseFirestore.getInstance(app, dbId)
        } else {
            FirebaseFirestore.getInstance(app)
        }
    }

    fun webClientId(): String = BuildConfig.OAUTH_CLIENT_ID.trim()

    fun projectId(): String = BuildConfig.FIREBASE_PROJECT_ID.trim()
}
