/* =========================================================
   دار الأمانة — الإعدادات
   حط الأكواد والروابط هنا بس. أي خانة فاضية = الميزة ما تشتغل.
   ========================================================= */
window.SITE_CONFIG = {
  // n8n
  N8N_CHAT_WEBHOOK: "",  // رابط Webhook للمساعد الذكي  (POST {message, sessionId, lang} ← يرجع {reply})
  N8N_LEAD_WEBHOOK: "https://script.google.com/macros/s/AKfycbwRFs9QTDeGhs550Oj5DCZnOj4TXEPyfeUjvX-JWz1UtUUrHjEwH7-OFSPyVoMWpcowVw/exec",  // رابط Webhook للطلبات والتوظيف (POST بيانات الفورم)
  // المدونة: لو حطيت رابط Blogger، آخر ٣ مقالات تظهر في الرئيسية تلقائياً
  BLOGGER_URL: "",       // مثال: "https://daralamana.blogspot.com"
  // أدوات القياس
  GA4_ID: "G-ZRM9L716HC",            // Google Analytics 4   مثال: "G-XXXXXXXXXX"
  UMAMI_WEBSITE_ID: "507629a0-5a6f-4b1d-8a69-0ff4bd5ef730",  // عداد الزوار (Umami) — بيتظبط من لوحة التحكم
  UMAMI_HOST: "https://umami-82syd1fdyu0swhprrlawx2vp.76.13.177.16.sslip.io",  // سيرفر Umami بتاعنا على Coolify
  UMAMI_SHARE_URL: "",  // لينك مشاركة إحصائيات Umami (بيظهر في الأدمن)
  GOOGLE_ADS_ID: "",     // Google Ads           مثال: "AW-XXXXXXXXX"
  GOOGLE_ADS_LEAD_LABEL: "",     // تحويل "طلب من الفورم"
  GOOGLE_ADS_CONTACT_LABEL: "",  // تحويل "ضغطة واتساب أو اتصال"
  GTM_ID: "",                    // Google Tag Manager (اختياري)  مثال: "GTM-XXXXXXX"
  META_PIXEL_ID: "1980223166302405",     // Meta Pixel (فيسبوك + انستجرام)  أرقام بس
  SNAP_PIXEL_ID: "",
  TIKTOK_PIXEL_ID: "",
  // أكواد التأكيد (القيمة بس من content="...") — بتتكتب جوه الصفحة وقت البناء
  GOOGLE_SITE_VERIFICATION: "7f3olbw0t2NddwXtXSnWz-9JVDWum-1lIX9qwa6f7i4",
  BING_SITE_VERIFICATION: "",
  FACEBOOK_DOMAIN_VERIFICATION: "yj3v2slhw41h2a2a0lvgujw91zvgbr"
  // كل الخانات دي بتتعدل من لوحة التحكم ← Settings
};
