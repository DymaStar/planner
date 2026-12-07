package io.github.dymastar.planner

import android.content.Context
import android.graphics.*
import java.util.Calendar
import kotlin.math.*

/** Clock drawn over the oak: antique dial with Roman numerals, an owl clock, or large serif digits; plus the date. */
class ClockFace(ctx: Context) {
    var style = OakPrefs.STYLE_ANTIQUE
    private val density = ctx.resources.displayMetrics.density
    private val sp = ctx.resources.displayMetrics.scaledDensity

    private var cx = 0f
    private var cy = 0f
    private var r = 0f          // antique: dial radius; owl: unit size; digital: text size
    private var dateY = 0f
    private var showSec = true
    private var showDate = true
    private var cache: Bitmap? = null
    private var cacheX = 0f
    private var cacheY = 0f

    private val serif = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
    private val serifBold = Typeface.create(Typeface.SERIF, Typeface.BOLD)
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val bmpPaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = serif; textAlign = Paint.Align.CENTER }
    private val hourHand = Path()
    private val minHand = Path()
    private val glass = Paint(Paint.ANTI_ALIAS_FLAG)
    private var lastDim = -1f
    private var capShader: Shader? = null
    private val dateBox = RectF()

    fun release() { cache?.recycle(); cache = null }

    fun layout(w: Int, h: Int, topInset: Int, prefs: OakPrefs) {
        style = prefs.style
        showSec = prefs.seconds
        showDate = prefs.date
        val k = when (prefs.size) { "s" -> 0.42f; "l" -> 0.68f; else -> 0.55f }
        val size = w * k
        val minTop = topInset + 22 * density
        val top = prefs.position != "center"
        release()
        when (style) {
            OakPrefs.STYLE_OWL -> {
                r = size * 0.6f
                cx = w / 2f
                cy = if (top) max(h * 0.2f, minTop + r * 1.0f) else h * 0.4f
                dateY = cy + r * 0.95f
                buildOwl()
            }
            OakPrefs.STYLE_DIGITAL -> {
                r = w * (k * 0.46f)
                cx = w / 2f
                cy = if (top) max(h * 0.17f, minTop + r * 0.75f) else h * 0.38f
                dateY = cy + r * 0.62f
            }
            else -> {
                r = size / 2f
                cx = w / 2f
                cy = if (top) max(h * 0.2f, minTop + r * 1.06f) else h * 0.4f
                dateY = cy + r * 1.3f
                buildAntique()
            }
        }
        lastDim = -1f
    }

    // ------------------------------------------------------------------ draw
    fun draw(c: Canvas, cal: Calendar, now: Long, dark: Float) {
        val h = cal.get(Calendar.HOUR_OF_DAY)
        val m = cal.get(Calendar.MINUTE)
        val s = cal.get(Calendar.SECOND) + (now % 1000) / 1000f
        val dim = (1f - 0.22f * dark)
        if (abs(dim - lastDim) > 0.02f) {
            lastDim = dim
            val g = (255 * dim).toInt()
            bmpPaint.colorFilter = LightingColorFilter(Color.rgb(g, g, g), 0)
        }
        when (style) {
            OakPrefs.STYLE_OWL -> drawOwl(c, h, m, s, now)
            OakPrefs.STYLE_DIGITAL -> drawDigital(c, h, m, s)
            else -> drawAntique(c, h, m, s)
        }
        if (showDate) drawDate(c, cal)
    }

    private fun drawDate(c: Canvas, cal: Calendar) {
        val str = DAYS[cal.get(Calendar.DAY_OF_WEEK) - 1] + ", " + cal.get(Calendar.DAY_OF_MONTH) + " " + MONTHS[cal.get(Calendar.MONTH)]
        text.typeface = serif
        text.textSize = max(17 * sp, if (style == OakPrefs.STYLE_DIGITAL) r * 0.2f else r * 0.15f)
        text.letterSpacing = 0.04f
        // soft dark plate so the date stays readable over bright leaves
        val tw = text.measureText(str); val ts = text.textSize
        dateBox.set(cx - tw / 2 - ts * 0.7f, dateY + ts * 0.05f, cx + tw / 2 + ts * 0.7f, dateY + ts * 1.45f)
        p.style = Paint.Style.FILL; p.shader = null; p.color = 0x4D140A04
        c.drawRoundRect(dateBox, ts * 0.7f, ts * 0.7f, p)
        text.color = 0xFFFFF6E2.toInt()
        text.setShadowLayer(6 * density, 0f, 1.5f * density, 0xEE1A0F05.toInt())
        c.drawText(str, cx, dateY + text.textSize, text)
        text.clearShadowLayer()
        text.letterSpacing = 0f
    }

    // ------------------------------------------------------------------ antique
    private fun buildAntique() {
        val d = (r * 2.4f).toInt()
        val b = Bitmap.createBitmap(d, d, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        val o = d / 2f
        cache = b; cacheX = cx - o; cacheY = cy - o
        // shadow
        p.shader = RadialGradient(o, o + r * 0.05f, r * 1.14f, intArrayOf(0x77000000, 0x55000000, 0x00000000), floatArrayOf(0f, 0.82f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(o, o + r * 0.05f, r * 1.14f, p)
        // gold bezel
        p.shader = SweepGradient(o, o, intArrayOf(0xFF8A6A2E.toInt(), 0xFFF3DC98.toInt(), 0xFFA9833D.toInt(), 0xFFFBE9B0.toInt(), 0xFF7E5F28.toInt(), 0xFFE9CB80.toInt(), 0xFF8A6A2E.toInt()), null)
        c.drawCircle(o, o, r, p)
        p.shader = RadialGradient(o, o, r * 0.94f, intArrayOf(0xFF6B4F1F.toInt(), 0xFFC9A55A.toInt()), floatArrayOf(0.9f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(o, o, r * 0.935f, p)
        // ivory face, aged edges
        p.shader = RadialGradient(o - r * 0.15f, o - r * 0.2f, r * 1.05f, intArrayOf(0xFFFCF5E3.toInt(), 0xFFF0E1BC.toInt(), 0xFFD9BF8A.toInt()), floatArrayOf(0f, 0.7f, 1f), Shader.TileMode.CLAMP)
        c.drawCircle(o, o, r * 0.89f, p)
        p.shader = null
        val ink = 0xFF2E1E10.toInt()
        // minute track: two rings with ticks between
        p.style = Paint.Style.STROKE; p.color = ink
        p.strokeWidth = r * 0.008f
        c.drawCircle(o, o, r * 0.84f, p); c.drawCircle(o, o, r * 0.775f, p)
        for (i in 0 until 60) {
            val a = Math.toRadians(i * 6.0)
            val five = i % 5 == 0
            val r1 = r * 0.775f; val r2 = r * 0.84f
            p.strokeWidth = if (five) r * 0.022f else r * 0.008f
            c.drawLine(o + (sin(a) * r1).toFloat(), o - (cos(a) * r1).toFloat(), o + (sin(a) * r2).toFloat(), o - (cos(a) * r2).toFloat(), p)
        }
        // inner ornament: thin ring, dots, rosette
        p.strokeWidth = r * 0.006f
        c.drawCircle(o, o, r * 0.44f, p)
        c.drawCircle(o, o, r * 0.41f, p)
        p.style = Paint.Style.FILL
        for (i in 0 until 48) { val a = Math.toRadians(i * 7.5); c.drawCircle(o + (sin(a) * r * 0.425f).toFloat(), o - (cos(a) * r * 0.425f).toFloat(), r * 0.0065f, p) }
        p.color = 0x552E1E10
        for (i in 0 until 12) {
            c.save(); c.rotate(i * 30f, o, o)
            c.drawOval(o - r * 0.03f, o - r * 0.34f, o + r * 0.03f, o - r * 0.2f, p)
            c.restore()
        }
        // Roman numerals, radial like old dials (IIII at four)
        text.typeface = serif; text.color = ink; text.textSize = r * 0.2f; text.letterSpacing = -0.02f
        val fm = text.fontMetrics
        val mid = -(fm.ascent + fm.descent) / 2f
        for (i in 1..12) {
            c.save(); c.rotate(i * 30f, o, o)
            c.drawText(ROMAN[i - 1], o, o - r * 0.63f + mid, text)
            c.restore()
        }
        text.letterSpacing = 0f
        text.textSize = r * 0.075f; text.typeface = Typeface.create(Typeface.SERIF, Typeface.ITALIC)
        c.drawText("Дуб · 1897", o, o + r * 0.3f, text)
        // hands (built pointing up from the centre)
        hourHand.set(breguet(r * 0.5f, r * 0.034f, r * 0.075f, r * 0.042f, 0.7f))
        minHand.set(breguet(r * 0.74f, r * 0.024f, r * 0.052f, r * 0.029f, 0.8f))
        capShader = RadialGradient(cx - r * 0.01f, cy - r * 0.01f, r * 0.05f, 0xFFF6DE9A.toInt(), 0xFF8A6A2E.toInt(), Shader.TileMode.CLAMP)
        glass.shader = LinearGradient(cx - r, cy - r, cx + r * 0.2f, cy + r * 0.2f, intArrayOf(0x40FFFFFF, 0x10FFFFFF, 0x00FFFFFF), floatArrayOf(0f, 0.5f, 1f), Shader.TileMode.CLAMP)
    }

    private fun breguet(len: Float, wid: Float, ringR: Float, holeR: Float, at: Float): Path {
        val shaft = Path().apply {
            moveTo(-wid, len * 0.2f); lineTo(wid, len * 0.2f); lineTo(wid * 0.55f, -len * at); lineTo(-wid * 0.55f, -len * at); close()
        }
        val ring = Path().apply { addCircle(0f, -len * at, ringR, Path.Direction.CW) }
        val tip = Path().apply { moveTo(-wid * 0.9f, -len * at - ringR * 0.8f); lineTo(0f, -len); lineTo(wid * 0.9f, -len * at - ringR * 0.8f); close() }
        val hole = Path().apply { addCircle(0f, -len * at, holeR, Path.Direction.CW) }
        val out = Path()
        out.op(shaft, ring, Path.Op.UNION)
        out.op(tip, Path.Op.UNION)
        out.op(hole, Path.Op.DIFFERENCE)
        return out
    }

    private fun drawHand(c: Canvas, path: Path, deg: Float, color: Int) {
        c.save(); c.translate(cx + r * 0.018f, cy + r * 0.03f); c.rotate(deg)
        p.style = Paint.Style.FILL; p.shader = null; p.color = 0x50000000
        c.drawPath(path, p)
        c.restore()
        c.save(); c.translate(cx, cy); c.rotate(deg)
        p.color = color
        c.drawPath(path, p)
        c.restore()
    }

    private fun drawAntique(c: Canvas, h: Int, m: Int, s: Float) {
        cache?.let { c.drawBitmap(it, cacheX, cacheY, bmpPaint) }
        val steel = 0xFF1B2436.toInt()
        drawHand(c, hourHand, (h % 12) * 30f + m * 0.5f + s / 120f, steel)
        drawHand(c, minHand, m * 6f + s * 0.1f, steel)
        if (showSec) {
            val a = s * 6f
            c.save(); c.translate(cx, cy); c.rotate(a)
            p.color = 0xFF8E2A1A.toInt(); p.style = Paint.Style.FILL
            c.drawRect(-r * 0.006f, -r * 0.8f, r * 0.006f, r * 0.2f, p)
            c.drawCircle(0f, r * 0.15f, r * 0.032f, p)
            c.restore()
        }
        p.shader = capShader
        c.drawCircle(cx, cy, r * 0.045f, p); p.shader = null
        p.color = 0xFF2E1E10.toInt(); c.drawCircle(cx, cy, r * 0.012f, p)
        c.drawCircle(cx, cy, r * 0.89f, glass)
    }

    // ------------------------------------------------------------------ owl
    private fun buildOwl() {
        val s = r
        val bw = (s * 1.9f).toInt(); val bh = (s * 2.0f).toInt()
        val b = Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888)
        val c = Canvas(b)
        val x = bw / 2f; val y = s * 1.1f
        cache = b; cacheX = cx - x; cacheY = cy - y
        p.style = Paint.Style.FILL
        // soft shadow behind
        p.shader = RadialGradient(x, y, s * 0.95f, intArrayOf(0x55000000, 0x00000000), null, Shader.TileMode.CLAMP)
        c.drawCircle(x, y, s * 0.95f, p)
        // branch with oak leaves
        p.shader = null; p.style = Paint.Style.STROKE; p.strokeCap = Paint.Cap.ROUND
        p.color = 0xFF4B3220.toInt(); p.strokeWidth = s * 0.09f
        val br = Path().apply { moveTo(x - s * 0.9f, y + s * 0.7f); quadTo(x, y + s * 0.74f, x + s * 0.9f, y + s * 0.62f) }
        c.drawPath(br, p)
        p.strokeWidth = s * 0.04f
        c.drawLine(x + s * 0.6f, y + s * 0.66f, x + s * 0.78f, y + s * 0.5f, p)
        p.style = Paint.Style.FILL
        oakLeaf(c, x - s * 0.78f, y + s * 0.6f, s * 0.13f, -30f, 0xFF5E7A2E.toInt())
        oakLeaf(c, x - s * 0.66f, y + s * 0.78f, s * 0.1f, 200f, 0xFF4E6A26.toInt())
        oakLeaf(c, x + s * 0.8f, y + s * 0.45f, s * 0.12f, 30f, 0xFF5E7A2E.toInt())
        // wings (behind body edge)
        p.color = 0xFF4A2E18.toInt()
        c.save(); c.rotate(12f, x - s * 0.38f, y + s * 0.15f); c.drawOval(x - s * 0.55f, y - s * 0.3f, x - s * 0.2f, y + s * 0.62f, p); c.restore()
        c.save(); c.rotate(-12f, x + s * 0.38f, y + s * 0.15f); c.drawOval(x + s * 0.2f, y - s * 0.3f, x + s * 0.55f, y + s * 0.62f, p); c.restore()
        // body and head
        p.shader = RadialGradient(x, y - s * 0.1f, s * 0.7f, 0xFFA2723F.toInt(), 0xFF5C3B1F.toInt(), Shader.TileMode.CLAMP)
        c.drawOval(x - s * 0.44f, y - s * 0.42f, x + s * 0.44f, y + s * 0.68f, p)
        p.shader = RadialGradient(x, y - s * 0.62f, s * 0.45f, 0xFFA2723F.toInt(), 0xFF6A4524.toInt(), Shader.TileMode.CLAMP)
        c.drawOval(x - s * 0.42f, y - s * 0.94f, x + s * 0.42f, y - s * 0.2f, p)
        // ear tufts
        val tuft = Path().apply {
            moveTo(x - s * 0.38f, y - s * 0.74f); lineTo(x - s * 0.46f, y - s * 1.05f); lineTo(x - s * 0.18f, y - s * 0.88f); close()
            moveTo(x + s * 0.38f, y - s * 0.74f); lineTo(x + s * 0.46f, y - s * 1.05f); lineTo(x + s * 0.18f, y - s * 0.88f); close()
        }
        p.shader = null; p.color = 0xFF6A4524.toInt(); c.drawPath(tuft, p)
        // wing feathers
        p.style = Paint.Style.STROKE; p.strokeWidth = s * 0.014f; p.color = 0xFF7D5631.toInt()
        for (i in 0 until 4) {
            val yy = y + s * (0.0f + i * 0.13f)
            c.drawArc(x - s * 0.52f, yy - s * 0.06f, x - s * 0.3f, yy + s * 0.08f, 20f, 140f, false, p)
            c.drawArc(x + s * 0.3f, yy - s * 0.06f, x + s * 0.52f, yy + s * 0.08f, 20f, 140f, false, p)
        }
        // belly: tan ring with scallops, then the dial
        val fy = y + s * 0.16f
        p.style = Paint.Style.FILL; p.color = 0xFFD2B27E.toInt(); c.drawCircle(x, fy, s * 0.38f, p)
        p.style = Paint.Style.STROKE; p.color = 0xFF9C7548.toInt(); p.strokeWidth = s * 0.012f
        for (i in 0 until 24) { val a = i * 15f; c.save(); c.rotate(a, x, fy); c.drawArc(x - s * 0.03f, fy - s * 0.37f, x + s * 0.03f, fy - s * 0.32f, 0f, 180f, false, p); c.restore() }
        p.style = Paint.Style.FILL
        p.shader = RadialGradient(x - s * 0.05f, fy - s * 0.06f, s * 0.34f, intArrayOf(0xFFFCF5E3.toInt(), 0xFFEAD7AE.toInt()), null, Shader.TileMode.CLAMP)
        c.drawCircle(x, fy, s * 0.3f, p); p.shader = null
        p.style = Paint.Style.STROKE; p.color = 0xFFB48A3E.toInt(); p.strokeWidth = s * 0.02f; c.drawCircle(x, fy, s * 0.3f, p)
        p.style = Paint.Style.FILL; p.color = 0xFF2E1E10.toInt()
        for (i in 0 until 12) { val a = Math.toRadians(i * 30.0); if (i % 3 != 0) c.drawCircle(x + (sin(a) * s * 0.25f).toFloat(), fy - (cos(a) * s * 0.25f).toFloat(), s * 0.012f, p) }
        text.typeface = serifBold; text.color = 0xFF2E1E10.toInt(); text.textSize = s * 0.09f
        val mid = -(text.fontMetrics.ascent + text.fontMetrics.descent) / 2f
        c.drawText("12", x, fy - s * 0.23f + mid, text); c.drawText("6", x, fy + s * 0.23f + mid, text)
        c.drawText("3", x + s * 0.23f, fy + mid, text); c.drawText("9", x - s * 0.23f, fy + mid, text)
        // face discs and eyes
        for (sx in floatArrayOf(-1f, 1f)) {
            val ex = x + sx * s * 0.17f; val ey = y - s * 0.56f
            p.color = 0xFFE9D4A7.toInt(); c.drawCircle(ex, ey, s * 0.18f, p)
            p.style = Paint.Style.STROKE; p.strokeWidth = s * 0.015f; p.color = 0xFFB08654.toInt(); c.drawCircle(ex, ey, s * 0.18f, p)
            p.style = Paint.Style.FILL
            p.shader = RadialGradient(ex, ey, s * 0.12f, 0xFFFFD866.toInt(), 0xFFE39A1E.toInt(), Shader.TileMode.CLAMP)
            c.drawCircle(ex, ey, s * 0.12f, p); p.shader = null
        }
        // beak and feet
        p.color = 0xFFDB8F2A.toInt()
        c.drawPath(Path().apply { moveTo(x - s * 0.055f, y - s * 0.47f); lineTo(x + s * 0.055f, y - s * 0.47f); lineTo(x, y - s * 0.33f); close() }, p)
        p.color = 0xFFD99A3A.toInt()
        for (sx in floatArrayOf(-1f, 1f)) for (k in -1..1) c.drawOval(x + sx * s * 0.15f + k * s * 0.045f - s * 0.025f, y + s * 0.62f, x + sx * s * 0.15f + k * s * 0.045f + s * 0.025f, y + s * 0.72f, p)
        minHand.reset(); minHand.moveTo(-s * 0.016f, s * 0.04f); minHand.lineTo(s * 0.016f, s * 0.04f); minHand.lineTo(0f, -s * 0.26f); minHand.close()
        hourHand.reset(); hourHand.moveTo(-s * 0.022f, s * 0.04f); hourHand.lineTo(s * 0.022f, s * 0.04f); hourHand.lineTo(0f, -s * 0.17f); hourHand.close()
    }

    private fun oakLeaf(c: Canvas, x: Float, y: Float, sz: Float, rot: Float, color: Int) {
        c.save(); c.translate(x, y); c.rotate(rot); c.scale(sz, sz)
        p.color = color
        val l = Path()
        l.moveTo(0f, -1.2f)
        l.cubicTo(0.35f, -1.0f, 0.15f, -0.7f, 0.45f, -0.55f); l.cubicTo(0.7f, -0.45f, 0.3f, -0.2f, 0.5f, 0f)
        l.cubicTo(0.75f, 0.15f, 0.35f, 0.35f, 0.4f, 0.55f); l.cubicTo(0.45f, 0.8f, 0.1f, 0.8f, 0.05f, 1.2f)
        l.lineTo(-0.05f, 1.2f)
        l.cubicTo(-0.1f, 0.8f, -0.45f, 0.8f, -0.4f, 0.55f); l.cubicTo(-0.35f, 0.35f, -0.75f, 0.15f, -0.5f, 0f)
        l.cubicTo(-0.3f, -0.2f, -0.7f, -0.45f, -0.45f, -0.55f); l.cubicTo(-0.15f, -0.7f, -0.35f, -1.0f, 0f, -1.2f)
        l.close()
        c.drawPath(l, p)
        c.restore()
    }

    private fun drawOwl(c: Canvas, h: Int, m: Int, s: Float, now: Long) {
        cache?.let { c.drawBitmap(it, cacheX, cacheY, bmpPaint) }
        val u = r
        // pupils tick from side to side every second
        val sec = s.toInt(); val frac = s - sec
        val side = if (sec % 2 == 0) -1f else 1f
        val ease = (frac / 0.22f).coerceIn(0f, 1f)
        val px = -side + 2 * side * (ease * ease * (3 - 2 * ease))
        val blinkPhase = (now % 7000L) / 1000f
        val lid = if (blinkPhase < 0.18f) sin(blinkPhase / 0.18f * PI).toFloat() else 0f
        for (sx in floatArrayOf(-1f, 1f)) {
            val ex = cx + sx * u * 0.17f; val ey = cy - u * 0.56f
            p.style = Paint.Style.FILL; p.shader = null
            p.color = 0xFF1A120A.toInt(); c.drawCircle(ex + px * u * 0.045f, ey, u * 0.062f, p)
            p.color = 0xEEFFFFFF.toInt(); c.drawCircle(ex + px * u * 0.045f - u * 0.02f, ey - u * 0.022f, u * 0.016f, p)
            if (lid > 0f) { p.color = 0xFF7A5230.toInt(); c.drawOval(ex - u * 0.125f, ey - u * 0.125f * lid, ex + u * 0.125f, ey + u * 0.125f * lid, p) }
        }
        val fy = cy + u * 0.16f
        p.color = 0xFF2A1C10.toInt()
        c.save(); c.translate(cx, fy); c.rotate((h % 12) * 30f + m * 0.5f); c.drawPath(hourHand, p); c.restore()
        c.save(); c.translate(cx, fy); c.rotate(m * 6f + s * 0.1f); c.drawPath(minHand, p); c.restore()
        if (showSec) { p.color = 0xFF9A2A1A.toInt(); c.save(); c.translate(cx, fy); c.rotate(s * 6f); c.drawRect(-u * 0.005f, -u * 0.27f, u * 0.005f, u * 0.06f, p); c.restore() }
        p.color = 0xFFB48A3E.toInt(); c.drawCircle(cx, fy, u * 0.022f, p)
    }

    // ------------------------------------------------------------------ digital
    private fun drawDigital(c: Canvas, h: Int, m: Int, s: Float) {
        text.typeface = serif
        text.textSize = r
        text.color = 0xFFFFF6E2.toInt()
        text.letterSpacing = 0.02f
        text.setShadowLayer(10 * density, 0f, 2 * density, 0xAA120A04.toInt())
        val str = String.format("%d:%02d", h, m)
        c.drawText(str, cx, cy + r * 0.35f, text)
        if (showSec) {
            val tw = text.measureText(str)
            text.textSize = r * 0.28f
            text.textAlign = Paint.Align.LEFT
            c.drawText(String.format("%02d", s.toInt()), cx + tw / 2 + r * 0.06f, cy + r * 0.35f, text)
            text.textAlign = Paint.Align.CENTER
        }
        text.clearShadowLayer(); text.letterSpacing = 0f
        // ornament line with a diamond
        p.style = Paint.Style.FILL; p.shader = null; p.color = 0xCCFFF0D0.toInt()
        val ly = cy + r * 0.5f; val half = r * 1.1f
        c.drawRect(cx - half, ly - density * 0.6f, cx - r * 0.08f, ly + density * 0.6f, p)
        c.drawRect(cx + r * 0.08f, ly - density * 0.6f, cx + half, ly + density * 0.6f, p)
        c.save(); c.rotate(45f, cx, ly); c.drawRect(cx - r * 0.035f, ly - r * 0.035f, cx + r * 0.035f, ly + r * 0.035f, p); c.restore()
    }

    companion object {
        val ROMAN = arrayOf("I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII")
        val DAYS = arrayOf("Неділя", "Понеділок", "Вівторок", "Середа", "Четвер", "Пʼятниця", "Субота")
        val MONTHS = arrayOf("січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня")
    }
}
