package io.github.dymastar.planner

import android.app.Activity
import android.app.WallpaperManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.WindowManager
import android.widget.*

/**
 * Settings of the live wallpaper with a live miniature preview, and the button that opens the system
 * "set live wallpaper" screen. Opened from the wallpaper picker, the launcher shortcut, or planner://wallpaper
 * (the web app's menu links there).
 */
class WallpaperSettingsActivity : Activity() {
    private val INK = Color.rgb(0x2A, 0x1A, 0x0E)
    private val PAPER = Color.rgb(0xEF, 0xE4, 0xCB)
    private val ACCENT = Color.rgb(0x7A, 0x4E, 0x1E)
    private lateinit var preview: OakPreviewView
    private lateinit var setBtn: Button
    // kept in a field: SharedPreferences holds listeners weakly
    private val prefListener = android.content.SharedPreferences.OnSharedPreferenceChangeListener { _, _ -> preview.scene.prefs = OakPrefs.load(this) }

    override fun onDestroy() { OakPrefs.sp(this).unregisterOnSharedPreferenceChangeListener(prefListener); super.onDestroy() }

    private fun dp(v: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = INK
        window.navigationBarColor = PAPER
        // Screenshot/demo mode for CI: full-screen scene with a forced time of day and month.
        if (intent.hasExtra("demo_hour")) { demo(); return }
        // Screenshot mode for CI: the «Мудрість дня» widget in two sizes, rendered from the same RemoteViews.
        if (intent.hasExtra("demo_widget")) { demoWidget(); return }

        val dm = resources.displayMetrics
        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(PAPER); setPadding(dp(18f), dp(14f), dp(18f), dp(24f)) }
        root.addView(TextView(this).apply { text = "Жива заставка «Дуб»"; textSize = 24f; typeface = Typeface.SERIF; setTextColor(INK); setTypeface(Typeface.SERIF, Typeface.BOLD) })
        root.addView(TextView(this).apply { text = "Фото дуба змінюється вранці й увечері, листя хитається, сніг узимку, листопад восени, світлячки вночі. Торкнись заставки, щоб пройшов вітер."; textSize = 14f; setTextColor(ACCENT); setPadding(0, dp(4f), 0, dp(12f)) })

        val pw = (dm.widthPixels * 0.56f).toInt()
        val ph = (pw * dm.heightPixels.toFloat() / dm.widthPixels).toInt()
        preview = OakPreviewView(this)
        val frame = FrameLayout(this)
        frame.addView(preview, FrameLayout.LayoutParams(pw, ph, Gravity.CENTER_HORIZONTAL))
        preview.outlineProvider = object : ViewOutlineProvider() { override fun getOutline(v: View, o: Outline) { o.setRoundRect(0, 0, v.width, v.height, dp(18f).toFloat()) } }
        preview.clipToOutline = true
        preview.elevation = dp(6f).toFloat()
        preview.setOnClickListener { preview.scene.gust() }
        root.addView(frame, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ph + dp(12f)))

        setBtn = Button(this).apply {
            textSize = 17f; setTextColor(PAPER); isAllCaps = false
            background = GradientDrawable().apply { setColor(INK); cornerRadius = dp(14f).toFloat() }
            setOnClickListener { openPicker(this@WallpaperSettingsActivity) }
        }
        root.addView(setBtn, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(54f)).apply { topMargin = dp(10f); bottomMargin = dp(8f) })

        val sp = OakPrefs.sp(this)
        choice(root, "Годинник", "style", OakPrefs.STYLE_ANTIQUE, listOf(OakPrefs.STYLE_ANTIQUE to "Старовинний", OakPrefs.STYLE_OWL to "Сова", OakPrefs.STYLE_DIGITAL to "Цифри"))
        choice(root, "Розмір", "size", "m", listOf("s" to "Малий", "m" to "Середній", "l" to "Великий"))
        choice(root, "Де годинник", "position", "top", listOf("top" to "Вгорі", "center" to "По центру"))
        choice(root, "Анімація", "anim", "full", listOf("full" to "Повна", "calm" to "Спокійна", "off" to "Без руху"))
        choice(root, "Пора року", "season", "auto", listOf("auto" to "За датою", "winter" to "Зима", "spring" to "Весна", "summer" to "Літо", "autumn" to "Осінь"))
        toggle(root, "Секундна стрілка", "seconds")
        toggle(root, "Дата під годинником", "date")
        root.addView(TextView(this).apply {
            text = "Економія батареї: заставка малює кадри лише тоді, коли її видно (не більше 30 за секунду), і зупиняється, щойно відкрито застосунок чи вимкнено екран. «Спокійна» — 15 кадрів, «Без руху» — оновлення раз на секунду або хвилину. У режимі енергозбереження анімація вимикається сама."
            textSize = 13f; setTextColor(ACCENT); setPadding(0, dp(14f), 0, dp(8f))
        })
        root.addView(Button(this).apply {
            text = "Відкрити Планувальник"; isAllCaps = false; setTextColor(INK)
            background = GradientDrawable().apply { setColor(Color.TRANSPARENT); setStroke(dp(1.5f), INK); cornerRadius = dp(14f).toFloat() }
            setOnClickListener { packageManager.getLaunchIntentForPackage(packageName)?.let { startActivity(it) }; finish() }
        }, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(50f)).apply { topMargin = dp(6f) })
        sp.registerOnSharedPreferenceChangeListener(prefListener)
        setContentView(ScrollView(this).apply { addView(root); setBackgroundColor(PAPER) })
    }

    override fun onResume() {
        super.onResume()
        if (::setBtn.isInitialized) setBtn.text = if (isOurs(this)) "Заставку встановлено · змінити" else "Встановити живу заставку"
    }

    private fun demo() {
        window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
        val v = OakPreviewView(this, fullSize = true)
        v.scene.demoHour = intent.getFloatExtra("demo_hour", 9f)
        if (intent.hasExtra("demo_month")) v.scene.demoMonth = intent.getIntExtra("demo_month", 6)
        intent.getStringExtra("demo_style")?.let { st -> v.scene.prefs = OakPrefs.load(this).copy(style = st) }
        setContentView(v)
    }

    private fun demoWidget() {
        val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; gravity = Gravity.CENTER; setBackgroundColor(Color.rgb(0x2E, 0x3B, 0x4A)) }
        for ((w, h) in listOf(360 to 180, 360 to 110, 250 to 80)) {
            val opts = Bundle().apply { putInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, w); putInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, h) }
            val v = WisdomWidgetProvider.build(this, opts).apply(this, col)
            col.addView(v, LinearLayout.LayoutParams(dp(w.toFloat()), dp(h.toFloat())).apply { bottomMargin = dp(18f) })
        }
        setContentView(col)
    }

    private fun section(root: LinearLayout, title: String) {
        root.addView(TextView(this).apply { text = title; textSize = 15f; setTextColor(INK); setTypeface(Typeface.SERIF, Typeface.BOLD); setPadding(0, dp(12f), 0, dp(4f)) })
    }

    private fun choice(root: LinearLayout, title: String, key: String, def: String, opts: List<Pair<String, String>>) {
        section(root, title)
        val sp = OakPrefs.sp(this)
        val cur = sp.getString(key, def)
        val row = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val btns = ArrayList<TextView>()
        fun paint() = btns.forEachIndexed { i, b ->
            val on = sp.getString(key, def) == opts[i].first
            b.setTextColor(if (on) PAPER else INK)
            b.background = GradientDrawable().apply { setColor(if (on) INK else Color.TRANSPARENT); setStroke(dp(1f), if (on) INK else ACCENT); cornerRadius = dp(18f).toFloat() }
        }
        opts.forEach { (k, label) ->
            val b = TextView(this).apply {
                text = label; textSize = 14f; gravity = Gravity.CENTER; setPadding(dp(12f), dp(8f), dp(12f), dp(8f))
                setOnClickListener { sp.edit().putString(key, k).apply(); paint() }
            }
            btns.add(b)
            row.addView(b, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply { rightMargin = dp(6f) })
        }
        paint()
        if (cur == null) sp.edit().putString(key, def).apply()
        root.addView(HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row) })
    }

    private fun toggle(root: LinearLayout, title: String, key: String) {
        val sp = OakPrefs.sp(this)
        root.addView(Switch(this).apply {
            text = title; textSize = 15f; setTextColor(INK); isChecked = sp.getBoolean(key, true)
            setPadding(0, dp(10f), 0, dp(4f))
            setOnCheckedChangeListener { _, v -> sp.edit().putBoolean(key, v).apply() }
        })
    }

    companion object {
        fun isOurs(ctx: Context): Boolean = try {
            WallpaperManager.getInstance(ctx).wallpaperInfo?.packageName == ctx.packageName
        } catch (_: Exception) { false }

        /** Opens the system preview of our live wallpaper with its "Set wallpaper" button. */
        fun openPicker(a: Activity) {
            val direct = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER)
                .putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT, ComponentName(a, OakWallpaperService::class.java))
            try { a.startActivity(direct); return } catch (_: ActivityNotFoundException) {}
            try { a.startActivity(Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER)); Toast.makeText(a, "Обери «Дуб з годинником» у списку", Toast.LENGTH_LONG).show(); return } catch (_: ActivityNotFoundException) {}
            Toast.makeText(a, "Не вдалося відкрити вибір шпалер. Довге натискання на робочому столі → Шпалери → Живі шпалери.", Toast.LENGTH_LONG).show()
        }
    }
}

/** A View that runs the same scene as the wallpaper, rendered at full-screen size and scaled down to fit. */
class OakPreviewView(ctx: Context, private val fullSize: Boolean = false) : View(ctx) {
    val scene = OakScene(ctx)
    private val sw = ctx.resources.displayMetrics.widthPixels
    private val sh = ctx.resources.displayMetrics.heightPixels
    private var attached = false

    init {
        val id = ctx.resources.getIdentifier("status_bar_height", "dimen", "android")
        scene.topInset = if (id > 0) ctx.resources.getDimensionPixelSize(id) else 0
    }

    override fun onAttachedToWindow() { super.onAttachedToWindow(); attached = true; invalidate() }
    override fun onDetachedFromWindow() { attached = false; super.onDetachedFromWindow() }

    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) {
        if (fullSize) scene.setSize(w, h) else scene.setSize(sw, sh)
    }

    override fun onDraw(c: Canvas) {
        if (fullSize) scene.draw(c) else {
            c.save(); c.scale(width / sw.toFloat(), height / sh.toFloat()); scene.draw(c); c.restore()
        }
        if (attached && windowVisibility == VISIBLE) postInvalidateDelayed(33)
    }
}
