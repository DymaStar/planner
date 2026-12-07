package io.github.dymastar.planner

import android.content.Context
import android.graphics.*
import java.util.Calendar
import java.util.TimeZone
import kotlin.math.*
import kotlin.random.Random

/**
 * Draws the oak scene: a photo of the oak (morning or evening by the time of day), gently swaying crown,
 * sun rays, seasonal particles (snow, petals, dust, falling leaves, fireflies, stars) and a clock with the date.
 * Used both by the live wallpaper engine and by the preview in the settings screen.
 */
class OakScene(private val ctx: Context) {
    var prefs: OakPrefs = OakPrefs.load(ctx)
        set(v) { field = v; clock.style = v.style; layoutDirty = true }
    /** For previews/screenshots: force hour of day (0..24) and month (1..12). */
    var demoHour: Float? = null
    var demoMonth: Int? = null
    /** Home-screen scroll position 0..1 (parallax). */
    var xOffset = 0.5f
    /** Space taken by the status bar, px. */
    var topInset = 0

    private var w = 1
    private var h = 1
    private val density = ctx.resources.displayMetrics.density
    private val rnd = Random(7)

    private class Photo(val bmp: Bitmap, val focusX: Float, val sunX: Float, val sunY: Float, val crown: Float, val frac: Float) {
        val sky: Int
        init {
            // sky colour = average of the top-left corner (both photos have sky there)
            var r = 0; var g = 0; var b = 0; var n = 0
            val bw = max(1, bmp.width / 12); val bh = max(1, bmp.height / 14)
            for (x in 0 until bw step 2) for (y in 0 until bh step 2) { val c = bmp.getPixel(x, y); r += Color.red(c); g += Color.green(c); b += Color.blue(c); n++ }
            sky = Color.rgb(r / n, g / n, b / n)
        }
    }

    private val morning: Photo
    private val evening: Photo
    init {
        val o = BitmapFactory.Options().apply { inScaled = false }
        morning = Photo(BitmapFactory.decodeResource(ctx.resources, R.drawable.oak_wp_morning, o), 0.505f, 0.545f, 0.41f, 0.6f, 1f)
        evening = Photo(BitmapFactory.decodeResource(ctx.resources, R.drawable.oak_wp_evening, o), 0.5f, 0.59f, 0.70f, 0.72f, 0.56f)
    }

    private val clock = ClockFace(ctx)

    // ---- reusable drawing objects (nothing is allocated per frame) ----
    private val photoPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bmpPaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val skyPaint = Paint()
    private val fadePaint = Paint()
    private val leafPath = Path()
    private val moonPath = Path()
    private val glow: Bitmap = makeGlow()
    private val ray: Bitmap = makeRay()
    private val src = Rect()
    private val dst = RectF()

    private val MW = 12
    private val MH = 16
    private val verts = FloatArray((MW + 1) * (MH + 1) * 2)

    private var layoutDirty = true
    private var curPhoto: Photo? = null
    private var prevPhoto: Photo? = null
    private var switchAt = 0L
    private var curSeason = -1
    private var startMs = System.currentTimeMillis()
    private var lastMs = 0L
    private var gust = 0f

    // particles
    private enum class Kind { SNOW, PETAL, MOTE, LEAF, FIREFLY }
    private class P { var x = 0f; var y = 0f; var vx = 0f; var vy = 0f; var r = 0f; var rot = 0f; var vr = 0f; var ph = 0f; var color = 0; var kind = Kind.SNOW }
    private val parts = Array(70) { P() }
    private var partCount = 0
    private val stars = FloatArray(60 * 3)

    fun setSize(width: Int, height: Int) {
        w = max(1, width); h = max(1, height); layoutDirty = true
        for (i in 0 until 60) { stars[i * 3] = rnd.nextFloat(); stars[i * 3 + 1] = rnd.nextFloat(); stars[i * 3 + 2] = rnd.nextFloat() * 6.28f }
        curSeason = -1
    }

    fun gust() { gust = 1f }

    fun release() { clock.release() }

    // ------------------------------------------------------------------ time model
    private val cal: Calendar = Calendar.getInstance()

    /** 0 winter, 1 spring, 2 summer, 3 autumn */
    private fun season(month: Int): Int = when (prefs.season) {
        "winter" -> 0; "spring" -> 1; "summer" -> 2; "autumn" -> 3
        else -> when (month) { 12, 1, 2 -> 0; 3, 4, 5 -> 1; 6, 7, 8 -> 2; else -> 3 }
    }

