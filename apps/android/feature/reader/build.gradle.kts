plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.bookween.feature.reader"
    compileSdk = 36
    defaultConfig { minSdk = 26 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }
    buildFeatures { compose = true }

    testOptions {
        unitTests {
            // Robolectric needs the module's resources — the fonts among
            // them — on the unit-test classpath.
            isIncludeAndroidResources = true
        }
    }
}

// Unit tests run on the DEBUG variant only, and this is a decision rather than
// an omission.
//
// A Compose UI test needs an activity to compose into, and it comes from
// androidx.compose.ui:ui-test-manifest — which is a debugImplementation on
// purpose: it merges a test-only activity into the manifest, and that has no
// business in a release build. Left enabled, testReleaseUnitTest runs the same
// Robolectric tests with no activity to launch and fails every one of them with
// "Unable to resolve activity for Intent" — a red suite that says nothing about
// the code.
//
// Nothing in this module differs between variants, so debug covers it.
androidComponents {
    beforeVariants(selector().withBuildType("release")) { variant ->
        variant.enableUnitTest = false
    }
}

kotlin { jvmToolchain(21) }

dependencies {
    api(project(":core:model"))
    api(project(":core:design"))
    api(project(":core:network"))
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    // Declared rather than leaned on: the read tracker runs its dwell
    // clock under repeatOnLifecycle, and a transitive dependency that
    // happens to supply it today is not a dependency.
    implementation(libs.lifecycle.runtime.compose)
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    debugImplementation(libs.compose.ui.test.manifest)
}
