package com.safenest.child

import android.content.Context

object ChildPrefs {
    private const val PREF_NAME = "safenest_child_prefs"
    private const val KEY_PARENT_ID = "parent_id"
    private const val KEY_CHILD_ID = "child_id"
    private const val KEY_CHILD_NAME = "child_name"
    private const val KEY_PAIR_CODE = "pairing_code"

    fun saveBinding(
        context: Context,
        parentId: String,
        childId: String,
        childName: String,
        pairingCode: String
    ) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_PARENT_ID, parentId)
            .putString(KEY_CHILD_ID, childId)
            .putString(KEY_CHILD_NAME, childName)
            .putString(KEY_PAIR_CODE, pairingCode)
            .apply()
    }

    fun getParentId(context: Context): String? =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).getString(KEY_PARENT_ID, null)

    fun getChildId(context: Context): String? =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).getString(KEY_CHILD_ID, null)

    fun getChildName(context: Context): String =
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).getString(KEY_CHILD_NAME, "Child") ?: "Child"

    fun clear(context: Context) {
        context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE).edit().clear().apply()
    }
}
