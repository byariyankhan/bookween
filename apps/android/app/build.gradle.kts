plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.bookween.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.bookween.app"
        // Android 8.0. Below it the WebCrypto-equivalent key handling the
        // messaging phase needs (Keystore-backed EC keys) is not dependable,
        // and the audience for this product is not on Android 7.
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    buildFeatures {
        compose = true
    }
}

kotlin {
    // Must match compileOptions above and the JDK android.yml installs. When
    // they disagree Gradle does not warn, it fails: "Inconsistent JVM-target
    // compatibility detected".
    jvmToolchain(21)
}

dependencies {
    implementation(project(":core:model"))
    implementation(project(":feature:reader"))
    implementation(project(":feature:feed"))
    implementation(project(":core:database"))
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3)
}
