plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    // Needed since BookweenForms.kt arrived: this module used to hold only
    // types (fonts, tokens), and a @Composable without the plugin fails deep
    // in IR lowering rather than at the call site.
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.bookween.core.design"
    compileSdk = 36
    defaultConfig { minSdk = 26 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_21
        targetCompatibility = JavaVersion.VERSION_21
    }

    sourceSets["main"].kotlin.srcDir(
        // The generated tokens are COMPILED FROM WHERE THEY ARE GENERATED,
        // never copied here.
        //
        // packages/design-tokens/bin/generate.mjs writes BookweenTokens.kt out
        // of the web's own compiled CSS, and `--check` in CI fails when that
        // file no longer matches the site. Copying it into this module would
        // give the repository two copies of a generated file — and the one CI
        // checks would be the one nobody builds. Pointing a source directory at
        // it means the Android build cannot compile a stale copy, because there
        // is only ever one.
        //
        // It also keeps Node out of the Kotlin build: the file is committed, so
        // android.yml compiles it without running the generator.
        rootProject.file("../../packages/design-tokens/generated"),
    )

    buildFeatures { compose = true }

    testOptions { unitTests { isIncludeAndroidResources = true } }
}

// Unit tests run on the DEBUG variant only, for the reason spelled out in
// feature/reader/build.gradle.kts: ui-test-manifest is a debugImplementation
// because it merges a test-only activity into the manifest.
androidComponents {
    beforeVariants(selector().withBuildType("release")) { variant ->
        variant.enableUnitTest = false
    }
}

kotlin { jvmToolchain(21) }

dependencies {
    // api, not implementation, throughout. BookweenTokens.kt's public surface
    // IS Compose — Color, TextUnit, Dp, FontWeight, Easing — and ArticleText's
    // takes the parsed Inline/Mark shapes, so anything reading either needs
    // those types on its own compile classpath.
    api(project(":core:model"))
    api(platform(libs.compose.bom))
    api(libs.compose.ui)
    api(libs.compose.animation.core)
    implementation(libs.compose.foundation)
    implementation(libs.compose.material3)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.junit)
    testImplementation(libs.robolectric)
    testImplementation(platform(libs.compose.bom))
    testImplementation(libs.compose.ui.test.junit4)
    debugImplementation(libs.compose.ui.test.manifest)
}
