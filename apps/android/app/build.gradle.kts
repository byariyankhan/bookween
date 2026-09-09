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

    testOptions {
        unitTests {
            // Robolectric needs the merged resources — the fonts among them —
            // on the unit-test classpath.
            isIncludeAndroidResources = true
        }
    }
}

// Unit tests run on the DEBUG variant only, for the same reason as in the
// feature modules: the test-only activity a Compose UI test composes into
// arrives with ui-test-manifest, which is a debugImplementation on purpose.
// Left enabled, testReleaseUnitTest fails every test with "Unable to resolve
// activity for Intent" — a red suite that says nothing about the code.
androidComponents {
    beforeVariants(selector().withBuildType("release")) { variant ->
        variant.enableUnitTest = false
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
    implementation(project(":feature:discover"))
    implementation(project(":core:session"))
    implementation(project(":feature:auth"))
    implementation(project(":feature:onboarding"))
    implementation(project(":feature:people"))
    implementation(project(":feature:write"))
    implementation(project(":feature:messages"))
    implementation(project(":feature:account"))
    implementation(libs.lifecycle.runtime.compose)
    implementation(libs.navigation.compose)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3)
    // The header shows the reader's own profile photo.
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(libs.navigation.testing)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    debugImplementation(libs.compose.ui.test.manifest)
}
