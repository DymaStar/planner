package io.github.dymastar.planner

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import com.google.androidbrowserhelper.trusted.LauncherActivity

/** Віджет «На сьогодні»: дві великі кнопки, що одразу відкривають швидкий список справ або покупок.
 *  Сам список у віджеті поки не показуємо: дані живуть у браузерному сховищі застосунку (див. ROADMAP). */
class QuickWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        fun open(page: String, code: Int): PendingIntent = PendingIntent.getActivity(ctx, code,
            Intent(Intent.ACTION_VIEW, Uri.parse(QuickLinks.url(ctx, page)), ctx, LauncherActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        for (id in ids) {
            val v = RemoteViews(ctx.packageName, R.layout.widget_quick)
            v.setOnClickPendingIntent(R.id.quick_root, open("quick", 11))
            v.setOnClickPendingIntent(R.id.quick_tasks, open("quick", 12))
            v.setOnClickPendingIntent(R.id.quick_shop, open("shop", 13))
            mgr.updateAppWidget(id, v)
        }
    }
}
