plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.bookween.feature.write"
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

// Unit tests run on the DEBUG variant only, for the reason spelled out in
// feature/reader/build.gradle.kts: ui-test-manifest is a debugImplementation
// because it merges a test-only activity into the manifest, and on release the
// same tests find no activity at all.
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
    // The preview draws the draft with the READER's own renderer, which is
    // the point: a preview that layouts differently from the article is not
    // a preview. The site does the same thing — its preview route renders
    // <ArticleReading>, not a preview-specific layout.
    implementation(project(":feature:reader"))
    // The document and image pickers are Activity Result contracts, so this
    // module needs the Compose bindings for them. Nothing else here touches
    // an Activity.
    implementation(libs.androidx.activity.compose)
    // LocalLifecycleOwner, for the flush on ON_STOP: a debounce that only
    // fires on a timer loses the last two seconds of an article every time
    // someone closes the app on a thought.
    implementation(libs.lifecycle.runtime.compose)
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(libs.coroutines.test)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    debugImplementation(libs.compose.ui.test.manifest)
}
