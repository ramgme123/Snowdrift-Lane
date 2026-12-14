-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepclassmembers class com.snowdriftlane.game.MainActivity$AndroidHapticsBridge {
    public *;
}
