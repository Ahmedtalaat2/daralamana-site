/* يحمّل أدوات القياس من config.js، ويوفّر window.track(event, data)
   - جوجل: GA4 و Google Ads (أو Google Tag Manager لو حطيت GTM_ID)
   - ميتا (فيسبوك/انستجرام)، سناب، تيك توك
   - Umami (عداد الزوار في لوحة التحكم)
   أي خانة فاضية في config.js = الأداة دي مش هتشتغل. */
(function () {
  var c = window.SITE_CONFIG || {};
  var d = document;
  // IDs بشكلها الصحيح بس، عشان مايتحطش كود غريب بالغلط
  function ok(v, re) { return typeof v === "string" && re.test(v.trim()); }
  function load(src) { var s = d.createElement("script"); s.async = true; s.src = src; d.head.appendChild(s); }
  var GA = ok(c.GA4_ID, /^G-[A-Z0-9]+$/) ? c.GA4_ID.trim() : "";
  var ADS = ok(c.GOOGLE_ADS_ID, /^AW-\d+$/) ? c.GOOGLE_ADS_ID.trim() : "";
  var GTM = ok(c.GTM_ID, /^GTM-[A-Z0-9]+$/) ? c.GTM_ID.trim() : "";
  var META = ok(c.META_PIXEL_ID, /^\d{6,20}$/) ? c.META_PIXEL_ID.trim() : "";
  var SNAP = ok(c.SNAP_PIXEL_ID, /^[a-f0-9-]{20,40}$/i) ? c.SNAP_PIXEL_ID.trim() : "";
  var TT = ok(c.TIKTOK_PIXEL_ID, /^[A-Z0-9]{10,30}$/i) ? c.TIKTOK_PIXEL_ID.trim() : "";
  var UMAMI = ok(c.UMAMI_WEBSITE_ID, /^[a-f0-9-]{36}$/i) ? c.UMAMI_WEBSITE_ID.trim() : "";

  // عداد الزوار (Umami) — الأرقام بتظهر في لوحة التحكم
  if (UMAMI) {
    var u = d.createElement("script"); u.defer = true; u.src = (ok(c.UMAMI_HOST, /^https:\/\/[a-z0-9.-]+$/i) ? c.UMAMI_HOST.trim() : "https://cloud.umami.is") + "/script.js";
    u.setAttribute("data-website-id", UMAMI); d.head.appendChild(u);
  }
  // Google Tag Manager (اختياري)
  window.dataLayer = window.dataLayer || [];
  if (GTM) {
    dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    load("https://www.googletagmanager.com/gtm.js?id=" + GTM);
  }
  // Google (GA4 + Ads)
  if (GA || ADS) {
    load("https://www.googletagmanager.com/gtag/js?id=" + (GA || ADS));
    window.gtag = function () { dataLayer.push(arguments); };
    gtag("js", new Date());
    if (GA) gtag("config", GA);
    if (ADS) gtag("config", ADS);
  }
  // Meta Pixel (فيسبوك + انستجرام)
  if (META) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, d, "script", "https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", META); fbq("track", "PageView");
  }
  // Snapchat Pixel
  if (SNAP) {
    (function (e, t, n) { if (e.snaptr) return; var a = e.snaptr = function () { a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments) }; a.queue = []; var s = "script"; var r = t.createElement(s); r.async = !0; r.src = n; var u = t.getElementsByTagName(s)[0]; u.parentNode.insertBefore(r, u); })(window, d, "https://sc-static.net/scevent.min.js");
    snaptr("init", SNAP, {}); snaptr("track", "PAGE_VIEW");
  }
  // TikTok Pixel
  if (TT) {
    !function (w, d, t) { w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie"]; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))) } }; for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]); ttq.load = function (e) { var n = "https://analytics.tiktok.com/i18n/pixel/events.js"; ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._o = ttq._o || {}; var o = d.createElement("script"); o.type = "text/javascript"; o.async = !0; o.src = n + "?sdkid=" + e + "&lib=" + t; var a = d.getElementsByTagName("script")[0]; a.parentNode.insertBefore(o, a) }; ttq.load(TT); ttq.page(); }(window, d, "ttq");
  }

  // حدث موحّد يروح لكل الأدوات. الأحداث: whatsapp | call | request_click | form_start | lead
  // مابنبعتش أي بيانات شخصية أو صحية للأدوات دي (اسم الصفحة والخدمة بس).
  window.track = function (name, data) {
    // only the page and the channel are sent; never names, phone numbers, services or health details
    data = { page: (data && data.page) || location.pathname, channel: (data && data.channel) || "", lang: d.documentElement.lang || "" };
    var contact = name === "whatsapp" || name === "call";
    // standard GA4 names: click_whatsapp, click_call, generate_lead, view_service, form_start
    var ga = { whatsapp: "click_whatsapp", call: "click_call", lead: "generate_lead" }[name] || name;
    // the same event from the same element can't fire twice within 1.5s (double taps)
    var key = name + "|" + data.page, now = Date.now();
    window.__daLast = window.__daLast || {};
    if (window.__daLast[key] && now - window.__daLast[key] < 1500) return;
    window.__daLast[key] = now;
    try {
      dataLayer.push({ event: "da_" + name, da_event: ga, da_page: data.page, da_channel: data.channel, da_lang: data.lang });  // لـ GTM
      if (window.gtag) {
        gtag("event", ga, data);
        if (ADS && name === "lead" && c.GOOGLE_ADS_LEAD_LABEL) gtag("event", "conversion", { send_to: ADS + "/" + c.GOOGLE_ADS_LEAD_LABEL });
        if (ADS && contact && c.GOOGLE_ADS_CONTACT_LABEL) gtag("event", "conversion", { send_to: ADS + "/" + c.GOOGLE_ADS_CONTACT_LABEL });
      }
      if (window.fbq) {
        if (name === "lead") fbq("track", "Lead", data);
        else if (contact) fbq("track", "Contact", data);
        else if (name === "view_service") fbq("track", "ViewContent", data);
        else fbq("trackCustom", name, data);
      }
      if (window.snaptr) snaptr("track", name === "lead" ? "SIGN_UP" : contact ? "CUSTOM_EVENT_1" : "CUSTOM_EVENT_2", data);
      if (window.ttq) ttq.track(name === "lead" ? "SubmitForm" : contact ? "Contact" : "ClickButton", data);
      if (window.umami && umami.track) umami.track(ga, data);
    } catch (e) {}
  };
  // view_service: once per service page load (the page path names the service; nothing personal)
  d.addEventListener("DOMContentLoaded", function () {
    if (/\/services\/[^/]+\.html$/.test(location.pathname)) window.track("view_service", { page: location.pathname });
  });
})();
