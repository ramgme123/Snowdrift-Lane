# Snowdrift Lane — Android Native Project

Hardware-accelerated Android Kotlin + `WebView` host project for **Snowdrift Lane**, paired with native `AndroidBridge` haptic feedback and edge-to-edge notch-safe display support.

## Building an APK / App Bundle
1. Build the WebGL web bundle from the repository root:
   ```bash
   npm run build
   ```
2. Copy the compiled `dist/` directory into Android assets:
   ```bash
   mkdir -p android/app/src/main/assets
   rm -rf android/app/src/main/assets/dist
   cp -R dist android/app/src/main/assets/dist
   ```
3. Open `android/` in **Android Studio** (AGP 8.6+, JDK 17) and run on an emulator or device, or adjust `GAME_ENTRY_URL` in `android/app/build.gradle.kts` to load a hosted HTTPS URL directly.
