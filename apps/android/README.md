# Bookween for Android

Kotlin and Compose, in the same repository as the web app because the two
things worth versioning together — the API contract and the design tokens —
are shared. Nothing here is a pnpm workspace package; there is no
`package.json`, so `apps/*` in `pnpm-workspace.yaml` passes it by, and
`deploy.yml` ignores `apps/android/**` so a Kotlin commit never recreates the
production container.

## The design rule (founder, 2026-09-09)

**Bookween's visual identity and the current mobile-web design are the source of
truth — but Android and iOS are NOT to be pixel-identical to it.**

Keep, because they are the product:

- the colours
- the content hierarchy
- the typography ROLES — a serif reading face, a sans interface, the heading
  ladder, Bengali paired with its own face on both
- cards, and the overall visual language

Adapt to the platform, because a native app that ignores its OS reads as a
website in a shell:

- sizing and spacing
- touch targets
- safe areas and window insets
- navigation
- sheets and dialogs
- gestures
- icon treatment

Android follows Material 3 / Compose conventions; iOS follows Apple's HIG.

- https://developer.android.com/develop/ui/compose/designsystems/material3
- https://developer.android.com/develop/ui/compose/system/material-insets
- https://developer.android.com/reference/kotlin/androidx/compose/material3/IconButton
- https://developer.apple.com/design/human-interface-guidelines/accessibility
- https://developer.apple.com/design/human-interface-guidelines/toolbars

What this means in practice, and where the line falls: `BookweenProse` and
`BookweenPalette` — generated from the web's own compiled CSS — stay
authoritative for type and colour, because those ARE the identity. A 26px gap
between paragraphs is identity too and stays. A 32px touch target is not: it is
a web measurement that fails Android's 48dp minimum, and the app uses 48.

The web's own `globals.css` already grows small controls to a 44x44 hit area on
phones for the same reason, so this is the site's rule as well — the app just
uses Android's number for it.

## Layout

```
apps/android/
├── core/model/       plain JVM Kotlin — the Tiptap document model and parser
└── app/              the Android application module
```

**Feature modules, not layer modules.** `feature/reader` will hold its own
screens, view models and use cases rather than being spread across a `ui/` and
a `domain/`. It keeps Compose build times sane and maps one-to-one onto the
SwiftUI structure in Phase 4. Modules appear in `settings.gradle.kts` as they
gain real content — an empty module is not scaffolding, it is a build-time cost
with nothing in it.

`core/model` is deliberately a **plain JVM module**, not an Android library.
Its tests run on any JDK in seconds with no SDK, no emulator and no device,
which is why the parser — the piece that decides whether reading an article
feels native — lives there. The moment it imports `android.*` that stops being
true.

## Building

```
cd apps/android
./gradlew :core:model:test      # the shared model, pure JVM
./gradlew :app:assembleDebug    # the Android half
```

`local.properties` (holding `sdk.dir`) is git-ignored: an SDK path is true for
exactly one machine. CI sets `ANDROID_HOME` instead, and so can you.

## Java 21, in four places at once

`gradle.properties`, `app/build.gradle.kts` (`compileOptions` and
`jvmToolchain`), `core/model/build.gradle.kts` and
`.github/workflows/android.yml` all say 21. This is not a style preference:

- Gradle resolves a toolchain by **exact** language version. Ask for 17 on a
  machine with only 21 and you get `Cannot find a Java installation on your
  machine matching languageVersion=17` and a failed build, not a fallback.
- Kotlin and Java targets disagreeing inside one module gives
  `Inconsistent JVM-target compatibility detected for tasks
  'compileDebugJavaWithJavac' (1.8) and 'compileDebugKotlin' (21)`.

Both were hit while setting this up. Change one, change all four.

## Versions

Every version is in `gradle/libs.versions.toml` and nowhere else. AGP 8.13.0
and Kotlin 2.0.21 were resolved and compiled together before either number was
written down, rather than taken from a compatibility table.

The Gradle wrapper JAR is committed, as it is in every Gradle project — and
because a committed JAR is code that every build runs, `android.yml` runs
`gradle/actions/wrapper-validation`, which checks it against the checksums
Gradle publishes. `gradle-wrapper.properties` also pins
`distributionSha256Sum`, so the distribution the wrapper downloads is verified
too.

## Building inside the Claude Code container

There is no Android SDK in the image. Installing one takes a few minutes and
about 500 MB:

```
curl -o /var/tmp/cmdline-tools.zip \
  https://dl.google.com/android/repository/commandlinetools-linux-13114758_latest.zip
mkdir -p /opt/android-sdk/cmdline-tools && cd /opt/android-sdk/cmdline-tools
unzip -q /var/tmp/cmdline-tools.zip && mv cmdline-tools latest
export ANDROID_HOME=/opt/android-sdk
yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager \
  "platform-tools" "platforms;android-36" "build-tools;36.0.0"
```

**Maven Central answers `429 Too Many Requests` on a cold cache** through the
container's egress proxy, and the failure reads like a broken build rather than
a rate limit. It is not a project problem — GitHub runners never see it. Pass
`--max-workers=1` and retry; Gradle keeps everything it already fetched, so
each attempt gets further and a few of them get through.
