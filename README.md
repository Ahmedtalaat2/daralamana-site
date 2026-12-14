# موقع دار الأمانة للرعاية والخدمات الصحية

موقع ثابت سريع بلغتين (العربي في الجذر، والإنجليزي في `/en/`)، فيه مدونة ولوحة تحكم لكتابة المقالات.

## إزاي بيشتغل
1. تدخل على `https://الدومين/admin` بكلمة المرور.
2. من زرار **إضافة مقال** تكتب المقال وتختار الصورة وتدوس **نشر**، فيتحفظ في الريبو ده كملف جوه `content/blog/` (والصور في `static/assets/img/blog/`).
3. Coolify بيلاحظ التحديث، فيبني الموقع من جديد وينشره خلال دقيقة تقريباً.

## الملفات المهمة
| الملف | فيه إيه |
|---|---|
| `content.py` | كل نصوص الموقع والخدمات والأسئلة، والبيانات الحقيقية في `CONFIG` (الواتساب والهاتف والإيميل والحسابات) |
| `content/blog/ar` و `content/blog/en` | المقالات (لوحة التحكم بتكتب فيهم لوحدها) |
| `static/assets/js/config.js` | أكواد Google Analytics وGoogle Ads والبكسلات، و`UMAMI_WEBSITE_ID` لعداد الزوار |
| `static/admin/` | لوحة التحكم (`admin.js` و`admin.css`)، و`auth.json` = التوكن متشفّر بكلمة المرور |
| `build.py` | بيبني الموقع كله في مجلد `dist/` |

## الربط مع Coolify (مرة واحدة)
1. في Coolify: **New Resource ← Public/Private Repository (GitHub App)** واختار الريبو ده والفرع `main`.
2. Build Pack: **Dockerfile** (الملف موجود في الريبو).
3. Port: `80`.
4. Environment Variables: ضيف `SITE_URL` = رابط الموقع الكامل، مثال `https://daralamananursing.qa`، وفعّل عليه "Build Variable".
5. حط الدومين في خانة Domains (`https://daralamananursing.qa,https://www.daralamananursing.qa`)، وفعّل **Auto Deploy**. Coolify بيطلع شهادة SSL مجانية لوحده.
6. في لوحة الدومين: سجل `A` للـ `@` وللـ `www` على IP السيرفر، قبل ما تضغط Deploy.
7. Health check جاهز في الـ Dockerfile. أي مقال جديد أو تعديل من لوحة التحكم بيعمل commit على `main`، وCoolify بيبني وينشر لوحده خلال دقيقة أو اتنين.
8. روابط المقالات اللي اتغيرت من لوحة التحكم بتتحفظ في `content/redirects.json`، والبناء بيعمل منها تحويل 301 في nginx (وصفحة تحويل احتياطية على أي استضافة تانية).

## الدخول على لوحة التحكم
- الدخول بكلمة مرور. أول مرة بتحط توكن GitHub (Fine-grained token) على الريبو ده بس، بصلاحية `Contents: Read and write` (و`Actions: Read` لو عايز تشوف حالة تحديث الموقع)، وتختار كلمة مرور.
- اعمل التوكن من: GitHub ← Settings ← Developer settings ← Personal access tokens ← Fine-grained tokens.
- اللوحة فيها: داش بورد (الزوار، المقالات، حالة الموقع)، وإضافة وتعديل وحذف المقالات، وتغيير كلمة المرور.
- عداد الزوار: من القائمة ← **اربط عداد الزوار** (Umami مجاني). مفتاح الـ API بيتحفظ متشفّر مع التوكن.

## تشغيل محلي (اختياري)
```
python3 build.py dist
python3 -m http.server -d dist 8000
```

## أكواد التتبع والإعلانات
- من لوحة التحكم ← **Settings**: بتحط الـ ID بس (مش السكريبت كله)، واللوحة بتتأكد من شكله وتحفظه في `static/assets/js/config.js`. أو عدّلها في الملف مباشرة: `GA4_ID` و`GOOGLE_ADS_ID` و`GOOGLE_ADS_LEAD_LABEL` (تحويل الفورم) و`GOOGLE_ADS_CONTACT_LABEL` (ضغطة واتساب/اتصال) و`GTM_ID` (اختياري) و`META_PIXEL_ID` و`SNAP_PIXEL_ID` و`TIKTOK_PIXEL_ID`. أي خانة فاضية = الأداة مش شغالة، وأي كود شكله غلط بيتجاهل.
- الأحداث اللي بتتبعت: `whatsapp` و`call` (Contact في ميتا) و`request_click` و`form_start` و`lead` (Lead في ميتا وgenerate_lead في جوجل). مفيش أي اسم أو رقم أو بيانات صحية بتروح لأدوات القياس.
- أكواد تأكيد الملكية (Google Search Console وBing وتأكيد الدومين في ميتا) من لوحة التحكم ← Settings برضه (أو `content.py`)، وبتتكتب في الصفحة وقت البناء.
- Meta Conversions API (من السيرفر) لسه مش مفعّل: محتاج Pixel ID وAccess Token بعد النقل على الـ VPS.

## الأمان
- الموقع ثابت (HTML) من غير سيرفر أو قاعدة بيانات، فمفيش حاجة تتخترق على السيرفر.
- لوحة التحكم: التوكن متشفّر بكلمة المرور (AES-GCM + PBKDF2)، وبعد الدخول بيتحفظ في التاب دي بس لمدة ٨ ساعات، ولما تقفل التاب بيخرج. وعليها Content-Security-Policy.
- المقالات: الروابط والصور بتتفلتر (مفيش `javascript:`)، وأي HTML بيتكتب كنص عادي.
- الفورم: خانة مخفية ضد البوتات، وحد أدنى لوقت الملء، وحد أقصى للإرسال، وأطوال محددة. **مهم:** اعمل نفس التحقق في n8n كمان (أطوال الخانات، ورقم الجوال، وrate limit)، لأن أي حد يقدر يبعت للـ webhook مباشرة.
- `nginx.conf` فيه هيدرز الأمان (HSTS وnosniff وX-Frame-Options وPermissions-Policy) وبيمنع الملفات المخفية.
