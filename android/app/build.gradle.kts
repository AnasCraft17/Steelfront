import java.util.Properties

plugins {
    id("com.android.application")  // AGP 9 compiles Kotlin itself (built-in Kotlin)
}

android {
    namespace = "com.steelfront.tank"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.steelfront.tank"
        minSdk = 26            // Android 8.0: WebGL2 + ES modules in System WebView
        targetSdk = 36
        // grows with every CI build so a newly installed APK is always an update of the previous one
        val build = (System.getenv("GITHUB_RUN_NUMBER") ?: "0").toInt()
        versionCode = 100 + build
        versionName = "0.1.$build"
    }

    signingConfigs {
        // one fixed debug key kept in the repo: every CI build gets the same signature, so Android
        // installs a new APK as an update instead of refusing it as a conflicting package
        getByName("debug") {
            storeFile = rootProject.file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
            enableV1Signing = true   // JAR signature too: some phone installers (e.g. Xiaomi's scanner) still check it
            enableV2Signing = true
        }
        // Fill keystore.properties (see README) for a release build
        create("release") {
            val f = rootProject.file("keystore.properties")
            if (f.exists()) {
                val p = Properties().apply { load(f.inputStream()) }
                storeFile = file(p.getProperty("storeFile"))
                storePassword = p.getProperty("storePassword")
                keyAlias = p.getProperty("keyAlias")
                keyPassword = p.getProperty("keyPassword")
            }
        }
    }

    buildFeatures { buildConfig = true }
    buildTypes {
        // the APK handed to players: same fixed key (installs as an update), but not marked debuggable, which
        // phone security scanners treat as a developer build and may refuse
        debug { signingConfig = signingConfigs.getByName("debug"); isDebuggable = false; isJniDebuggable = false; buildConfigField("boolean", "STORE", "false") }
        // Google Play: no in-app APK installer (the permission is only in src/debug), updates come from the store.
        // Not minified: the same code as the APK the players have already tried
        release {
            isMinifyEnabled = false
            buildConfigField("boolean", "STORE", "true")
            if (rootProject.file("keystore.properties").exists()) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    androidResources { noCompress += listOf("mp3", "glb", "js") }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    // Google Play edition: Play's own update screen inside the game
    implementation("com.google.android.play:app-update:2.1.0")
    // Google sign-in for the cloud account (Credential Manager -> Google ID token -> Firebase, see js/cloud.js)
    implementation("androidx.credentials:credentials:1.5.0")
    implementation("androidx.credentials:credentials-play-services-auth:1.5.0")
    implementation("com.google.android.libraries.identity.googleid:googleid:1.1.1")
    // Google Play Games Services v2 (sign-in, player ID, cloud save) — see README section "Google Login"
    implementation("com.google.android.gms:play-services-games-v2:20.1.2")
}