    /** Sunrise and sunset in local hours (latitude of Kyiv, good enough for Ukraine). */
    private fun sunTimes(c: Calendar): Pair<Float, Float> {
        val n = c.get(Calendar.DAY_OF_YEAR)
        val decl = Math.toRadians(23.44 * sin(2 * PI * (284 + n) / 365.0))
        val lat = Math.toRadians(50.4)
        val cosH = (-tan(lat) * tan(decl)).coerceIn(-1.0, 1.0)
        val half = Math.toDegrees(acos(cosH)) / 15.0
        val dst = if (TimeZone.getDefault().inDaylightTime(c.time)) 1.0 else 0.0
        val noon = 12.0 + dst - 0.05
        return Pair((noon - half).toFloat(), (noon + half).toFloat())
    }

    private fun smooth(a: Float, b: Float, x: Float): Float { val t = ((x - a) / (b - a)).coerceIn(0f, 1f); return t * t * (3 - 2 * t) }

    // ------------------------------------------------------------------ frame
    fun draw(c: Canvas, now: Long = System.currentTimeMillis(), animate: Boolean = true) {
        val dt = if (lastMs == 0L) 0.033f else ((now - lastMs) / 1000f).coerceIn(0f, 0.25f)
        lastMs = now
        val t = (now - startMs) / 1000f

        cal.timeInMillis = now
        demoMonth?.let { cal.set(Calendar.MONTH, it - 1); cal.set(Calendar.DAY_OF_MONTH, 15) }
        demoHour?.let { cal.set(Calendar.HOUR_OF_DAY, it.toInt()); cal.set(Calendar.MINUTE, ((it % 1f) * 60).toInt()) }
        val hour = cal.get(Calendar.HOUR_OF_DAY) + cal.get(Calendar.MINUTE) / 60f + cal.get(Calendar.SECOND) / 3600f
        val season = season(cal.get(Calendar.MONTH) + 1)
        val (sr, ss) = sunTimes(cal)

        // darkness 0 (day) .. 1 (night)
        val dark = if (hour < 12) 1f - smooth(sr - 1f, sr + 0.4f, hour) else smooth(ss - 0.4f, ss + 1f, hour)
        val photo = if (hour >= ss - 2.5f || hour < sr - 0.8f) evening else morning
        if (photo !== curPhoto) { prevPhoto = curPhoto; curPhoto = photo; switchAt = now; layoutDirty = true }
        if (season != curSeason) { curSeason = season; applySeasonFilter(season); seedParticles(season, dark) }
        if (layoutDirty) { clock.layout(w, h, topInset, prefs); layoutDirty = false }

        gust *= exp(-dt * 1.2f)
        val sway = if (animate) (3.2f * density) * (1f + 3.5f * gust) else 0f

        // 1) sky, photo (cross-fade on switch)
        val fade = ((now - switchAt) / 2500f).coerceIn(0f, 1f)
        val prev = prevPhoto
        if (prev != null && fade < 1f) {
            drawPhoto(c, prev, t, sway, 255)
            drawPhoto(c, photo, t, sway, (fade * 255).toInt())
        } else drawPhoto(c, photo, t, sway, 255)

        val geo = geometry(photo)
        val sunPx = geo.left + photo.sunX * geo.width()
        val sunPy = geo.top + photo.sunY * geo.height()

        // 2) light: warm haze near sunrise/sunset, rays, sun glow
        val nearSun = max(1f - abs(hour - sr) / 1.5f, 1f - abs(hour - ss) / 1.5f).coerceIn(0f, 1f)
        if (nearSun > 0f && dark < 1f) { fill.color = Color.argb((nearSun * (1 - dark) * 46).toInt(), 255, 140, 50); c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), fill) }
        val rays = (1f - dark) * (0.45f + 0.5f * nearSun) * (if (season == 0) 0.6f else 1f)
        if (rays > 0.02f) drawRays(c, sunPx, sunPy, t, rays, animate)

        // 3) night
        if (dark > 0f) {
            fill.color = Color.argb((dark * 168).toInt(), 8, 14, 38); c.drawRect(0f, 0f, w.toFloat(), h.toFloat(), fill)
            drawStars(c, geo.top + geo.height() * 0.12f, t, dark)
            drawMoon(c, geo.top, dark)
        }

        // 4) particles
        if (animate) stepParticles(dt, t, dark, season)
        drawParticles(c, t, dark, sunPx, sunPy)

        // 5) clock + date
        clock.draw(c, cal, now, dark)
    }

    private val geoRect = RectF()
    private fun geometry(p: Photo): RectF {
        val bw = p.bmp.width.toFloat(); val bh = p.bmp.height.toFloat()
        val scale = max(w / bw, h * p.frac / bh)
        val dw = bw * scale; val dh = bh * scale
        val spare = dw - w
        var left = w / 2f - p.focusX * dw
        left += (0.5f - xOffset) * min(spare, w * 0.5f) * 0.6f
        left = left.coerceIn(w - dw, 0f)
        geoRect.set(left, h - dh, left + dw, h.toFloat())
        return geoRect
    }

    private fun drawPhoto(c: Canvas, p: Photo, t: Float, sway: Float, alpha: Int) {
        val g = geometry(p)
        // sky behind / above the photo
        if (alpha == 255) {
            val top = g.top
            val skyTop = blend(p.sky, Color.rgb(12, 24, 60), 0.45f)
            skyPaint.shader = LinearGradient(0f, 0f, 0f, max(top, 1f) + 2, skyTop, p.sky, Shader.TileMode.CLAMP)
            c.drawRect(0f, 0f, w.toFloat(), top + 4 * density, skyPaint)
            if (top <= 0f) { skyPaint.shader = null; skyPaint.color = p.sky; c.drawRect(0f, 0f, w.toFloat(), 8 * density, skyPaint) }
        }
        // mesh: vertices in the crown move with the wind; trunk and ground stay still
        var i = 0
        for (yy in 0..MH) {
            val v = yy / MH.toFloat()
            val wgt = ((p.crown - v) / p.crown).coerceIn(0f, 1f).pow(1.1f)
            for (xx in 0..MW) {
                val u = xx / MW.toFloat()
                val edge = if (xx == 0 || xx == MW) 0f else 1f
                val dx = sway * wgt * edge * (0.65f * sin(t * 1.25f + v * 3.1f + u * 2.3f) + 0.35f * sin(t * 2.9f + u * 6.1f + v * 1.7f))
                val dy = sway * 0.35f * wgt * (if (yy == 0) 0f else 1f) * sin(t * 1.9f + u * 4.3f)
                verts[i++] = g.left + u * g.width() + dx
                verts[i++] = g.top + v * g.height() + dy
            }
        }
        photoPaint.alpha = alpha
        c.drawBitmapMesh(p.bmp, MW, MH, verts, 0, null, 0, photoPaint)
        // soft fade of the photo's top edge into the sky
        if (g.top > 0f && alpha == 255) {
            val fh = g.height() * 0.22f
            fadePaint.shader = LinearGradient(0f, g.top - 2, 0f, g.top + fh, p.sky, p.sky and 0x00FFFFFF, Shader.TileMode.CLAMP)
            c.drawRect(0f, g.top - 2, w.toFloat(), g.top + fh, fadePaint)
        }
    }

    private fun applySeasonFilter(season: Int) {
        val m = ColorMatrix()
        when (season) {
            0 -> { m.setSaturation(0.45f); m.postConcat(ColorMatrix(floatArrayOf(0.97f, 0f, 0f, 0f, 14f, 0f, 1f, 0f, 0f, 18f, 0f, 0f, 1.08f, 0f, 28f, 0f, 0f, 0f, 1f, 0f))) }
            1 -> { m.setSaturation(1.12f); m.postConcat(ColorMatrix(floatArrayOf(1f, 0f, 0f, 0f, 4f, 0f, 1.04f, 0f, 0f, 6f, 0f, 0f, 1f, 0f, 2f, 0f, 0f, 0f, 1f, 0f))) }
            2 -> m.setSaturation(1.05f)
            else -> m.set(floatArrayOf(0.88f, 0.42f, 0f, 0f, 0f, 0.05f, 0.80f, 0f, 0f, 0f, 0f, 0f, 0.78f, 0f, 0f, 0f, 0f, 0f, 1f, 0f))
        }
        photoPaint.colorFilter = ColorMatrixColorFilter(m)
    }

    private fun drawRays(c: Canvas, sx: Float, sy: Float, t: Float, k: Float, animate: Boolean) {
        val len = h * 0.95f
        for (i in 0 until 7) {
            val base = -55f + i * 18f + 6f * sin(i * 1.7f)
            val ang = base + (if (animate) 2.5f * sin(t * 0.13f + i) else 0f)
            val a = k * (0.55f + 0.45f * sin(t * (0.21f + i * 0.04f) + i * 2.1f).let { if (animate) it else 0.5f })
            bmpPaint.alpha = (a * 120).toInt().coerceIn(0, 255)
            c.save()
            c.rotate(ang, sx, sy)
            val wd = len * (0.09f + 0.05f * ((i * 37) % 5) / 5f)
            dst.set(sx - wd / 2, sy, sx + wd / 2, sy + len)
            c.drawBitmap(ray, null, dst, bmpPaint)
            c.restore()
        }
        val gr = w * (0.30f + 0.04f * sin(t * 0.7f))
        bmpPaint.alpha = (k * 200).toInt().coerceIn(0, 255)
        dst.set(sx - gr, sy - gr, sx + gr, sy + gr)
        c.drawBitmap(glow, null, dst, bmpPaint)
        bmpPaint.alpha = 255
    }

    private fun drawStars(c: Canvas, maxY: Float, t: Float, dark: Float) {
        for (i in 0 until 60) {
            val y = stars[i * 3 + 1] * maxY
            if (y < topInset) continue
            val tw = 0.55f + 0.45f * sin(t * (0.8f + (i % 5) * 0.3f) + stars[i * 3 + 2])
            fill.color = Color.argb((dark * tw * 230).toInt(), 255, 250, 230)
            c.drawCircle(stars[i * 3] * w, y, density * (0.7f + (i % 3) * 0.45f), fill)
        }
    }

    private fun drawMoon(c: Canvas, photoTop: Float, dark: Float) {
        if (photoTop < h * 0.2f) return
        val r = w * 0.045f
        val cx = w * 0.84f; val cy = max(topInset + r * 3f, photoTop * 0.62f)
        bmpPaint.alpha = (dark * 140).toInt(); dst.set(cx - r * 4, cy - r * 4, cx + r * 4, cy + r * 4); c.drawBitmap(glow, null, dst, bmpPaint); bmpPaint.alpha = 255
        moonPath.reset(); moonPath.addCircle(cx, cy, r, Path.Direction.CW)
        val cut = Path(); cut.addCircle(cx + r * 0.45f, cy - r * 0.2f, r * 0.9f, Path.Direction.CW)
        moonPath.op(cut, Path.Op.DIFFERENCE)
        fill.color = Color.argb((dark * 240).toInt(), 255, 244, 210)
        c.drawPath(moonPath, fill)
    }

    // ------------------------------------------------------------------ particles
    private fun seedParticles(season: Int, dark: Float) {
        partCount = when (season) { 0 -> 70; 1 -> 22; 2 -> 26; else -> 20 }
        for (i in 0 until partCount) spawn(parts[i], season, true, i)
    }

    private fun spawn(p: P, season: Int, anywhere: Boolean, i: Int) {
        val d = density
        p.ph = rnd.nextFloat() * 6.28f
        p.rot = rnd.nextFloat() * 360f
        p.vr = (rnd.nextFloat() - 0.5f) * 160f
        val firefly = (season == 2 && i % 2 == 0) || (season == 1 && i % 3 == 0) || (season == 3 && i % 4 == 0)
        when {
            season == 0 -> { p.kind = Kind.SNOW; p.r = d * (1.2f + rnd.nextFloat() * 2.8f); p.vy = d * (22f + p.r / d * 14f); p.vx = d * (rnd.nextFloat() - 0.5f) * 10f }
            firefly && i >= 0 -> { p.kind = Kind.FIREFLY; p.r = d * (9f + rnd.nextFloat() * 8f); p.vx = d * (rnd.nextFloat() - 0.5f) * 18f; p.vy = d * (rnd.nextFloat() - 0.5f) * 10f }
            season == 1 -> { p.kind = Kind.PETAL; p.r = d * (2.5f + rnd.nextFloat() * 2f); p.vy = d * (18f + rnd.nextFloat() * 16f); p.vx = d * (8f + rnd.nextFloat() * 12f); p.color = if (rnd.nextBoolean()) Color.rgb(255, 228, 236) else Color.rgb(255, 244, 248) }
            season == 2 -> { p.kind = Kind.MOTE; p.r = d * (0.9f + rnd.nextFloat() * 1.6f); p.vy = -d * (2f + rnd.nextFloat() * 5f); p.vx = d * (rnd.nextFloat() - 0.5f) * 6f }
            else -> { p.kind = Kind.LEAF; p.r = d * (5f + rnd.nextFloat() * 4f); p.vy = d * (28f + rnd.nextFloat() * 26f); p.vx = d * (rnd.nextFloat() - 0.3f) * 14f
                p.color = intArrayOf(Color.rgb(214, 132, 38), Color.rgb(233, 178, 52), Color.rgb(166, 78, 30), Color.rgb(190, 120, 40))[rnd.nextInt(4)] }
        }
        when (p.kind) {
            Kind.FIREFLY -> { p.x = rnd.nextFloat() * w; p.y = h * (0.5f + rnd.nextFloat() * 0.45f) }
            Kind.MOTE -> { p.x = rnd.nextFloat() * w; p.y = h * (0.25f + rnd.nextFloat() * 0.6f) }
            else -> { p.x = rnd.nextFloat() * w * 1.1f - w * 0.05f; p.y = if (anywhere) rnd.nextFloat() * h else -p.r * 3 - rnd.nextFloat() * h * 0.2f
                if (p.kind == Kind.LEAF || p.kind == Kind.PETAL) { p.x = w * (0.1f + rnd.nextFloat() * 0.8f); if (!anywhere) p.y = h * (0.15f + rnd.nextFloat() * 0.3f) } }
        }
    }

    private fun stepParticles(dt: Float, t: Float, dark: Float, season: Int) {
        val windX = gust * 90f * density
        for (i in 0 until partCount) {
            val p = parts[i]
            when (p.kind) {
                Kind.FIREFLY -> {
                    p.vx += (rnd.nextFloat() - 0.5f) * 40f * density * dt; p.vy += (rnd.nextFloat() - 0.5f) * 30f * density * dt
                    p.vx = p.vx.coerceIn(-22f * density, 22f * density); p.vy = p.vy.coerceIn(-14f * density, 14f * density)
                    p.x += (p.vx + windX * 0.3f) * dt; p.y += p.vy * dt
                    if (p.x < -20 || p.x > w + 20 || p.y < h * 0.4f || p.y > h) spawn(p, season, true, i)
                }
                Kind.MOTE -> {
                    p.x += (p.vx + sin(t * 0.6f + p.ph) * 4f * density + windX * 0.4f) * dt; p.y += p.vy * dt
                    if (p.y < h * 0.15f || p.x < -10 || p.x > w + 10) spawn(p, season, true, i)
                }
                else -> {
                    val swing = if (p.kind == Kind.SNOW) 12f else 34f
                    p.x += (p.vx + sin(t * (if (p.kind == Kind.SNOW) 0.9f else 1.6f) + p.ph) * swing * density + windX) * dt
                    p.y += p.vy * dt * (1f + gust)
                    p.rot += p.vr * dt
                    if (p.y > h + p.r * 4 || p.x > w + 40 || p.x < -40) spawn(p, season, false, i)
                }
            }
        }
    }

    private fun drawParticles(c: Canvas, t: Float, dark: Float, sx: Float, sy: Float) {
        val day = 1f - dark
        for (i in 0 until partCount) {
            val p = parts[i]
            when (p.kind) {
                Kind.SNOW -> { fill.color = Color.argb(200 - (dark * 40).toInt(), 255, 255, 255); c.drawCircle(p.x, p.y, p.r, fill) }
                Kind.PETAL -> { if (day < 0.15f) continue; fill.color = p.color; fill.alpha = (day * 230).toInt()
                    c.save(); c.rotate(p.rot, p.x, p.y); c.scale(1f, 0.55f + 0.4f * sin(t * 3f + p.ph), p.x, p.y); c.drawOval(p.x - p.r, p.y - p.r * 0.6f, p.x + p.r, p.y + p.r * 0.6f, fill); c.restore() }
                Kind.MOTE -> { if (day < 0.2f) continue
                    val near = (1f - hypot(p.x - sx, p.y - sy) / (w * 0.9f)).coerceIn(0.15f, 1f)
                    fill.color = Color.argb((day * near * (150 + 90 * sin(t * 2f + p.ph))).toInt().coerceIn(0, 255), 255, 236, 170); c.drawCircle(p.x, p.y, p.r, fill) }
                Kind.LEAF -> { fill.color = p.color; if (dark > 0f) fill.color = blend(p.color, Color.rgb(20, 24, 40), dark * 0.6f)
                    c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(p.r, p.r * (0.5f + 0.5f * abs(sin(t * 2.2f + p.ph)))); c.drawPath(leaf(), fill); c.restore() }
                Kind.FIREFLY -> { if (dark < 0.35f) continue
                    val blink = (0.5f + 0.5f * sin(t * (1.3f + (i % 4) * 0.35f) + p.ph)).pow(3f)
                    bmpPaint.colorFilter = fireflyTint
                    bmpPaint.alpha = (dark * blink * 255).toInt().coerceIn(0, 255)
                    dst.set(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r); c.drawBitmap(glow, null, dst, bmpPaint)
                    bmpPaint.colorFilter = null; bmpPaint.alpha = 255 }
            }
        }
    }

    private val fireflyTint = PorterDuffColorFilter(Color.rgb(214, 255, 120), PorterDuff.Mode.MULTIPLY)

    /** Unit-size oak leaf (lobed). */
    private fun leaf(): Path {
        if (!leafPath.isEmpty) return leafPath
        val p = leafPath
        p.moveTo(0f, -1.2f)
        p.cubicTo(0.35f, -1.0f, 0.15f, -0.7f, 0.45f, -0.55f); p.cubicTo(0.7f, -0.45f, 0.3f, -0.2f, 0.5f, 0f)
        p.cubicTo(0.75f, 0.15f, 0.35f, 0.35f, 0.4f, 0.55f); p.cubicTo(0.45f, 0.8f, 0.1f, 0.8f, 0.05f, 1.2f)
        p.lineTo(-0.05f, 1.2f)
        p.cubicTo(-0.1f, 0.8f, -0.45f, 0.8f, -0.4f, 0.55f); p.cubicTo(-0.35f, 0.35f, -0.75f, 0.15f, -0.5f, 0f)
        p.cubicTo(-0.3f, -0.2f, -0.7f, -0.45f, -0.45f, -0.55f); p.cubicTo(-0.15f, -0.7f, -0.35f, -1.0f, 0f, -1.2f)
        p.close()
        return p
    }

    private fun makeGlow(): Bitmap {
        val s = 128
        val b = Bitmap.createBitmap(s, s, Bitmap.Config.ARGB_8888)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.shader = RadialGradient(s / 2f, s / 2f, s / 2f, intArrayOf(0xFFFFF4D6.toInt(), 0x88FFE7A8.toInt(), 0x22FFD98A, 0x00FFD98A), floatArrayOf(0f, 0.18f, 0.5f, 1f), Shader.TileMode.CLAMP)
        Canvas(b).drawCircle(s / 2f, s / 2f, s / 2f, p)
        return b
    }

    private fun makeRay(): Bitmap {
        val bw = 64; val bh = 256
        val b = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
        val cv = Canvas(b)
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        // soft horizontal profile x lengthwise fade
        val path = Path().apply { moveTo(bw / 2f - 2, 0f); lineTo(bw / 2f + 2, 0f); lineTo(bw.toFloat(), bh.toFloat()); lineTo(0f, bh.toFloat()); close() }
        p.shader = LinearGradient(0f, 0f, 0f, bh.toFloat(), intArrayOf(0xCCFFF0C8.toInt(), 0x55FFE6A8, 0x00FFE0A0), floatArrayOf(0f, 0.45f, 1f), Shader.TileMode.CLAMP)
        cv.drawPath(path, p)
        // soften the long edges
        val e = Paint(Paint.ANTI_ALIAS_FLAG); e.xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        e.shader = LinearGradient(0f, 0f, bw.toFloat(), 0f, intArrayOf(0x00000000, 0xFF000000.toInt(), 0xFF000000.toInt(), 0x00000000), floatArrayOf(0f, 0.35f, 0.65f, 1f), Shader.TileMode.CLAMP)
        cv.drawRect(0f, 0f, bw.toFloat(), bh.toFloat(), e)
        return b
    }

    companion object {
        fun blend(a: Int, b: Int, k: Float): Int {
            val q = k.coerceIn(0f, 1f)
            return Color.rgb(
                (Color.red(a) + (Color.red(b) - Color.red(a)) * q).toInt(),
                (Color.green(a) + (Color.green(b) - Color.green(a)) * q).toInt(),
                (Color.blue(a) + (Color.blue(b) - Color.blue(a)) * q).toInt())
        }
    }
}
