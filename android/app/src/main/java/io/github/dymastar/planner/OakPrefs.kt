package io.github.dymastar.planner

import android.content.Context
import android.content.SharedPreferences

/** Settings of the live wallpaper, shared by the wallpaper service, the settings screen and the widget. */
data class OakPrefs(
    val style: String = STYLE_ANTIQUE,   // antique | owl | digital
    val position: String = "top",       // top | center
    val size: String = "m",             // s | m | l
    val seconds: Boolean = true,
    val date: Boolean = true,
    val anim: String = "full",          // full (30 fps) | calm (15 fps) | off (redraw once a second/minute)
    val season: String = "auto",        // auto | winter | spring | summer | autumn
) {
    companion object {
        const val FILE = "oak_wallpaper"
        const val STYLE_ANTIQUE = "antique"
        const val STYLE_OWL = "owl"
        const val STYLE_DIGITAL = "digital"

        fun sp(ctx: Context): SharedPreferences = ctx.getSharedPreferences(FILE, Context.MODE_PRIVATE)

        fun load(ctx: Context): OakPrefs {
            val p = sp(ctx)
            return OakPrefs(
                style = p.getString("style", STYLE_ANTIQUE) ?: STYLE_ANTIQUE,
                position = p.getString("position", "top") ?: "top",
                size = p.getString("size", "m") ?: "m",
                seconds = p.getBoolean("seconds", true),
                date = p.getBoolean("date", true),
                anim = p.getString("anim", "full") ?: "full",
                season = p.getString("season", "auto") ?: "auto",
            )
        }
    }
}
