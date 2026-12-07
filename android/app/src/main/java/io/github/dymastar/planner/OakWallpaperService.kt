package io.github.dymastar.planner

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Canvas
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.service.wallpaper.WallpaperService
import android.view.MotionEvent
import android.view.SurfaceHolder

/** Live wallpaper «Дуб з годинником». Draws only while visible, at most 30 fps. */
class OakWallpaperService : WallpaperService() {
    override fun onCreateEngine(): Engine = OakEngine()

    inner class OakEngine : Engine(), SharedPreferences.OnSharedPreferenceChangeListener {
        private val handler = Handler(Looper.getMainLooper())
        private var scene: OakScene? = null
        private var visible = false
        private var surfaceReady = false
        private val frame = Runnable { drawFrame() }

        override fun onCreate(surfaceHolder: SurfaceHolder) {
            super.onCreate(surfaceHolder)
            setTouchEventsEnabled(true)
            setOffsetNotificationsEnabled(true)
            scene = OakScene(applicationContext).also { it.topInset = statusBarHeight() }
            OakPrefs.sp(applicationContext).registerOnSharedPreferenceChangeListener(this)
        }

        override fun onDestroy() {
            handler.removeCallbacks(frame)
            OakPrefs.sp(applicationContext).unregisterOnSharedPreferenceChangeListener(this)
            scene?.release(); scene = null
            super.onDestroy()
        }

        override fun onSharedPreferenceChanged(p: SharedPreferences?, key: String?) {
            scene?.prefs = OakPrefs.load(applicationContext)
            schedule(0)
        }

        override fun onVisibilityChanged(v: Boolean) {
            visible = v
            if (v) schedule(0) else handler.removeCallbacks(frame)
        }

        override fun onSurfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
            super.onSurfaceChanged(holder, format, width, height)
            surfaceReady = true
            scene?.setSize(width, height)
            schedule(0)
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder) {
            surfaceReady = false
            handler.removeCallbacks(frame)
            super.onSurfaceDestroyed(holder)
        }

        override fun onOffsetsChanged(xOffset: Float, yOffset: Float, xStep: Float, yStep: Float, xPx: Int, yPx: Int) {
            scene?.xOffset = xOffset
            if (mode() == "off") schedule(0)
        }

        override fun onTouchEvent(event: MotionEvent) {
            if (event.action == MotionEvent.ACTION_UP && event.eventTime - event.downTime < 250) scene?.gust()
        }

        private fun statusBarHeight(): Int {
            val id = resources.getIdentifier("status_bar_height", "dimen", "android")
            return if (id > 0) resources.getDimensionPixelSize(id) else 0
        }

        /** full | calm | off; battery saver forces off. */
        private fun mode(): String {
            val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
            if (pm.isPowerSaveMode) return "off"
            return scene?.prefs?.anim ?: "full"
        }

        private fun schedule(delay: Long) {
            handler.removeCallbacks(frame)
            if (visible && surfaceReady) handler.postDelayed(frame, delay)
        }

        private fun drawFrame() {
            val sc = scene ?: return
            if (!visible || !surfaceReady) return
            val started = SystemClock.uptimeMillis()
            val m = mode()
            val holder = surfaceHolder
            var c: Canvas? = null
            try {
                c = if (Build.VERSION.SDK_INT >= 26) holder.lockHardwareCanvas() else holder.lockCanvas()
                if (c != null) sc.draw(c, System.currentTimeMillis(), m != "off")
            } catch (e: Exception) {
                // surface can go away between checks; next visibility change will redraw
            } finally {
                if (c != null) try { holder.unlockCanvasAndPost(c) } catch (_: Exception) {}
            }
            val next: Long = when (m) {
                "full" -> 33L - (SystemClock.uptimeMillis() - started)
                "calm" -> 66L - (SystemClock.uptimeMillis() - started)
                else -> {
                    val now = System.currentTimeMillis()
                    if (sc.prefs.seconds) 1000L - now % 1000L else 60_000L - now % 60_000L
                }
            }
            schedule(next.coerceAtLeast(5L))
        }
    }
}
