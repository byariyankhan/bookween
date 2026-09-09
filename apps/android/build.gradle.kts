// Declared here, applied in the modules. `apply false` keeps the plugin off the
// root project while still pinning one version for every module that uses it.
plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.android.library) apply false
    alias(libs.plugins.kotlin.android) apply false
    alias(libs.plugins.kotlin.jvm) apply false
    alias(libs.plugins.kotlin.compose) apply false
}

// Test workers run in a UTF-8 locale so that Bengali in an assertion message
// prints as Bengali rather than as question marks. This container has LANG
// unset and LC_CTYPE=POSIX, so without it a failure about "পদ্মা নদী" is
// unreadable in the very output you need to read.
//
// It does NOT fix non-ASCII in a test NAME — see the note in
// feature/reader's tests. That failure happens in the Kotlin compiler, which
// this does not touch.
subprojects {
    tasks.withType<Test>().configureEach {
        environment("LANG", "C.UTF-8")
        environment("LC_ALL", "C.UTF-8")
    }
}
