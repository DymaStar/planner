package io.github.dymastar.planner

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.graphics.Rect
import android.net.Uri
import android.os.Bundle
import android.widget.RemoteViews
import com.google.androidbrowserhelper.trusted.LauncherActivity
import java.util.Calendar
import java.util.TimeZone
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Віджет «Мудрість дня» (варіант А з ROADMAP): дуб пори року, дата, порада дня і ярлики.
 * Даних застосунку не читає (вони у сховищі браузера), тож працює й без відкриття застосунку.
 * Порада та сама, що й у застосунку на «Сьогодні» (той самий wisdom.js і той самий вибір за датою).
 * Торкнись поради, щоб побачити ще одну. Оновлюється раз на 30 хв і одразу після півночі.
 */
class WisdomWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) mgr.updateAppWidget(id, build(ctx, mgr.getAppWidgetOptions(id)))
        scheduleMidnight(ctx)
    }

    override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, opts: Bundle?) {
        mgr.updateAppWidget(id, build(ctx, opts))
    }

    override fun onReceive(ctx: Context, intent: Intent) {
        super.onReceive(ctx, intent)
        when (intent.action) {
            ACTION_NEXT -> {
                val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                val day = Wisdom.today()
                val off = if (sp.getLong("day", -1) == day) sp.getInt("off", 0) + 1 else 1
                sp.edit().putLong("day", day).putInt("off", off).apply()
                updateAll(ctx)
            }
            ACTION_TICK, Intent.ACTION_DATE_CHANGED, Intent.ACTION_TIMEZONE_CHANGED -> updateAll(ctx)
        }
    }

    override fun onDisabled(ctx: Context) {
        (ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager).cancel(tickIntent(ctx))
    }

    companion object {
        const val ACTION_TICK = "io.github.dymastar.planner.WISDOM_TICK"
        const val ACTION_NEXT = "io.github.dymastar.planner.WISDOM_NEXT"
        private const val PREFS = "wisdom_widget"

        fun updateAll(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, WisdomWidgetProvider::class.java))
            for (id in ids) mgr.updateAppWidget(id, build(ctx, mgr.getAppWidgetOptions(id)))
        }

        private fun tickIntent(ctx: Context): PendingIntent = PendingIntent.getBroadcast(ctx, 40,
            Intent(ctx, WisdomWidgetProvider::class.java).setAction(ACTION_TICK),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

        /** One inexact alarm a minute after midnight: a new day brings a new piece of wisdom (no exact-alarm permission needed). */
        private fun scheduleMidnight(ctx: Context) {
            val c = Calendar.getInstance().apply {
                add(Calendar.DAY_OF_YEAR, 1); set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 1); set(Calendar.SECOND, 0)
            }
            (ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager).set(AlarmManager.RTC, c.timeInMillis, tickIntent(ctx))
        }

        private fun open(ctx: Context, page: String, code: Int): PendingIntent = PendingIntent.getActivity(ctx, code,
            Intent(Intent.ACTION_VIEW, Uri.parse(QuickLinks.url(ctx, page)), ctx, LauncherActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

        fun build(ctx: Context, opts: Bundle?): RemoteViews {
            val v = RemoteViews(ctx.packageName, R.layout.widget_wisdom)
            val dm = ctx.resources.displayMetrics
            val wDp = opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0)?.takeIf { it > 0 } ?: 320
            val hDp = opts?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)?.takeIf { it > 0 } ?: 170
            // keep the bitmap small: RemoteViews are sent through a binder with a size limit
            val k = minOf(1f, 520f / (wDp * dm.density))
            v.setImageViewBitmap(R.id.wis_oak, oakBitmap(ctx, (wDp * dm.density * k).roundToInt().coerceAtLeast(64), (hDp * dm.density * k).roundToInt().coerceAtLeast(48)))

            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val day = Wisdom.today()
            val off = if (sp.getLong("day", -1) == day) sp.getInt("off", 0) else 0
            val w = Wisdom.pick(ctx, day, off)
            v.setTextViewText(R.id.wis_cat, Wisdom.title(w?.first))
            v.setTextViewText(R.id.wis_text, w?.second ?: "Постав ціль і йди до неї крок за кроком.")
            // a short widget shows fewer lines and hides the buttons
            val tall = hDp >= 150
            v.setInt(R.id.wis_text, "setMaxLines", if (tall) 4 else if (hDp >= 110) 1 else 2)
            v.setViewVisibility(R.id.wis_btns, if (hDp >= 110) android.view.View.VISIBLE else android.view.View.GONE)

            v.setOnClickPendingIntent(R.id.wis_root, open(ctx, "today", 41))
            v.setOnClickPendingIntent(R.id.wis_text, PendingIntent.getBroadcast(ctx, 42,
                Intent(ctx, WisdomWidgetProvider::class.java).setAction(ACTION_NEXT),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            v.setOnClickPendingIntent(R.id.wis_add, open(ctx, "new", 43))
            v.setOnClickPendingIntent(R.id.wis_voice, open(ctx, "voice", 44))
            v.setOnClickPendingIntent(R.id.wis_mood, open(ctx, "mood", 45))
            v.setOnClickPendingIntent(R.id.wis_today, open(ctx, "quick", 46))
            return v
        }

        /** The oak photo of the hour (morning / evening), toned by the season, darker at night. */
        fun oakBitmap(ctx: Context, w: Int, h: Int, cal: Calendar = Calendar.getInstance()): Bitmap {
            val hour = cal.get(Calendar.HOUR_OF_DAY)
            val morning = hour in 4..11
            val src = BitmapFactory.decodeResource(ctx.resources, if (morning) R.drawable.oak_wp_morning else R.drawable.oak_wp_evening)
            val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val c = Canvas(out)
            val s = max(w.toFloat() / src.width, h.toFloat() / src.height)
            val sw = (w / s).roundToInt(); val sh = (h / s).roundToInt()
            val sx = (src.width - sw) / 2
            val focusY = if (morning) 0.36f else 0.5f   // the crown and the trunk of the oak
            val sy = ((src.height * focusY - sh / 2f).roundToInt()).coerceIn(0, max(0, src.height - sh))
            val paint = Paint(Paint.FILTER_BITMAP_FLAG).apply { colorFilter = ColorMatrixColorFilter(seasonMatrix(cal.get(Calendar.MONTH))) }
            c.drawBitmap(src, Rect(sx, sy, sx + sw, sy + sh), Rect(0, 0, w, h), paint)
            src.recycle()
            if (hour >= 21 || hour < 5) c.drawColor(Color.argb(120, 8, 14, 38))
            return out
        }

        private fun seasonMatrix(month: Int): ColorMatrix = ColorMatrix().apply {
            when (month) {
                11, 0, 1 -> { setSaturation(0.3f); postConcat(ColorMatrix(floatArrayOf(1.05f, 0f, 0f, 0f, 14f, 0f, 1.05f, 0f, 0f, 16f, 0f, 0f, 1.1f, 0f, 22f, 0f, 0f, 0f, 1f, 0f))) }
                2 -> setSaturation(0.65f)
                3, 4 -> { setSaturation(1.15f); postConcat(ColorMatrix(floatArrayOf(0.95f, 0f, 0f, 0f, 6f, 0f, 1.06f, 0f, 0f, 8f, 0f, 0f, 0.95f, 0f, 0f, 0f, 0f, 0f, 1f, 0f))) }
                8 -> postConcat(ColorMatrix(floatArrayOf(1.08f, 0.05f, 0f, 0f, 6f, 0f, 1f, 0f, 0f, 0f, 0f, 0f, 0.86f, 0f, 0f, 0f, 0f, 0f, 1f, 0f)))
                9 -> postConcat(ColorMatrix(floatArrayOf(1.18f, 0.18f, 0f, 0f, 10f, 0.05f, 0.92f, 0f, 0f, 0f, 0f, 0f, 0.7f, 0f, 0f, 0f, 0f, 0f, 1f, 0f)))
                10 -> { setSaturation(0.6f); postConcat(ColorMatrix(floatArrayOf(1.08f, 0.06f, 0f, 0f, 4f, 0f, 0.98f, 0f, 0f, 0f, 0f, 0f, 0.86f, 0f, 0f, 0f, 0f, 0f, 1f, 0f))) }
                else -> {}
            }
        }
    }
}

