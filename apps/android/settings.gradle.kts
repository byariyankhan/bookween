// The Android app lives in the same repository as the web app, deliberately:
// the contract the two share (packages/api-contract) and the design tokens they
// both render from (packages/design-tokens) are the things worth versioning
// together. Nothing here is a pnpm workspace package — there is no package.json
// under apps/android, so `apps/*` in pnpm-workspace.yaml passes it by.

pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    // The version catalog is the only place a version is written. A module that
    // wants a dependency names it; it never picks a number.
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "bookween-android"

// Feature modules, not layer modules: feature/reader will hold its own screens,
// view models and use cases rather than being scattered across a ui/ and a
// domain/. It keeps Compose build times sane and maps one-to-one onto the
// SwiftUI structure later.
//
// Modules appear here as they gain real content. An empty module is not
// scaffolding, it is a build-time cost with nothing in it.
include(":core:model")
include(":core:design")
include(":core:network")
include(":core:database")
include(":core:session")
include(":feature:reader")
include(":feature:feed")
include(":feature:discover")
include(":feature:auth")
include(":feature:onboarding")
include(":feature:people")
include(":feature:write")
include(":feature:messages")
include(":feature:account")
include(":app")
