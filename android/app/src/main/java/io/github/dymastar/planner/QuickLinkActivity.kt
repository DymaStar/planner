package io.github.dymastar.planner

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import com.google.androidbrowserhelper.trusted.LauncherActivity

/** planner://quick і planner://shop: одразу відкриває застосунок на швидкому списку (справи / покупки на сьогодні). */
class QuickLinkActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val page = if (intent?.data?.host == "shop") "shop" else "quick"
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(QuickLinks.url(page)), this, LauncherActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finish()
    }
}

object QuickLinks {
    fun url(page: String) = "https://dymastar.github.io/planner/#$page"
}
