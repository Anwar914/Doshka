# تطبيق مهندس+ (أندرويد وآيفون)

التطبيق مبني بـ Capacitor، وكل المنصات التسع تعمل فيه دون إنترنت.

- الرئيسية وعلم المواد وثيرمو ومِعيار من هذا المستودع.
- ميزان ومرسى ومسطرة والموائع والتروس والإنجليزية تُجلب من مستودعاتها عند البناء، بالإصدارات المثبّتة في `platforms.json`. لأخذ أحدث نسخة منها: `npm run platforms`.
- الخطوط و three.js و MathJax وغيرها تُحزم داخل التطبيق.
- يحتاج اتصالاً: الروابط الخارجية فقط (YouTube وGitHub وiso.org وغيرها).

المتطلبات: Node 24، و Java 21 مع Android SDK لأندرويد، و Mac مع Xcode لآيفون.

```bash
cd app
npm install
git fetch origin gh-pages     # صفحة مِعيار موجودة على هذا الفرع
npm run android:apk           # android/app/build/outputs/apk/release/
npm run android:aab           # الملف المطلوب لمتجر Google Play
npm run sync && npx cap open ios
npm test                      # يفتح الصفحات بلا إنترنت (يحتاج Playwright)
```

بعد أي تعديل في الموقع أعد البناء، لأن التطبيق يحمل نسخته الخاصة من الصفحات. ارفع `versionCode` و`versionName` في `android/app/build.gradle` مع كل إصدار.

## التوقيع

أندرويد يقبل التحديث فقط إذا وُقّع بالمفتاح نفسه. ضع ملف المفتاح خارج المستودع واكتب `android/keystore.properties`:

```
storeFile=/path/to/muhandis-plus.keystore
storePassword=…
keyAlias=muhandis
keyPassword=…
```

هذا الملف وملفات `.keystore` مستثناة من Git. المستودع عام، فلا ترفعها أبداً.

## آيفون

- بلا حساب مطوّر: افتح الموقع في Safari، ثم مشاركة، ثم «إضافة إلى الشاشة الرئيسية».
- على App Store: يلزم Apple Developer Program. افتح المشروع في Xcode، اختر فريقك في Signing & Capabilities، ثم Product › Archive.

معرّف التطبيق `com.anwar914.muhandisplus` لا يمكن تغييره بعد أول نشر في أي متجر.
