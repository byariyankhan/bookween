// A PLAIN JVM module, not an Android library, and that is the whole point.
//
// The Tiptap renderer decides whether the app feels native, so it is the piece
// that most deserves rigorous testing — and a JVM module's tests run on any JDK
// with no Android SDK, no emulator and no device. Everything here is pure
// Kotlin over JSON; the Compose that draws it lives in feature/reader, which is
// an Android module and cannot be tested this cheaply.
//
// Keep it that way. The moment this module imports android.* it stops being
// testable in seconds and starts needing a device.
plugins {
    alias(libs.plugins.kotlin.jvm)
}

kotlin {
    jvmToolchain(21)
}

dependencies {
    // Runtime only, no serialization compiler plugin: Tiptap's shape is
    // polymorphic (a node's `attrs` differ per type) and is read as a JSON tree
    // rather than mapped onto @Serializable classes.
    implementation(libs.kotlinx.serialization.json)
    testImplementation(libs.kotlin.test)
}

tasks.test {
    useJUnitPlatform()
}
