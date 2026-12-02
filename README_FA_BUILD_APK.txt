ساخت APK از پروژه ATLAS IRAN

روش Android Studio:
- پوشه AtlasIranAndroid را باز کنید.
- اتصال اینترنت را برای دریافت Gradle و وابستگی‌ها فعال کنید.
- پس از Gradle Sync، از Build > Build APK(s) استفاده کنید.
- APK دیباگ معمولاً در app/build/outputs/apk/debug/app-debug.apk قرار می‌گیرد.

روش GitHub Actions:
- همه فایل‌های داخل پوشه AtlasIranAndroid را در ریشه مخزن قرار دهید.
- فایل .github/workflows/build-apk.yml را نگه دارید.
- از Actions گردش کار Build Atlas Iran APK را اجرا کنید.
- پس از موفقیت واقعی اجرای workflow، Artifact با نام Atlas-Iran-debug-apk در همان اجرای workflow قابل دریافت است.

این پروژه برای انتشار فروشگاهی هنوز امضای release و تست کامل لازم دارد. APK دیباگ برای نصب آزمایشی است.
