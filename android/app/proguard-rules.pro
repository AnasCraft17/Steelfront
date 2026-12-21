# keep the JavaScript bridge methods called from the game
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }
