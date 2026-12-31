# Preserve Capacitor core bridge, reflection-loaded plugins, and WebView JS bridge under R8
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keep class com.cervocraft.linedry.** { *; }
-keep class com.getcapacitor.** { *; }
-keep class com.getcapacitor.community.admob.** { *; }
-keep class com.capacitorjs.** { *; }
-keep class ee.forgr.nativepurchases.** { *; }
-keep class com.android.billingclient.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
