// Plain JVM, like :core:model — HTTP needs nothing from Android, and keeping it
// out means these tests run in milliseconds against a real local server.
plugins {
    alias(libs.plugins.kotlin.jvm)
}

kotlin { jvmToolchain(21) }

dependencies {
    api(project(":core:model"))
    api(libs.coroutines.core)
    implementation(libs.okhttp)
    // Auth bodies carry reader-supplied text — a password with a quote in it,
    // a Bengali name. Hand-built JSON is how those get corrupted or, worse,
    // escape their string. This module builds them properly.
    implementation(libs.kotlinx.serialization.json)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.coroutines.test)
    testImplementation(libs.okhttp.mockwebserver)
}

tasks.test { useJUnitPlatform() }
