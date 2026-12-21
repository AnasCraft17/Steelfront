package com.steelfront.tank

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import androidx.webkit.WebViewAssetLoader
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk

/**
 * Hosts the game (assets/www) in a full-screen WebView. Files are served from
 * https://appassets.androidplatform.net/ so ES modules, fetch() of audio and WebGL work offline.
 * A small JS bridge exposes Google Play Games sign-in to the game as window.Android.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private var gamesReady = false
    private var net: LanNet? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Play Games is only started once a real project id is set in res/values/games.xml
        gamesReady = getString(R.string.game_services_project_id) != "000000000000"
        if (gamesReady) PlayGamesSdk.initialize(this)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()
        web = WebView(this)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest): WebResourceResponse? =
                loader.shouldInterceptRequest(r.url)
        }
        web.addJavascriptInterface(Bridge(), "Android")
        // LAN co-op (same Wi-Fi / hotspot): window.AndroidNet
        net = LanNet(this, web).also { web.addJavascriptInterface(it, "AndroidNet") }
        setContentView(web)
        hideSystemUi()
        web.loadUrl("https://appassets.androidplatform.net/www/index.html")
    }

    private fun hideSystemUi() {
        @Suppress("DEPRECATION")
        web.systemUiVisibility = (View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_LAYOUT_STABLE)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) { super.onWindowFocusChanged(hasFocus); if (hasFocus) hideSystemUi() }
    override fun onPause() { web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { net?.close(); super.onDestroy() }

    inner class Bridge {
        /** Starts Play Games sign-in; result is sent back to JS as window.onGoogleSignIn({ok, id, name}). */
        @JavascriptInterface
        fun signIn() {
            if (!gamesReady) { runOnUiThread { web.evaluateJavascript("window.onGoogleSignIn && window.onGoogleSignIn({ok:false})", null) }; return }
            runOnUiThread {
                val client = PlayGames.getGamesSignInClient(this@MainActivity)
                client.signIn().addOnCompleteListener { t ->
                    if (t.isSuccessful && t.result.isAuthenticated) {
                        PlayGames.getPlayersClient(this@MainActivity).currentPlayer.addOnSuccessListener { p ->
                            val js = "window.onGoogleSignIn && window.onGoogleSignIn({ok:true,id:${q(p.playerId)},name:${q(p.displayName)}})"
                            web.evaluateJavascript(js, null)
                        }
                    } else web.evaluateJavascript("window.onGoogleSignIn && window.onGoogleSignIn({ok:false})", null)
                }
            }
        }
        /**
         * Google account picker (Credential Manager). Returns a Google ID token for the given web client id
         * to JS as window.onGoogleIdToken({ok, idToken, name}) or ({ok:false, err}); the game exchanges it
         * for a Firebase session (see js/cloud.js).
         */
        @JavascriptInterface
        fun googleIdToken(clientId: String) {
            runOnUiThread {
                val req = GetCredentialRequest.Builder().addCredentialOption(GetSignInWithGoogleOption.Builder(clientId).build()).build()
                CredentialManager.create(this@MainActivity).getCredentialAsync(this@MainActivity, req, null, ContextCompat.getMainExecutor(this@MainActivity),
                    object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                        override fun onResult(result: GetCredentialResponse) {
                            val c = result.credential
                            if (c is CustomCredential && c.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                                val t = GoogleIdTokenCredential.createFrom(c.data)
                                web.evaluateJavascript("window.onGoogleIdToken && window.onGoogleIdToken({ok:true,idToken:${q(t.idToken)},name:${q(t.displayName ?: "")}})", null)
                            } else web.evaluateJavascript("window.onGoogleIdToken && window.onGoogleIdToken({ok:false,err:'jenis kredensial tidak dikenal'})", null)
                        }
                        override fun onError(e: GetCredentialException) {
                            val err = if (e is GetCredentialCancellationException) "" else (e.message ?: e.javaClass.simpleName)
                            web.evaluateJavascript("window.onGoogleIdToken && window.onGoogleIdToken({ok:false,err:${q(err)}})", null)
                        }
                    })
            }
        }
        @JavascriptInterface fun isAndroid(): Boolean = true
        private fun q(s: String) = "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("<", "\\u003c") + "\""
    }
}
