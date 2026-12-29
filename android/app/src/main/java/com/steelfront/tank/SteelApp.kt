package com.steelfront.tank

import android.app.Application
import com.google.android.gms.games.PlayGamesSdk

/** Play Games must start with the process, before the first activity. Only the Google Play edition has a project id (tools/play_id.sh). */
class SteelApp : Application() {
    val games get() = getString(R.string.game_services_project_id) != "000000000000"
    override fun onCreate() { super.onCreate(); if (games) PlayGamesSdk.initialize(this) }
}
