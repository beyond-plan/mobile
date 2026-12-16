Tomo app icons and in-app artwork (Route Buddy mascot, user-supplied 2026-12-16; replaced the apple-leaf T)

Source kit: assets/brand/Tomo-Route-Buddy-Brand-Kit (logos, mascot, icon exports, SVG wrappers).

Tomo-iOS-App-Icon-1024.png
- 1024 x 1024 px, opaque near-black background (#0D0D0D), no baked-in rounded corners.
- Use as the iOS/iPadOS App Store icon source (the OS applies its own mask) and as the Play Store icon source.

Android adaptive icon layers
- Tomo-Android-Foreground-432.png: transparent foreground, 432 x 432 px (108 dp at xxxhdpi); the mascot sits inside the 264 px safe area.
- Tomo-Android-Background-432.png: solid #0D0D0D background, 432 x 432 px.
- Tomo-Android-Monochrome-432.png: white transparent mascot for themed icons.
- Do not round or mask these source layers; Android applies the device-specific adaptive mask.

Used inside the app (trimmed from the kit)
- tomo-logo.png: horizontal lockup (mascot + name) for dark screens, 1200 x 307. Drawn by the Wordmark component.
- tomo-mascot.png (560 x 547) and tomo-wordmark.png (560 x 151): the two pictures the launch animation uses (src/features/common/LaunchAnimation.tsx).
- The still launch picture (native splash) is Tomo-Android-Foreground-432.png on #0D0D0D (app.config.ts).

Brand colors: background #0D0D0D; ivory #F3E6DB; sage #8FBF9F (the app's "positive" green); monochrome mark #FFFFFF.
