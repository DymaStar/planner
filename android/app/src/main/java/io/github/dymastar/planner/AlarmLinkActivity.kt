package io.github.dymastar.planner

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.Bundle
import android.provider.AlarmClock
import android.widget.Toast

/**
 * planner://alarm?h=7&m=30&msg=...&days=2,3,4,5,6 — ставить будильник у системному Годиннику Android.
 * Вебчастина не може дзвонити з вимкненим екраном, тож для надійного підйому віддаємо час системі.
 * days: номери днів як у java.util.Calendar (неділя = 1, понеділок = 2 … субота = 7).
 */
class AlarmLinkActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val u = intent?.data
        val h = u?.getQueryParameter("h")?.toIntOrNull()?.takeIf { it in 0..23 }
        val m = u?.getQueryParameter("m")?.toIntOrNull()?.takeIf { it in 0..59 } ?: 0
        val msg = u?.getQueryParameter("msg")?.take(60) ?: "Планувальник"
        val days = u?.getQueryParameter("days")?.split(',')?.mapNotNull { it.trim().toIntOrNull() }?.filter { it in 1..7 }?.distinct()
        val i = Intent(AlarmClock.ACTION_SET_ALARM).apply {
            putExtra(AlarmClock.EXTRA_MESSAGE, msg)
            if (h != null) { putExtra(AlarmClock.EXTRA_HOUR, h); putExtra(AlarmClock.EXTRA_MINUTES, m) }
            if (!days.isNullOrEmpty()) putExtra(AlarmClock.EXTRA_DAYS, ArrayList(days))
            putExtra(AlarmClock.EXTRA_SKIP_UI, false)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            startActivity(i)
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "Не знайшов застосунок Годинник. Постав будильник вручну.", Toast.LENGTH_LONG).show()
        } catch (e: SecurityException) {
            Toast.makeText(this, "Android не дозволив поставити будильник.", Toast.LENGTH_LONG).show()
        }
        finish()
    }
}
