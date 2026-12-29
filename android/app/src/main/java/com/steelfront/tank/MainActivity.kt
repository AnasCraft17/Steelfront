package com.steelfront.tank

import android.annotation.SuppressLint
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import java.io.File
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
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import androidx.webkit.WebViewAssetLoader
import com.google.android.gms.games.PlayGames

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
        gamesReady = (application as SteelApp).games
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
    // background: tell the page first (it pauses the battle and silences all audio), then stop the WebView's timers
    override fun onPause() { web.evaluateJavascript("window.__bg && window.__bg(true)", null); web.onPause(); web.pauseTimers(); super.onPause() }
    override fun onResume() { super.onResume(); web.resumeTimers(); web.onResume(); web.evaluateJavascript("window.__bg && window.__bg(false)", null) }
    override fun onDestroy() { net?.close(); updRcv?.let { runCatching { unregisterReceiver(it) } }; super.onDestroy() }

    private var updRcv: BroadcastReceiver? = null
    private var updId = -1L
    private fun js(code: String) = runOnUiThread { web.evaluateJavascript(code, null) }

    inner class Bridge {
        /** true when this build has Play Games sign-in (Google Play edition with a project id). */
        @JavascriptInterface fun playGames(): Boolean = gamesReady

        /**
         * Play Games sign-in for the cloud account: a one-time server code for the given web client id goes to JS as
         * window.onPlayGames({ok, code, name}) or ({ok:false, err}); Firebase exchanges it for a session (js/cloud.js).
         */
        @JavascriptInterface
        fun playGamesCode(clientId: String) = runOnUiThread {
            fun fail(e: String) = js("window.onPlayGames && window.onPlayGames({ok:false,err:${q(e)}})")
            if (!gamesReady) { fail(""); return@runOnUiThread }
            val c = PlayGames.getGamesSignInClient(this@MainActivity)
            fun code(name: String) = c.requestServerSideAccess(clientId, false)
                .addOnSuccessListener { js("window.onPlayGames && window.onPlayGames({ok:true,code:${q(it)},name:${q(name)}})") }
                .addOnFailureListener { fail(it.message ?: "") }
            fun named() = PlayGames.getPlayersClient(this@MainActivity).currentPlayer.addOnCompleteListener { p ->
                code(if (p.isSuccessful) p.result?.displayName ?: "" else "")
            }
            c.isAuthenticated.addOnCompleteListener { a ->
                if (a.isSuccessful && a.result.isAuthenticated) named()
                else c.signIn().addOnCompleteListener { t ->
                    if (t.isSuccessful && t.result.isAuthenticated) named() else fail(t.exception?.message ?: "")
                }
            }
        }
        /**
         * Google account picker (Credential Manager). Returns a Google ID token for the given web client id
         * to JS as window.onGoogleIdToken({ok, idToken, name}) or ({ok:false, err}); the game exchanges it
         * for a Firebase session (see js/cloud.js).
         */
        @JavascriptInterface
        fun googleIdToken(clientId: String) { runOnUiThread { requestGoogle(clientId, 0) } }

        // attempt 0: "Sign in with Google" sheet; attempt 1: the account bottom sheet (all accounts on the phone).
        // A real error is passed on with its type so the game can show what went wrong.
        private fun requestGoogle(clientId: String, attempt: Int) {
            val opt = if (attempt == 0) GetSignInWithGoogleOption.Builder(clientId).build()
                      else GetGoogleIdOption.Builder().setServerClientId(clientId).setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).build()
            val req = GetCredentialRequest.Builder().addCredentialOption(opt).build()
            val started = System.currentTimeMillis()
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
                        val quick = System.currentTimeMillis() - started < 2500 // no picker was shown: a setup problem, not the player
                        if (attempt == 0 && (quick || e !is GetCredentialCancellationException)) { requestGoogle(clientId, 1); return }
                        val cancelled = e is GetCredentialCancellationException && !quick
                        val err = if (cancelled) "" else (e.type.substringAfterLast('.') + ": " + (e.message ?: ""))
                        web.evaluateJavascript("window.onGoogleIdToken && window.onGoogleIdToken({ok:false,cancelled:$cancelled,err:${q(err)}})", null)
                    }
                })
        }
        @JavascriptInterface fun isAndroid(): Boolean = true

        /** true in the Google Play version: updates come from the store, the game does not look for an APK. */
        @JavascriptInterface fun isStore(): Boolean = BuildConfig.STORE

        /** versionCode of the installed app, compared by the game with the latest CI build. */
        @JavascriptInterface
        fun versionCode(): Int {
            val pi = packageManager.getPackageInfo(packageName, 0)
            return if (Build.VERSION.SDK_INT >= 28) pi.longVersionCode.toInt() else @Suppress("DEPRECATION") pi.versionCode
        }
        @JavascriptInterface
        fun openUrl(url: String) { runOnUiThread { runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } } }

        /**
         * In-app update: downloads the APK with DownloadManager, then opens the system installer on it
         * (same signing key, higher versionCode -> installs as an update, data kept). Progress and result go
         * to window.onUpdateState({state, pct, err}). Falls back to the browser if anything fails.
         */
        @JavascriptInterface
        fun downloadUpdate(url: String) {
            if (BuildConfig.STORE) return
            runOnUiThread {
                try {
                    val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                    File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "SteelFront-update.apk").delete()
                    val req = DownloadManager.Request(Uri.parse(url))
                        .setTitle("Steel Front — update")
                        .setMimeType("application/vnd.android.package-archive")
                        .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                        .setDestinationInExternalFilesDir(this@MainActivity, Environment.DIRECTORY_DOWNLOADS, "SteelFront-update.apk")
                    updId = dm.enqueue(req)
                    updRcv?.let { runCatching { unregisterReceiver(it) } }
                    val rcv = object : BroadcastReceiver() {
                        override fun onReceive(c: Context, i: Intent) {
                            if (i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != updId) return
                            runCatching { unregisterReceiver(this) }; updRcv = null
                            val uri = dm.getUriForDownloadedFile(updId)
                            if (uri == null) { js("window.onUpdateState&&window.onUpdateState({state:'fail',err:'unduhan gagal'})"); return }
                            js("window.onUpdateState&&window.onUpdateState({state:'install'})")
                            runCatching {
                                startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
                                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
                            }.onFailure { js("window.onUpdateState&&window.onUpdateState({state:'fail',err:${q(it.message ?: "installer")}})") }
                        }
                    }
                    updRcv = rcv
                    ContextCompat.registerReceiver(this@MainActivity, rcv, IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED)
                    js("window.onUpdateState&&window.onUpdateState({state:'download',pct:0})")
                } catch (e: Exception) {
                    openUrl(url)
                    js("window.onUpdateState&&window.onUpdateState({state:'browser'})")
                }
            }
        }
        /** 0..100 for the running update download, -1 if unknown. */
        @JavascriptInterface
        fun updateProgress(): Int {
            if (updId < 0) return -1
            val dm = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            dm.query(DownloadManager.Query().setFilterById(updId)).use { c ->
                if (!c.moveToFirst()) return -1
                val done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                val total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                return if (total > 0) (done * 100 / total).toInt() else -1
            }
        }
        private fun q(s: String) = "\"" + s.replace("\\", "\\\\").replace("\"", "\\\"").replace("\n", "\\n").replace("<", "\\u003c") + "\""
    }
}
