package com.safenest.child

import android.app.admin.DeviceAdminReceiver
import android.content.Context
import android.content.Intent

class SafeNestDeviceAdminReceiver : DeviceAdminReceiver() {
    override fun onEnabled(context: Context, intent: Intent) {
        super.onEnabled(context, intent)
    }

    override fun onDisableRequested(context: Context, intent: Intent): CharSequence {
        return "Parent approval is required to disable SafeNest protection."
    }
}
