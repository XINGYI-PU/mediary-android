package expo.modules.mediaryexactalarm

import android.app.AlarmManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MediaryExactAlarmModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MediaryExactAlarm")

    AsyncFunction("canScheduleExactAlarms") {
      val context = appContext.reactContext ?: error("React context unavailable")
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
        true
      } else {
        val manager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        manager.canScheduleExactAlarms()
      }
    }

    AsyncFunction("openSettings") {
      val context = appContext.reactContext ?: error("React context unavailable")
      val action = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM
      } else {
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS
      }
      context.startActivity(Intent(action, Uri.parse("package:${context.packageName}")).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      })
    }
  }
}
