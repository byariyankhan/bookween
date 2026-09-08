plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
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
}

kotlin { jvmToolchain(21) }

dependencies {
    // api, not implementation. BookweenTokens.kt's public surface IS Compose —
    // Color, TextUnit, Dp, FontWeight, Easing — so anything reading a token
    // needs those types on its own compile classpath.
    api(platform(libs.compose.bom))
    api(libs.compose.ui)
    api(libs.compose.animation.core)
}