/** Порт вибору «Мудрості дня» з app.js (wisPick, розділ «Усе»): той самий порядок і та сама порада на дату. */
object Wisdom {
    private var cache: Map<String, List<String>>? = null
    private val CATS = listOf("wise", "money", "family")

    fun title(cat: String?) = when (cat) { "money" -> "Фінансова порада"; "family" -> "Родина"; else -> "Мудрість дня" }

    /** Days since 1970-01-01 of today's local date (as Date.parse(today + 'T00:00:00Z') / 864e5 in the web app). */
    fun today(c: Calendar = Calendar.getInstance()): Long {
        val u = Calendar.getInstance(TimeZone.getTimeZone("UTC")).apply { clear(); set(c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH)) }
        return u.timeInMillis / 86_400_000L
    }

    fun load(ctx: Context): Map<String, List<String>> {
        cache?.let { return it }
        val js = try { ctx.assets.open("wisdom.js").bufferedReader().use { it.readText() } } catch (e: Exception) { "" }
        val str = Regex("""'((?:[^'\\]|\\.)*)'""")
        val m = CATS.associateWith { k ->
            val block = Regex("""\b$k:\s*\[(.*?)\n\s*]""", RegexOption.DOT_MATCHES_ALL).find(js)?.groupValues?.get(1) ?: ""
            str.findAll(block).map { it.groupValues[1].replace("\\'", "'").replace("\\\\", "\\") }.toList()
        }
        cache = m
        return m
    }

    private fun hash(s: String): Long {
        var h = 2166136261L.toInt()
        for (ch in s) { h = h xor ch.code; h *= 16777619 }
        return h.toLong() and 0xffffffffL
    }

    fun pick(ctx: Context, day: Long, off: Int): Pair<String, String>? {
        val w = load(ctx)
        val pool = CATS.flatMap { k -> (w[k] ?: emptyList()).indices.map { k to it } }
        val n = pool.size.toLong(); if (n == 0L) return null
        val k = day + off
        val cycle = k.floorDiv(n)
        val order = pool.mapIndexed { i, p -> hash("all$cycle:$i") to p }.sortedBy { it.first }
        val (c, i) = order[k.mod(n).toInt()].second
        return c to w.getValue(c)[i]
    }
}
