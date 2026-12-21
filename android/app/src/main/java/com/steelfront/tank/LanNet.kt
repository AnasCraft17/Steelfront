package com.steelfront.tank

import android.content.Context
import android.net.wifi.WifiManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread

/**
 * LAN co-op transport exposed to the game as window.AndroidNet.
 * Host: TCP server on [PORT] (line-delimited JSON) + a UDP beacon on [DISCO] so clients can find it.
 * Client: listens for beacons, then connects over TCP.
 * Every event goes back to JS as window.__netCb(kind, peerId, text).
 */
class LanNet(private val ctx: Context, private val web: WebView) {
    companion object { const val PORT = 47800; const val DISCO = 47801; const val MAGIC = "STEELFRONT1" }

    private var server: ServerSocket? = null
    private val peers = ConcurrentHashMap<Int, Socket>()
    private val outs = ConcurrentHashMap<Int, OutputStream>()
    private val nextId = AtomicInteger(1)
    private val sendPool = Executors.newSingleThreadExecutor()
    @Volatile private var beacon = false
    @Volatile private var listening = false
    private var lock: WifiManager.MulticastLock? = null
    @Volatile private var maxClients = 3

    private fun emit(kind: String, peer: Int, text: String) {
        val js = "window.__netCb && window.__netCb(${JSONObject.quote(kind)},$peer,${JSONObject.quote(text)})"
        web.post { web.evaluateJavascript(js, null) }
    }

    private fun multicast(on: Boolean) {
        val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
        if (on && lock == null) { lock = wm.createMulticastLock("steelfront").apply { setReferenceCounted(false); acquire() } }
        if (!on) { lock?.release(); lock = null }
    }

    private fun localIp(): String {
        try {
            for (ni in NetworkInterface.getNetworkInterfaces()) {
                if (!ni.isUp || ni.isLoopback) continue
                for (a in ni.inetAddresses) if (!a.isLoopbackAddress && a.hostAddress?.contains(':') == false) return a.hostAddress ?: ""
            }
        } catch (_: Exception) {}
        return ""
    }

    private fun reader(id: Int, s: Socket) = thread(isDaemon = true, name = "net-rx-$id") {
        try {
            val r = BufferedReader(InputStreamReader(s.getInputStream(), Charsets.UTF_8))
            while (true) { val line = r.readLine() ?: break; emit("msg", id, line) }
        } catch (_: Exception) {}
        peers.remove(id); outs.remove(id); try { s.close() } catch (_: Exception) {}
        emit("leave", id, "")
    }

    @JavascriptInterface fun available(): Boolean = true
    @JavascriptInterface fun ip(): String = localIp()

    /** Start hosting for up to [maxPlayers] players (host included). [mode] is shown to searching players. */
    @JavascriptInterface
    fun host(name: String, maxPlayers: Int, mode: String): Boolean {
        close()
        maxClients = (maxPlayers - 1).coerceIn(1, 19)
        return try {
            val ss = ServerSocket(); ss.reuseAddress = true; ss.bind(InetSocketAddress(PORT)); server = ss
            thread(isDaemon = true, name = "net-accept") {
                while (!ss.isClosed) {
                    try {
                        val s = ss.accept(); s.tcpNoDelay = true
                        if (peers.size >= maxClients) { s.close(); continue }
                        val id = nextId.getAndIncrement(); peers[id] = s; outs[id] = s.getOutputStream()
                        emit("join", id, s.inetAddress.hostAddress ?: ""); reader(id, s)
                    } catch (_: Exception) { break }
                }
            }
            beacon = true; multicast(true)
            thread(isDaemon = true, name = "net-beacon") {
                try {
                    DatagramSocket().use { ds ->
                        ds.broadcast = true
                        val msg = "$MAGIC|${name.replace("|", " ")}|$PORT|${mode.replace("|", " ")}|$maxPlayers".toByteArray()
                        while (beacon) {
                            try { ds.send(DatagramPacket(msg, msg.size, InetAddress.getByName("255.255.255.255"), DISCO)) } catch (_: Exception) {}
                            Thread.sleep(1000)
                        }
                    }
                } catch (_: Exception) {}
            }
            emit("open", 0, localIp()); true
        } catch (e: Exception) { emit("error", 0, e.message ?: "host failed"); false }
    }

    /** Listen for host beacons for [ms] milliseconds; each host found -> "found" event with "ip|name". */
    @JavascriptInterface
    fun discover(ms: Int) {
        if (listening) return
        listening = true; multicast(true)
        thread(isDaemon = true, name = "net-disco") {
            val seen = HashSet<String>()
            try {
                DatagramSocket(null).use { ds ->
                    ds.reuseAddress = true; ds.broadcast = true; ds.bind(InetSocketAddress(DISCO)); ds.soTimeout = 300
                    val end = System.currentTimeMillis() + ms; val buf = ByteArray(256)
                    while (System.currentTimeMillis() < end) {
                        try {
                            val p = DatagramPacket(buf, buf.size); ds.receive(p)
                            val parts = String(p.data, 0, p.length, Charsets.UTF_8).split("|")
                            val ip = p.address.hostAddress ?: continue
                            if (parts.size >= 2 && parts[0] == MAGIC && seen.add(ip)) emit("found", 0, "$ip|${parts[1]}|${parts.getOrElse(3) { "coop" }}|${parts.getOrElse(4) { "4" }}")
                        } catch (_: java.net.SocketTimeoutException) {}
                    }
                }
            } catch (e: Exception) { emit("error", 0, "discover: ${e.message}") }
            listening = false; emit("discoverDone", 0, "")
        }
    }

    /** Connect to a host; the host is peer 0 on the client side. */
    @JavascriptInterface
    fun join(ip: String): Boolean {
        close()
        thread(isDaemon = true, name = "net-join") {
            try {
                val s = Socket(); s.tcpNoDelay = true; s.connect(InetSocketAddress(ip, PORT), 5000)
                peers[0] = s; outs[0] = s.getOutputStream(); emit("open", 0, ip); reader(0, s)
            } catch (e: Exception) { emit("error", 0, "join: ${e.message}") }
        }
        return true
    }

    /** Send one message; peer -1 = everyone. */
    @JavascriptInterface
    fun send(peer: Int, text: String) {
        val bytes = (text.replace("\n", " ") + "\n").toByteArray(Charsets.UTF_8)
        sendPool.execute {
            val targets = if (peer < 0) outs.entries.toList() else listOfNotNull(outs[peer]?.let { java.util.AbstractMap.SimpleEntry(peer, it) })
            for ((id, o) in targets) try { o.write(bytes); o.flush() } catch (_: Exception) { peers.remove(id)?.close(); outs.remove(id) }
        }
    }

    @JavascriptInterface
    fun close() {
        beacon = false
        try { server?.close() } catch (_: Exception) {}
        server = null
        for (s in peers.values) try { s.close() } catch (_: Exception) {}
        peers.clear(); outs.clear(); multicast(false)
    }
}
