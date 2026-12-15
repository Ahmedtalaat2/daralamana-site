/* Dar Alamana admin dashboard
   - Password login: the GitHub token (and the visitor counter key) are encrypted in admin/auth.json
   - Articles: JSON files in content/blog/{ar,en}/. Saving makes a commit on GitHub and the site rebuilds itself
   - Visitors: Umami (once connected from the dashboard) */
(function () {
  "use strict";
  var REPO = "Ahmedtalaat2/daralamana-site", BRANCH = "main";
  var AUTH_FILE = "static/admin/auth.json", CFG_FILE = "static/assets/js/config.js", IMG_DIR = "static/assets/img/blog", REDIR_FILE = "content/redirects.json";
  var API = window.GH_API || "https://api.github.com", UMAMI_API = window.UMAMI_API || "https://api.umami.is/v1";
  var KEY = "dar-admin", ITER = 600000;
  var SITE = new URL("../", location.href).href;            // site root
  var LANGS = { ar: "Arabic", en: "English" };
  var TZ = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Qatar"; } catch (e) { return "Asia/Qatar"; } })();
  var app = document.getElementById("app");

  /* ---------- language (English / Arabic) ----------
     Screens are written in English. In Arabic mode every text the dashboard shows is swapped
     for its Arabic version from i18n.js (window.DAR_AR) as soon as it appears on the page.
     Article titles and text are never touched (they are marked translate="no"). */
  var LANG_KEY = "dar-admin-lang", AR = window.DAR_AR || {};
  var LANG = (function () { try { return localStorage.getItem(LANG_KEY) === "ar" ? "ar" : "en"; } catch (e) { return "en"; } })();
  function tr(en, ar) { return LANG === "ar" ? ar : en; }
  function arText(s) {
    var k = s.replace(/\s+/g, " ").trim(); if (!k) return s;
    var v = AR[k]; if (v == null) return s;
    var lead = s.match(/^\s*/)[0], tail = s.match(/\s*$/)[0];
    return lead + v + tail;
  }
  var ATTRS = ["placeholder", "title", "aria-label", "data-ph"];
  function skipEl(el) { return !!(el && el.closest && el.closest('[translate="no"], [contenteditable="true"], .rte, script, style')); }
  function translate(node) {
    if (LANG !== "ar" || !node) return;
    if (node.nodeType === 3) { if (!skipEl(node.parentElement)) { var t = arText(node.nodeValue); if (t !== node.nodeValue) node.nodeValue = t; } return; }
    if (node.nodeType !== 1 || skipEl(node)) return;
    var els = [node].concat(Array.prototype.slice.call(node.querySelectorAll("[placeholder], [title], [aria-label], [data-ph]")));
    els.forEach(function (el) { if (skipEl(el)) return; ATTRS.forEach(function (a) { var v = el.getAttribute(a); if (v) { var t = arText(v); if (t !== v) el.setAttribute(a, t); } }); });
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (x) { if (!skipEl(x.parentElement)) { var t = arText(x.nodeValue); if (t !== x.nodeValue) x.nodeValue = t; } });
  }
  function applyLang() {
    document.documentElement.lang = LANG; document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
    document.title = tr("Dashboard | Dar Alamana", "لوحة التحكم | دار الأمانة");
  }
  function switchLang(L) { try { localStorage.setItem(LANG_KEY, L); } catch (e) {} location.reload(); }
  if (window.MutationObserver) new MutationObserver(function (ms) {
    if (LANG !== "ar") return;
    ms.forEach(function (m) {
      if (m.type === "characterData") translate(m.target);
      else if (m.type === "attributes") { if (!skipEl(m.target)) { var v = m.target.getAttribute(m.attributeName); if (v) { var t = arText(v); if (t !== v) m.target.setAttribute(m.attributeName, t); } } }
      else Array.prototype.forEach.call(m.addedNodes, translate);
    });
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  applyLang();
  function langBtn(cls) { return '<button type="button" data-act="lang" class="' + (cls || "") + '">' + ic("lang") + '<span translate="no">' + (LANG === "ar" ? "English" : "العربية") + "</span></button>"; }

  /* ---------- helpers ---------- */
  // Icons: Font Awesome Free 7 (solid + regular), CC BY 4.0 — https://fontawesome.com/license/free
  var ICONS = {"arrow":[512,"M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l370.7 0-105.4 105.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z"],"search":[512,"M416 208c0 45.9-14.9 88.3-40 122.7L502.6 457.4c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L330.7 376C296.3 401.1 253.9 416 208 416 93.1 416 0 322.9 0 208S93.1 0 208 0 416 93.1 416 208zM208 352a144 144 0 1 0 0-288 144 144 0 1 0 0 288z"],"grid":[448,"M384 96l-128 0 0 128 128 0 0-128zm64 128l0 192c0 35.3-28.7 64-64 64L64 480c-35.3 0-64-28.7-64-64L0 96C0 60.7 28.7 32 64 32l320 0c35.3 0 64 28.7 64 64l0 128zM64 288l0 128 128 0 0-128-128 0zm128-64l0-128-128 0 0 128 128 0zm64 64l0 128 128 0 0-128-128 0z"],
    "home":[512,"M277.8 8.6c-12.3-11.4-31.3-11.4-43.5 0l-224 208c-9.6 9-12.8 22.9-8 35.1S18.8 272 32 272l16 0 0 176c0 35.3 28.7 64 64 64l288 0c35.3 0 64-28.7 64-64l0-176 16 0c13.2 0 25-8.1 29.8-20.3s1.6-26.2-8-35.1l-224-208zM240 320l32 0c26.5 0 48 21.5 48 48l0 96-128 0 0-96c0-26.5 21.5-48 48-48z"],
    "posts":[512,"M0 416L0 120c0-13.3 10.7-24 24-24s24 10.7 24 24l0 288c0 13.3 10.7 24 24 24s24-10.7 24-24L96 96c0-35.3 28.7-64 64-64l288 0c35.3 0 64 28.7 64 64l0 320c0 35.3-28.7 64-64 64L64 480c-35.3 0-64-28.7-64-64zM160 128l0 64c0 17.7 14.3 32 32 32l64 0c17.7 0 32-14.3 32-32l0-64c0-17.7-14.3-32-32-32l-64 0c-17.7 0-32 14.3-32 32zm24 240c-13.3 0-24 10.7-24 24s10.7 24 24 24l240 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-240 0zm-24-72c0 13.3 10.7 24 24 24l240 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-240 0c-13.3 0-24 10.7-24 24zM360 176c-13.3 0-24 10.7-24 24s10.7 24 24 24l64 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-64 0z"],
    "plus":[448,"M256 64c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 160-160 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l160 0 0 160c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160 160 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-160 0 0-160z"],
    "edit":[512,"M352.9 21.2L308 66.1 445.9 204 490.8 159.1C504.4 145.6 512 127.2 512 108s-7.6-37.6-21.2-51.1L455.1 21.2C441.6 7.6 423.2 0 404 0s-37.6 7.6-51.1 21.2zM274.1 100L58.9 315.1c-10.7 10.7-18.5 24.1-22.6 38.7L.9 481.6c-2.3 8.3 0 17.3 6.2 23.4s15.1 8.5 23.4 6.2l127.8-35.5c14.6-4.1 27.9-11.8 38.7-22.6L412 237.9 274.1 100z"],
    "trash":[448,"M136.7 5.9C141.1-7.2 153.3-16 167.1-16l113.9 0c13.8 0 26 8.8 30.4 21.9L320 32 416 32c17.7 0 32 14.3 32 32s-14.3 32-32 32L32 96C14.3 96 0 81.7 0 64S14.3 32 32 32l96 0 8.7-26.1zM32 144l384 0 0 304c0 35.3-28.7 64-64 64L96 512c-35.3 0-64-28.7-64-64l0-304zm88 64c-13.3 0-24 10.7-24 24l0 192c0 13.3 10.7 24 24 24s24-10.7 24-24l0-192c0-13.3-10.7-24-24-24zm104 0c-13.3 0-24 10.7-24 24l0 192c0 13.3 10.7 24 24 24s24-10.7 24-24l0-192c0-13.3-10.7-24-24-24zm104 0c-13.3 0-24 10.7-24 24l0 192c0 13.3 10.7 24 24 24s24-10.7 24-24l0-192c0-13.3-10.7-24-24-24z"],
    "eye":[576,"M288 80C222.8 80 169.2 109.6 128.1 147.7 89.6 183.5 63 226 49.4 256 63 286 89.6 328.5 128.1 364.3 169.2 402.4 222.8 432 288 432s118.8-29.6 159.9-67.7C486.4 328.5 513 286 526.6 256 513 226 486.4 183.5 447.9 147.7 406.8 109.6 353.2 80 288 80zM95.4 112.6C142.5 68.8 207.2 32 288 32s145.5 36.8 192.6 80.6c46.8 43.5 78.1 95.4 93 131.1 3.3 7.9 3.3 16.7 0 24.6-14.9 35.7-46.2 87.7-93 131.1-47.1 43.7-111.8 80.6-192.6 80.6S142.5 443.2 95.4 399.4c-46.8-43.5-78.1-95.4-93-131.1-3.3-7.9-3.3-16.7 0-24.6 14.9-35.7 46.2-87.7 93-131.1zM288 336c44.2 0 80-35.8 80-80 0-29.6-16.1-55.5-40-69.3-1.4 59.7-49.6 107.9-109.3 109.3 13.8 23.9 39.7 40 69.3 40zm-79.6-88.4c2.5 .3 5 .4 7.6 .4 35.3 0 64-28.7 64-64 0-2.6-.2-5.1-.4-7.6-37.4 3.9-67.2 33.7-71.1 71.1zm45.6-115c10.8-3 22.2-4.5 33.9-4.5 8.8 0 17.5 .9 25.8 2.6 .3 .1 .5 .1 .8 .2 57.9 12.2 101.4 63.7 101.4 125.2 0 70.7-57.3 128-128 128-61.6 0-113-43.5-125.2-101.4-1.8-8.6-2.8-17.5-2.8-26.6 0-11 1.4-21.8 4-32 .2-.7 .3-1.3 .5-1.9 11.9-43.4 46.1-77.6 89.5-89.5z"],
    "menu":[448,"M0 96C0 78.3 14.3 64 32 64l384 0c17.7 0 32 14.3 32 32s-14.3 32-32 32L32 128C14.3 128 0 113.7 0 96zM0 256c0-17.7 14.3-32 32-32l384 0c17.7 0 32 14.3 32 32s-14.3 32-32 32L32 288c-17.7 0-32-14.3-32-32zM448 416c0 17.7-14.3 32-32 32L32 448c-17.7 0-32-14.3-32-32s14.3-32 32-32l384 0c17.7 0 32 14.3 32 32z"],
    "lock":[384,"M128 96l0 64 128 0 0-64c0-35.3-28.7-64-64-64s-64 28.7-64 64zM64 160l0-64C64 25.3 121.3-32 192-32S320 25.3 320 96l0 64c35.3 0 64 28.7 64 64l0 224c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 224c0-35.3 28.7-64 64-64z"],
    "out":[512,"M505 273c9.4-9.4 9.4-24.6 0-33.9L361 95c-6.9-6.9-17.2-8.9-26.2-5.2S320 102.3 320 112l0 80-112 0c-26.5 0-48 21.5-48 48l0 32c0 26.5 21.5 48 48 48l112 0 0 80c0 9.7 5.8 18.5 14.8 22.2s19.3 1.7 26.2-5.2L505 273zM160 96c17.7 0 32-14.3 32-32s-14.3-32-32-32L96 32C43 32 0 75 0 128L0 384c0 53 43 96 96 96l64 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-64 0c-17.7 0-32-14.3-32-32l0-256c0-17.7 14.3-32 32-32l64 0z"],
    "globe":[512,"M351.9 280l-190.9 0c2.9 64.5 17.2 123.9 37.5 167.4 11.4 24.5 23.7 41.8 35.1 52.4 11.2 10.5 18.9 12.2 22.9 12.2s11.7-1.7 22.9-12.2c11.4-10.6 23.7-28 35.1-52.4 20.3-43.5 34.6-102.9 37.5-167.4zM160.9 232l190.9 0C349 167.5 334.7 108.1 314.4 64.6 303 40.2 290.7 22.8 279.3 12.2 268.1 1.7 260.4 0 256.4 0s-11.7 1.7-22.9 12.2c-11.4 10.6-23.7 28-35.1 52.4-20.3 43.5-34.6 102.9-37.5 167.4zm-48 0C116.4 146.4 138.5 66.9 170.8 14.7 78.7 47.3 10.9 131.2 1.5 232l111.4 0zM1.5 280c9.4 100.8 77.2 184.7 169.3 217.3-32.3-52.2-54.4-131.7-57.9-217.3L1.5 280zm398.4 0c-3.5 85.6-25.6 165.1-57.9 217.3 92.1-32.7 159.9-116.5 169.3-217.3l-111.4 0zm111.4-48C501.9 131.2 434.1 47.3 342 14.7 374.3 66.9 396.4 146.4 399.9 232l111.4 0z"],
    "users":[640,"M320 16a104 104 0 1 1 0 208 104 104 0 1 1 0-208zM96 88a72 72 0 1 1 0 144 72 72 0 1 1 0-144zM0 416c0-70.7 57.3-128 128-128 12.8 0 25.2 1.9 36.9 5.4-32.9 36.8-52.9 85.4-52.9 138.6l0 16c0 11.4 2.4 22.2 6.7 32L32 480c-17.7 0-32-14.3-32-32l0-32zm521.3 64c4.3-9.8 6.7-20.6 6.7-32l0-16c0-53.2-20-101.8-52.9-138.6 11.7-3.5 24.1-5.4 36.9-5.4 70.7 0 128 57.3 128 128l0 32c0 17.7-14.3 32-32 32l-86.7 0zM472 160a72 72 0 1 1 144 0 72 72 0 1 1 -144 0zM160 432c0-88.4 71.6-160 160-160s160 71.6 160 160l0 16c0 17.7-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32l0-16z"],
    "chart":[512,"M64 64c0-17.7-14.3-32-32-32S0 46.3 0 64L0 400c0 44.2 35.8 80 80 80l400 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 416c-8.8 0-16-7.2-16-16L64 64zm406.6 86.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L320 210.7 262.6 153.4c-12.5-12.5-32.8-12.5-45.3 0l-96 96c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l73.4-73.4 57.4 57.4c12.5 12.5 32.8 12.5 45.3 0l128-128z"],
    "link":[576,"M419.5 96c-16.6 0-32.7 4.5-46.8 12.7-15.8-16-34.2-29.4-54.5-39.5 28.2-24 64.1-37.2 101.3-37.2 86.4 0 156.5 70 156.5 156.5 0 41.5-16.5 81.3-45.8 110.6l-71.1 71.1c-29.3 29.3-69.1 45.8-110.6 45.8-86.4 0-156.5-70-156.5-156.5 0-1.5 0-3 .1-4.5 .5-17.7 15.2-31.6 32.9-31.1s31.6 15.2 31.1 32.9c0 .9 0 1.8 0 2.6 0 51.1 41.4 92.5 92.5 92.5 24.5 0 48-9.7 65.4-27.1l71.1-71.1c17.3-17.3 27.1-40.9 27.1-65.4 0-51.1-41.4-92.5-92.5-92.5zM275.2 173.3c-1.9-.8-3.8-1.9-5.5-3.1-12.6-6.5-27-10.2-42.1-10.2-24.5 0-48 9.7-65.4 27.1L91.1 258.2c-17.3 17.3-27.1 40.9-27.1 65.4 0 51.1 41.4 92.5 92.5 92.5 16.5 0 32.6-4.4 46.7-12.6 15.8 16 34.2 29.4 54.6 39.5-28.2 23.9-64 37.2-101.3 37.2-86.4 0-156.5-70-156.5-156.5 0-41.5 16.5-81.3 45.8-110.6l71.1-71.1c29.3-29.3 69.1-45.8 110.6-45.8 86.6 0 156.5 70.6 156.5 156.9 0 1.3 0 2.6 0 3.9-.4 17.7-15.1 31.6-32.8 31.2s-31.6-15.1-31.2-32.8c0-.8 0-1.5 0-2.3 0-33.7-18-63.3-44.8-79.6z"],
    "image":[448,"M64 80c-8.8 0-16 7.2-16 16l0 320c0 8.8 7.2 16 16 16l320 0c8.8 0 16-7.2 16-16l0-320c0-8.8-7.2-16-16-16L64 80zM0 96C0 60.7 28.7 32 64 32l320 0c35.3 0 64 28.7 64 64l0 320c0 35.3-28.7 64-64 64L64 480c-35.3 0-64-28.7-64-64L0 96zm128 32a32 32 0 1 1 0 64 32 32 0 1 1 0-64zm136 72c8.5 0 16.4 4.5 20.7 11.8l80 136c4.4 7.4 4.4 16.6 .1 24.1S352.6 384 344 384l-240 0c-8.9 0-17.2-5-21.3-12.9s-3.5-17.5 1.6-24.8l56-80c4.5-6.4 11.8-10.2 19.7-10.2s15.2 3.8 19.7 10.2l17.2 24.6 46.5-79c4.3-7.3 12.2-11.8 20.7-11.8z"],
    "ul":[512,"M48 144a48 48 0 1 0 0-96 48 48 0 1 0 0 96zM192 64c-17.7 0-32 14.3-32 32s14.3 32 32 32l288 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L192 64zm0 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l288 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-288 0zm0 160c-17.7 0-32 14.3-32 32s14.3 32 32 32l288 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-288 0zM48 464a48 48 0 1 0 0-96 48 48 0 1 0 0 96zM96 256a48 48 0 1 0 -96 0 48 48 0 1 0 96 0z"],
    "ol":[512,"M0 72C0 58.8 10.7 48 24 48l48 0c13.3 0 24 10.7 24 24l0 104 24 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-96 0c-13.3 0-24-10.7-24-24s10.7-24 24-24l24 0 0-80-24 0C10.7 96 0 85.3 0 72zM30.4 301.2C41.8 292.6 55.7 288 70 288l4.9 0c33.7 0 61.1 27.4 61.1 61.1 0 19.6-9.4 37.9-25.2 49.4l-24 17.5 33.2 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-90.7 0C13.1 464 0 450.9 0 434.7 0 425.3 4.5 416.5 12.1 411l70.5-51.3c3.4-2.5 5.4-6.4 5.4-10.6 0-7.2-5.9-13.1-13.1-13.1L70 336c-3.9 0-7.7 1.3-10.8 3.6L38.4 355.2c-10.6 8-25.6 5.8-33.6-4.8S-1 324.8 9.6 316.8l20.8-15.6zM224 64l256 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32s14.3-32 32-32zm0 160l256 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32s14.3-32 32-32zm0 160l256 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32s14.3-32 32-32z"],
    "quote":[448,"M448 296c0 66.3-53.7 120-120 120l-8 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l8 0c30.9 0 56-25.1 56-56l0-8-64 0c-35.3 0-64-28.7-64-64l0-64c0-35.3 28.7-64 64-64l64 0c35.3 0 64 28.7 64 64l0 136zm-256 0c0 66.3-53.7 120-120 120l-8 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l8 0c30.9 0 56-25.1 56-56l0-8-64 0c-35.3 0-64-28.7-64-64l0-64c0-35.3 28.7-64 64-64l64 0c35.3 0 64 28.7 64 64l0 136z"],
    "phone":[384,"M16 64C16 28.7 44.7 0 80 0L304 0c35.3 0 64 28.7 64 64l0 384c0 35.3-28.7 64-64 64L80 512c-35.3 0-64-28.7-64-64L16 64zM128 440c0 13.3 10.7 24 24 24l80 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-80 0c-13.3 0-24 10.7-24 24zM304 64l-224 0 0 304 224 0 0-304z"],
    "rocket":[512,"M128 320L24.5 320c-24.9 0-40.2-27.1-27.4-48.5L50 183.3C58.7 168.8 74.3 160 91.2 160l95 0c76.1-128.9 189.6-135.4 265.5-124.3 12.8 1.9 22.8 11.9 24.6 24.6 11.1 75.9 4.6 189.4-124.3 265.5l0 95c0 16.9-8.8 32.5-23.3 41.2l-88.2 52.9c-21.3 12.8-48.5-2.6-48.5-27.4L192 384c0-35.3-28.7-64-64-64l-.1 0zM400 160a48 48 0 1 0 -96 0 48 48 0 1 0 96 0z"],
    "article":[384,"M64 48l112 0 0 88c0 39.8 32.2 72 72 72l88 0 0 240c0 8.8-7.2 16-16 16L64 464c-8.8 0-16-7.2-16-16L48 64c0-8.8 7.2-16 16-16zM224 67.9l92.1 92.1-68.1 0c-13.3 0-24-10.7-24-24l0-68.1zM64 0C28.7 0 0 28.7 0 64L0 448c0 35.3 28.7 64 64 64l256 0c35.3 0 64-28.7 64-64l0-261.5c0-17-6.7-33.3-18.7-45.3L242.7 18.7C230.7 6.7 214.5 0 197.5 0L64 0zm56 256c-13.3 0-24 10.7-24 24s10.7 24 24 24l144 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-144 0zm0 96c-13.3 0-24 10.7-24 24s10.7 24 24 24l144 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-144 0z"],
    "gear":[512,"M195.1 9.5C198.1-5.3 211.2-16 226.4-16l59.8 0c15.2 0 28.3 10.7 31.3 25.5L332 79.5c14.1 6 27.3 13.7 39.3 22.8l67.8-22.5c14.4-4.8 30.2 1.2 37.8 14.4l29.9 51.8c7.6 13.2 4.9 29.8-6.5 39.9L447 233.3c.9 7.4 1.3 15 1.3 22.7s-.5 15.3-1.3 22.7l53.4 47.5c11.4 10.1 14 26.8 6.5 39.9l-29.9 51.8c-7.6 13.1-23.4 19.2-37.8 14.4l-67.8-22.5c-12.1 9.1-25.3 16.7-39.3 22.8l-14.4 69.9c-3.1 14.9-16.2 25.5-31.3 25.5l-59.8 0c-15.2 0-28.3-10.7-31.3-25.5l-14.4-69.9c-14.1-6-27.2-13.7-39.3-22.8L73.5 432.3c-14.4 4.8-30.2-1.2-37.8-14.4L5.8 366.1c-7.6-13.2-4.9-29.8 6.5-39.9l53.4-47.5c-.9-7.4-1.3-15-1.3-22.7s.5-15.3 1.3-22.7L12.3 185.8c-11.4-10.1-14-26.8-6.5-39.9L35.7 94.1c7.6-13.2 23.4-19.2 37.8-14.4l67.8 22.5c12.1-9.1 25.3-16.7 39.3-22.8L195.1 9.5zM256.3 336a80 80 0 1 0 -.6-160 80 80 0 1 0 .6 160z"],
    "lang":[576,"M160 0c17.7 0 32 14.3 32 32l0 32 128 0c17.7 0 32 14.3 32 32s-14.3 32-32 32l-9.6 0-8.4 23.1c-16.4 45.2-41.1 86.5-72.2 122 14.2 8.8 29 16.6 44.4 23.5l50.4 22.4 62.2-140c5.1-11.6 16.6-19 29.2-19s24.1 7.4 29.2 19l128 288c7.2 16.2-.1 35.1-16.2 42.2s-35.1-.1-42.2-16.2l-20-45-157.5 0-20 45c-7.2 16.2-26.1 23.4-42.2 16.2s-23.4-26.1-16.2-42.2l39.8-89.5-50.4-22.4c-23-10.2-45-22.4-65.8-36.4-21.3 17.2-44.6 32.2-69.5 44.7L78.3 380.6c-15.8 7.9-35 1.5-42.9-14.3s-1.5-35 14.3-42.9l34.5-17.3c16.3-8.2 31.8-17.7 46.4-28.3-13.8-12.7-26.8-26.4-38.9-40.9L81.6 224.7c-11.3-13.6-9.5-33.8 4.1-45.1s33.8-9.5 45.1 4.1l10.2 12.2c11.5 13.9 24.1 26.8 37.4 38.7 27.5-30.4 49.2-66.1 63.5-105.4l.5-1.2-210.3 0C14.3 128 0 113.7 0 96S14.3 64 32 64l96 0 0-32c0-17.7 14.3-32 32-32zM416 270.8L365.7 384 466.3 384 416 270.8z"],
    "shield":[576,"M224 248a120 120 0 1 0 0-240 120 120 0 1 0 0 240zm-29.7 56C95.8 304 16 383.8 16 482.3 16 498.7 29.3 512 45.7 512l251.5 0C261 469.4 240 414.5 240 356.4l0-31.1c0-7.3 1-14.5 2.9-21.3l-48.6 0zm251 184.5l-13.3 6.3 0-188.1 96 32 0 19.6c0 55.8-32.2 106.5-82.7 130.3zM421.9 259.5l-112 37.3c-13.1 4.4-21.9 16.6-21.9 30.4l0 31.1c0 74.4 43 142.1 110.2 173.7l18.5 8.7c4.8 2.2 10 3.4 15.2 3.4s10.5-1.2 15.2-3.4l18.5-8.7C533 500.3 576 432.6 576 358.2l0-31.1c0-13.8-8.8-26-21.9-30.4l-112-37.3c-6.6-2.2-13.7-2.2-20.2 0z"],
    "user":[448,"M224 248a120 120 0 1 0 0-240 120 120 0 1 0 0 240zm-29.7 56C95.8 304 16 383.8 16 482.3 16 498.7 29.3 512 45.7 512l356.6 0c16.4 0 29.7-13.3 29.7-29.7 0-98.5-79.8-178.3-178.3-178.3l-59.4 0z"],
    "key":[512,"M336 352c97.2 0 176-78.8 176-176S433.2 0 336 0 160 78.8 160 176c0 18.7 2.9 36.8 8.3 53.7L7 391c-4.5 4.5-7 10.6-7 17l0 80c0 13.3 10.7 24 24 24l80 0c13.3 0 24-10.7 24-24l0-40 40 0c13.3 0 24-10.7 24-24l0-40 40 0c6.4 0 12.5-2.5 17-7l33.3-33.3c16.9 5.4 35 8.3 53.7 8.3zM376 96a40 40 0 1 1 0 80 40 40 0 1 1 0-80z"],
    "useradd":[640,"M285.7 304c98.5 0 178.3 79.8 178.3 178.3 0 16.4-13.3 29.7-29.7 29.7L77.7 512C61.3 512 48 498.7 48 482.3 48 383.8 127.8 304 226.3 304l59.4 0zM528 80c13.3 0 24 10.7 24 24l0 48 48 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-48 0 0 48c0 13.3-10.7 24-24 24s-24-10.7-24-24l0-48-48 0c-13.3 0-24-10.7-24-24s10.7-24 24-24l48 0 0-48c0-13.3 10.7-24 24-24zM256 248a120 120 0 1 1 0-240 120 120 0 1 1 0 240z"],
    "bars":[512,"M192 80c0-26.5 21.5-48 48-48l32 0c26.5 0 48 21.5 48 48l0 352c0 26.5-21.5 48-48 48l-32 0c-26.5 0-48-21.5-48-48l0-352zM0 272c0-26.5 21.5-48 48-48l32 0c26.5 0 48 21.5 48 48l0 160c0 26.5-21.5 48-48 48l-32 0c-26.5 0-48-21.5-48-48L0 272zM432 96l32 0c26.5 0 48 21.5 48 48l0 288c0 26.5-21.5 48-48 48l-32 0c-26.5 0-48-21.5-48-48l0-288c0-26.5 21.5-48 48-48z"],
    "check":[448,"M434.8 70.1c14.3 10.4 17.5 30.4 7.1 44.7l-256 352c-5.5 7.6-14 12.3-23.4 13.1s-18.5-2.7-25.1-9.3l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l101.5 101.5 234-321.7c10.4-14.3 30.4-17.5 44.7-7.1z"],
    "github":[448,"M80 104a24 24 0 1 0 0-48 24 24 0 1 0 0 48zm80-24c0 32.8-19.7 61-48 73.3l0 70.7 176 0c26.5 0 48-21.5 48-48l0-22.7c-28.3-12.3-48-40.5-48-73.3 0-44.2 35.8-80 80-80s80 35.8 80 80c0 32.8-19.7 61-48 73.3l0 22.7c0 61.9-50.1 112-112 112l-176 0 0 70.7c28.3 12.3 48 40.5 48 73.3 0 44.2-35.8 80-80 80S0 476.2 0 432c0-32.8 19.7-61 48-73.3l0-205.3C19.7 141 0 112.8 0 80 0 35.8 35.8 0 80 0s80 35.8 80 80zm232 0a24 24 0 1 0 -48 0 24 24 0 1 0 48 0zM80 456a24 24 0 1 0 0-48 24 24 0 1 0 0 48z"],
    "visit":[576,"M64 128a112 112 0 1 1 224 0 112 112 0 1 1 -224 0zM0 464c0-97.2 78.8-176 176-176s176 78.8 176 176l0 6c0 23.2-18.8 42-42 42L42 512c-23.2 0-42-18.8-42-42l0-6zM432 64a96 96 0 1 1 0 192 96 96 0 1 1 0-192zm0 240c79.5 0 144 64.5 144 144l0 22.4c0 23-18.6 41.6-41.6 41.6l-144.8 0c6.6-12.5 10.4-26.8 10.4-42l0-6c0-51.5-17.4-98.9-46.5-136.7 22.6-14.7 49.6-23.3 78.5-23.3z"]};
  function ic(n) { var x = ICONS[n]; return x ? '<svg class="i" viewBox="0 0 ' + x[0] + ' 512" aria-hidden="true"><path d="' + x[1] + '"/></svg>' : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  var AR_M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var AR_MA = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var LOC = LANG === "ar" ? "ar-u-nu-latn" : "en-GB";
  function fmtDate(iso) { var p = String(iso || "").split("-"); if (p.length < 3) return iso || ""; return LANG === "ar" ? (+p[2]) + " " + AR_MA[(+p[1]) - 1] + " " + p[0] : AR_M[(+p[1]) - 1] + " " + (+p[2]) + ", " + p[0]; }
  function num(n) { n = +n || 0; return n >= 10000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n); }
  function ago(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    var u = function (n, w) { return LANG === "ar" ? "منذ " + n + " " + { minute: "دقيقة", hour: "ساعة", day: "يوم" }[w] : n + " " + w + (n === 1 ? "" : "s") + " ago"; };
    if (s < 60) return tr("just now", "الآن"); if (s < 3600) return u(Math.round(s / 60), "minute");
    if (s < 86400) return u(Math.round(s / 3600), "hour"); return u(Math.round(s / 86400), "day");
  }
  function siteUrl(p) { return p && p.charAt(0) === "/" ? SITE + p.slice(1) : p; }
  function postUrl(p) { return SITE + (p.lang === "en" ? "en/" : "") + "blog/" + p.d.slug + ".html"; }

  var toastT;
  function toast(msg, bad, ms) {
    var t = $(".toast"); if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false;
    clearTimeout(toastT); if (ms !== 0) toastT = setTimeout(function () { t.hidden = true; }, ms || 3200);
  }
  function modal(html, onMount) {
    var m = document.createElement("div"); m.className = "modal"; m.innerHTML = '<div class="g-card" role="dialog" aria-modal="true">' + html + "</div>";
    document.body.appendChild(m);
    m.addEventListener("click", function (e) { if (e.target === m) close(); });
    function close() { m.remove(); }
    if (onMount) onMount(m.firstChild, close);
    var f = $("input, textarea", m); if (f) setTimeout(function () { f.focus(); }, 50);
    return close;
  }
  function confirmBox(title, text, okLabel, danger) {
    return new Promise(function (res) {
      modal('<h1>' + esc(title) + '</h1><p class="muted">' + esc(text) + '</p><div class="row"><button class="btn ' + (danger ? "danger solid" : "pri") + '" data-ok>' + esc(okLabel) + '</button><button class="btn ghost" data-no>Cancel</button></div>',
        function (box, close) {
          $("[data-ok]", box).onclick = function () { close(); res(true); };
          $("[data-no]", box).onclick = function () { close(); res(false); };
        });
    });
  }

  /* ---------- base64 / encryption ---------- */
  var enc = new TextEncoder(), dec = new TextDecoder();
  function bytesB64(u8) { var s = ""; for (var i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function b64Bytes(s) { return Uint8Array.from(atob(String(s).replace(/\s/g, "")), function (c) { return c.charCodeAt(0); }); }
  function textB64(t) { return bytesB64(enc.encode(t)); }
  function b64Text(s) { return dec.decode(b64Bytes(s)); }
  function blobB64(b) { return b.arrayBuffer().then(function (buf) { return bytesB64(new Uint8Array(buf)); }); }
  function keyFrom(pass, salt, iter) {
    return crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function unseal(box, pass) {
    return keyFrom(pass, b64Bytes(box.salt), box.iter).then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Bytes(box.iv) }, k, b64Bytes(box.data)); })
      .then(function (pt) { var t = dec.decode(pt); if (t.charAt(0) === "{") { try { return JSON.parse(t); } catch (e) {} } return { token: t }; });
  }

  /* ---------- team logins ----------
     auth.json (v3) = { v, iter, logins: { <hash of username>: {salt, iv, data} }, box: {iv, data} }
     - box is encrypted with one random team key K and holds { token, umami, users: [{id, u, name, role, perms}] }
     - each person's login entry holds K, encrypted with that person's own password
     - usernames are stored only as a hash, so the public file shows no names */
  function sha256hex(t) { return crypto.subtle.digest("SHA-256", enc.encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join(""); }); }
  function userId(u) { return sha256hex("dar-admin|" + String(u || "").trim().toLowerCase()); }
  function aesKey(raw) { return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]); }
  function lockData(raw, obj) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return aesKey(raw).then(function (k) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, enc.encode(JSON.stringify(obj))); })
      .then(function (ct) { return { iv: bytesB64(iv), data: bytesB64(new Uint8Array(ct)) }; });
  }
  function openData(raw, box) {
    return aesKey(raw).then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Bytes(box.iv) }, k, b64Bytes(box.data)); })
      .then(function (pt) { return JSON.parse(dec.decode(pt)); });
  }
  function wrapKey(raw, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return keyFrom(pass, salt, ITER).then(function (k) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, raw); })
      .then(function (ct) { return { iter: ITER, salt: bytesB64(salt), iv: bytesB64(iv), data: bytesB64(new Uint8Array(ct)) }; });
  }
  function unwrapKey(entry, pass) {
    return keyFrom(pass, b64Bytes(entry.salt), entry.iter || ITER).then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Bytes(entry.iv) }, k, b64Bytes(entry.data)); })
      .then(function (pt) { return new Uint8Array(pt); });
  }
  // a brand-new auth.json with one manager
  function newAuth(token, umami, username, name, pass) {
    var raw = crypto.getRandomValues(new Uint8Array(32));
    return userId(username).then(function (id) {
      var me = { id: id, u: username.trim(), name: name || username.trim(), role: "manager", perms: [] };
      var data = { token: token, umami: umami || "", users: [me] };
      return Promise.all([wrapKey(raw, pass), lockData(raw, data)]).then(function (a) {
        var j = { v: 3, logins: {}, box: a[1] }; j.logins[id] = a[0];
        return { j: j, raw: raw, data: data, me: me };
      });
    });
  }
  function writeAuth(j, msg, sha) { return putFile(AUTH_FILE, textB64(JSON.stringify(j, null, 2) + "\n"), msg, sha); }
  // fresh copy from GitHub (with its sha), decrypted with the team key
  function loadTeam() {
    return getFile(AUTH_FILE).then(function (f) {
      if (!f) throw new Error("no auth");
      var j = JSON.parse(f.text); if (!j.logins || !j.box) throw new Error("old auth");
      return openData(b64Bytes(S.vault.k), j.box).then(function (data) { return { sha: f.sha, j: j, data: data }; });
    });
  }
  function saveTeam(t, msg) {
    return lockData(b64Bytes(S.vault.k), t.data).then(function (box) { t.j.box = box; return writeAuth(t.j, msg, t.sha); })
      .then(function (sha) { t.sha = sha; return t; });
  }

  /* ---------- permissions ---------- */
  var PERMS = [
    ["dash", "See the dashboard and visitor numbers", "رؤية الرئيسية وأرقام الزوار"],
    ["posts", "See the list of articles", "رؤية قائمة المقالات"],
    ["write", "Write new articles and edit drafts", "كتابة مقالات جديدة وتعديل المسودات"],
    ["publish", "Publish articles on the website", "نشر المقالات على الموقع"],
    ["delete", "Delete articles", "حذف المقالات"],
    ["settings", "Change website settings (Google and Pixel codes)", "تغيير إعدادات الموقع (أكواد جوجل والبكسل)"]
  ];
  function me() { return (S.vault && S.vault.me) || null; }
  function isBoss() { return !!(me() && me().role === "manager"); }
  function can(p) {
    var m = me(); if (!m) return false; if (m.role === "manager") return true;
    var ps = m.perms || [];
    if (ps.indexOf(p) >= 0) return true;
    if (p === "posts") return ps.indexOf("write") >= 0 || ps.indexOf("publish") >= 0 || ps.indexOf("delete") >= 0;
    if (p === "write") return ps.indexOf("publish") >= 0;
    return false;
  }

  /* ---------- session ---------- */
  var S = { vault: null, posts: null, dirty: false };
  // The decrypted key lives only in this browser tab (sessionStorage) and expires after 8 hours.
  // Closing the tab logs you out. Nothing is kept in localStorage, where other pages of the site could read it.
  var SESSION_MS = 8 * 60 * 60 * 1000;
  function loadSession() {
    try { localStorage.removeItem(KEY); localStorage.removeItem("sveltia-cms.user"); } catch (e) {}  // clean up old long-lived logins
    try {
      var v = JSON.parse(sessionStorage.getItem(KEY) || "null");
      if (v && v.token && v.k && v.me && v.exp && v.exp > Date.now()) return v;
      sessionStorage.removeItem(KEY);
    } catch (e) {}
    return null;
  }
  function saveSession(v) {
    S.vault = v;
    try { var x = {}; for (var k in v) x[k] = v[k]; x.exp = (v.exp && v.exp > Date.now()) ? v.exp : Date.now() + SESSION_MS; S.vault.exp = x.exp; sessionStorage.setItem(KEY, JSON.stringify(x)); } catch (e) {}
  }
  function logout(msg) {
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); localStorage.removeItem("sveltia-cms.user"); if (msg) sessionStorage.setItem("gate-msg", msg); } catch (e) {}
    S.dirty = false; location.hash = ""; location.reload();
  }
  // re-read my role and permissions (the manager may have changed them, or removed me)
  function refreshMe() {
    return fetchAuthBox().then(function (j) {
      if (!j || !j.box || !S.vault) return;
      return openData(b64Bytes(S.vault.k), j.box).then(function (data) {
        var m = (data.users || []).filter(function (x) { return x.id === S.vault.me.id; })[0];
        if (!m || !j.logins[m.id]) return logout(tr("Your account was removed. Ask the manager.", "تم حذف حسابك. تواصل مع المدير."));
        var v = S.vault; v.me = m; v.token = data.token || v.token; v.umami = data.umami || ""; saveSession(v);
      });
    }).catch(function () {});
  }

  /* ---------- GitHub ---------- */
  function gh(path, opt) {
    opt = opt || {};
    var h = { Authorization: "Bearer " + S.vault.token, Accept: "application/vnd.github+json" };
    if (opt.body) h["Content-Type"] = "application/json";
    return fetch(API + path, { method: opt.method || "GET", headers: h, body: opt.body, cache: "no-store" }).then(function (r) {
      if (r.status === 401) { logout("The GitHub key stopped working. A manager needs to log in and update it."); throw new Error("401"); }
      return r;
    });
  }
  function contents(p) { return "/repos/" + REPO + "/contents/" + p.split("/").map(encodeURIComponent).join("/"); }
  function getFile(p) {
    return gh(contents(p) + "?ref=" + BRANCH).then(function (r) {
      if (r.status === 404) return null; if (!r.ok) throw new Error("gh " + r.status);
      return r.json().then(function (j) { return { sha: j.sha, text: b64Text(j.content || "") }; });
    });
  }
  function putFile(p, b64, msg, sha) {
    var body = { message: msg, branch: BRANCH, content: b64 }; if (sha) body.sha = sha;
    return gh(contents(p), { method: "PUT", body: JSON.stringify(body) }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { var e = new Error("gh " + r.status); e.status = r.status; e.detail = t; throw e; });
      return r.json().then(function (j) { return j.content.sha; });
    });
  }
  function delFile(p, sha, msg) {
    return gh(contents(p), { method: "DELETE", body: JSON.stringify({ message: msg, branch: BRANCH, sha: sha }) }).then(function (r) {
      if (!r.ok && r.status !== 404) throw new Error("gh " + r.status);
    });
  }
  function checkToken(token) {
    return fetch(API + "/repos/" + REPO, { headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" }, cache: "no-store" }).then(function (r) {
      if (r.status === 401) return "This GitHub key doesn’t work anymore. It may have expired or been deleted.";
      if (!r.ok) return "This GitHub key can’t open the website files.";
      return r.json().then(function (j) { return j.permissions && !j.permissions.push ? "This GitHub key can only read. It needs \"Contents: Read and write\"." : ""; });
    }).catch(function () { return ""; });
  }
  // The newest login file comes straight from GitHub (so a person the manager just added can log in at once).
  // If GitHub can't be reached, use the copy on the website (it is about 1 minute behind).
  function fetchAuthBox() {
    var site = function () { return fetch("auth.json?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    return fetch(API + "/repos/" + REPO + "/contents/" + AUTH_FILE + "?ref=" + BRANCH + "&t=" + Date.now(), { headers: { Accept: "application/vnd.github.raw+json" }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : site(); }).catch(site);
  }

  /* ---------- articles ---------- */
  function loadPosts(force) {
    if (S.posts && !force) return Promise.resolve(S.posts);
    var all = [];
    return Promise.all(["ar", "en"].map(function (L) {
      return gh(contents("content/blog/" + L) + "?ref=" + BRANCH).then(function (r) {
        if (r.status === 404) return; if (!r.ok) throw new Error("gh " + r.status);
        return r.json().then(function (list) {
          return Promise.all(list.filter(function (f) { return /\.json$/.test(f.name); }).map(function (f) {
            return getFile(f.path).then(function (x) {
              if (!x) return; var d; try { d = JSON.parse(x.text); } catch (e) { return; }
              d.slug = d.slug || f.name.replace(/\.json$/, "");
              all.push({ lang: L, path: f.path, sha: x.sha, d: d });
            });
          }));
        });
      });
    })).then(function () { S.posts = sortPosts(all); return S.posts; });
  }
  function sortPosts(a) { return a.sort(function (x, y) { return String(y.d.date || "").localeCompare(String(x.d.date || "")) || String(x.d.title).localeCompare(String(y.d.title)); }); }
  // staff without "publish" can only touch drafts, so a live article stays as the manager approved it
  function canEdit(p) { return can("write") && (!p || p.d.draft || can("publish")); }
  function findPost(L, slug) { return (S.posts || []).filter(function (p) { return p.lang === L && p.d.slug === slug; })[0]; }

  /* ---------- site update status ---------- */
  var deployTimer = null;
  function deployStatus() {
    return gh("/repos/" + REPO + "/actions/runs?per_page=1&branch=" + BRANCH).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j && j.workflow_runs && j.workflow_runs[0]; }).catch(function () { return null; });
  }
  function renderDeploy(el, run) {
    if (!el) return;
    if (!run) { el.innerHTML = '<span class="dot"></span><span class="muted">Can’t check the update status right now.</span>'; return; }
    var busy = run.status !== "completed", bad = !busy && run.conclusion !== "success";
    el.innerHTML = '<span class="dot' + (busy ? " run" : bad ? " bad" : "") + '"></span><span>' +
      (busy ? "The website is updating... (about 1 minute)" : bad ? "The last website update didn’t finish. Try saving again, or contact support." : tr("The website is up to date. Last update ", "الموقع محدّث. آخر تحديث ") + ago(run.updated_at)) + "</span>";
    return busy;
  }
  function watchDeploy() {
    clearTimeout(deployTimer);
    var tries = 0;
    (function tick() {
      deployStatus().then(function (run) {
        var busy = renderDeploy($("#deploy"), run);
        if ((busy || tries < 2) && tries++ < 30) deployTimer = setTimeout(tick, 8000);
      });
    })();
  }

  /* ---------- visitors (Umami) ---------- */
  function umamiId() { return (window.SITE_CONFIG && window.SITE_CONFIG.UMAMI_WEBSITE_ID) || ""; }
  function umamiShare() { var x = (window.SITE_CONFIG && window.SITE_CONFIG.UMAMI_SHARE_URL) || ""; return /^https:\/\/cloud\.umami\.is\/[\w\/-]+$/.test(x) ? x : ""; }
  function umamiOn() { return !!(umamiId() && S.vault && S.vault.umami); }
  // our own Umami server (Coolify): log in once, keep only the sign-in token (never the password)
  function umamiHost() { var x = (window.SITE_CONFIG && window.SITE_CONFIG.UMAMI_HOST) || ""; return /^https:\/\/[a-z0-9.-]+$/i.test(x) ? x.replace(/\/$/, "") : ""; }
  function umApi() { return umamiHost() ? umamiHost() + "/api" : UMAMI_API; }
  function umHeaders(key) { return umamiHost() ? { Authorization: "Bearer " + key, Accept: "application/json" } : { "x-umami-api-key": key, Accept: "application/json" }; }
  function um(path, q) {
    var qs = Object.keys(q || {}).map(function (k) { return k + "=" + encodeURIComponent(q[k]); }).join("&");
    return fetch(umApi() + "/websites/" + umamiId() + path + (qs ? "?" + qs : ""), { headers: umHeaders(S.vault.umami) })
      .then(function (r) { if (!r.ok) throw new Error("umami " + r.status); return r.json(); });
  }
  function val(x) { return x && typeof x === "object" ? +x.value || 0 : +x || 0; }
  function dayStart(daysAgo) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - daysAgo); return d.getTime(); }
  function metric(type, start) {
    var q = { startAt: start, endAt: Date.now(), type: type, limit: 6 };
    return um("/metrics", q).catch(function (e) { if (type === "path") { q.type = "url"; return um("/metrics", q); } throw e; });
  }

  /* ---------- layout ---------- */
  function allowedTabs() {
    return [["", "home", "Dashboard", "dash"], ["posts", "posts", "Articles", "posts"], ["new", "plus", "New article", "write"], ["settings", "gear", "Settings", "settings"], ["users", "users", "Team", "team"]]
      .filter(function (x) { return x[3] === "team" ? isBoss() : can(x[3]); });
  }
  // profile photo: a small square picture kept with the person's details (inside the locked team file)
  function okPhoto(x) { return typeof x === "string" && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/.test(x) && x.length < 120000; }
  function avaHtml(u, cls) {
    u = u || {};
    if (okPhoto(u.photo)) return '<span class="ava has-img' + (cls ? " " + cls : "") + '"><img src="' + u.photo + '" alt=""></span>';
    return '<span class="ava' + (cls ? " " + cls : "") + '" translate="no">' + esc(String(u.name || u.u || "?").trim().charAt(0).toUpperCase()) + "</span>";
  }
  // read a picture, cut the middle square, make it 256x256 (WebP, or JPEG where WebP can't be made)
  // choose a photo, then zoom and drag it inside a circle (like Instagram / Facebook); gives a 256x256 picture
  function photoFromFile(file) {
    return new Promise(function (ok, no) {
      if (!file || !/^image\//.test(file.type)) return no({ msg: tr("Please choose a photo (JPG, PNG or WebP).", "اختر صورة (JPG أو PNG أو WebP).") });
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { cropPhoto(img, url).then(ok, no); };
      img.onerror = function () { URL.revokeObjectURL(url); no({ msg: tr("This photo can’t be opened. Try another one.", "تعذّر فتح هذه الصورة. جرّب صورة أخرى.") }); };
      img.src = url;
    });
  }
  function cropPhoto(img, url) {
    return new Promise(function (ok, no) {
      var W = img.naturalWidth, H = img.naturalHeight, done = false;
      modal('<h1>Adjust your photo</h1><p class="muted" style="margin-top:-4px">Drag the photo to move it. Use the slider to zoom.</p>' +
        '<div class="crop" dir="ltr"><img class="crop-img" src="' + url + '" alt="" draggable="false"><div class="crop-ring"></div></div>' +
        '<div class="crop-zoom" dir="ltr"><button type="button" class="rb sm" id="cz-out" aria-label="Zoom out">−</button><input type="range" id="cz" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><button type="button" class="rb sm" id="cz-in" aria-label="Zoom in">+</button></div>' +
        '<div class="row"><button class="btn pri" id="cr-ok">Use this photo</button><button class="btn ghost" id="cr-no">Cancel</button></div>',
        function (box, close) {
          var area = $(".crop", box), pic = $(".crop-img", box), range = $("#cz", box);
          var V = area.clientWidth || 280, base = V / Math.min(W, H), z = 1, x = 0, y = 0;
          function sc() { return base * z; }
          function clamp() { var s = sc(); x = Math.min(0, Math.max(V - W * s, x)); y = Math.min(0, Math.max(V - H * s, y)); }
          function draw() { clamp(); var s = sc(); pic.style.width = W * s + "px"; pic.style.height = H * s + "px"; pic.style.transform = "translate(" + x + "px," + y + "px)"; }
          function zoomTo(nz, cx, cy) {
            nz = Math.max(1, Math.min(4, nz)); if (cx == null) { cx = V / 2; cy = V / 2; }
            var s0 = sc(), px = (cx - x) / s0, py = (cy - y) / s0; z = nz; var s1 = sc(); x = cx - px * s1; y = cy - py * s1;
            range.value = z; draw();
          }
          x = (V - W * base) / 2; y = (V - H * base) / 2; draw();
          // drag with mouse or finger, pinch with two fingers
          var pts = {}, last = null, pinch = null;
          function rel(e) { var r = area.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
          area.addEventListener("pointerdown", function (e) { area.setPointerCapture(e.pointerId); pts[e.pointerId] = rel(e); last = rel(e); pinch = null; e.preventDefault(); });
          area.addEventListener("pointermove", function (e) {
            if (!pts[e.pointerId]) return; pts[e.pointerId] = rel(e);
            var ids = Object.keys(pts);
            if (ids.length >= 2) {
              var a1 = pts[ids[0]], a2 = pts[ids[1]], d = Math.hypot(a1.x - a2.x, a1.y - a2.y), c = { x: (a1.x + a2.x) / 2, y: (a1.y + a2.y) / 2 };
              if (pinch) zoomTo(z * d / pinch, c.x, c.y);
              pinch = d; last = null; return;
            }
            var p2 = rel(e); if (last) { x += p2.x - last.x; y += p2.y - last.y; draw(); } last = p2;
          });
          function up(e) { delete pts[e.pointerId]; pinch = null; last = null; }
          area.addEventListener("pointerup", up); area.addEventListener("pointercancel", up);
          area.addEventListener("wheel", function (e) { e.preventDefault(); var c = rel(e); zoomTo(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), c.x, c.y); }, { passive: false });
          range.oninput = function () { zoomTo(+range.value); };
          $("#cz-in", box).onclick = function () { zoomTo(z + 0.25); };
          $("#cz-out", box).onclick = function () { zoomTo(z - 0.25); };
          function finish(v) { if (done) return; done = true; URL.revokeObjectURL(url); close(); v ? ok(v) : no({ msg: "" }); }
          $("#cr-no", box).onclick = function () { finish(null); };
          box.parentNode.addEventListener("click", function (e) { if (e.target === box.parentNode) finish(null); });
          $("#cr-ok", box).onclick = function () {
            var s = sc(), c = document.createElement("canvas"); c.width = c.height = 256;
            var g = c.getContext("2d"); g.imageSmoothingQuality = "high";
            g.drawImage(img, -x / s, -y / s, V / s, V / s, 0, 0, 256, 256);
            var d = c.toDataURL("image/webp", 0.85); if (!/^data:image\/webp/.test(d)) d = c.toDataURL("image/jpeg", 0.85);
            finish(d);
          };
        });
    });
  }
  // the photo picker used in "My photo" and in the team window
  function photoField(box, u, onChange) {
    var cur = okPhoto(u && u.photo) ? u.photo : "";
    var wrap = $(".ph-pick", box);
    function draw() {
      $(".ph-prev", wrap).innerHTML = avaHtml({ name: u && (u.name || u.u), photo: cur }, "xl");
      $(".ph-rm", wrap).hidden = !cur;
      onChange(cur);
    }
    $(".ph-file", wrap).onchange = function () {
      var f = this.files && this.files[0], err = $(".ph-err", wrap); this.value = ""; err.textContent = "";
      photoFromFile(f).then(function (d) { cur = d; draw(); }).catch(function (e) { err.textContent = (e && e.msg) || ""; });
    };
    $(".ph-rm", wrap).onclick = function () { cur = ""; draw(); };
    draw();
  }
  var PHOTO_FIELD = '<div class="fld ph-pick"><span>Photo</span><div class="ph-row"><span class="ph-prev"></span><div class="ph-btns">' +
    '<label class="btn sm">' + '<input type="file" class="ph-file" accept="image/*" hidden><span>Choose a photo</span></label>' +
    '<button type="button" class="btn sm ghost ph-rm">Remove photo</button></div></div><small class="ph-err err"></small></div>';
  function viewPhoto() {
    var m = me() || {}; if (!okPhoto(m.photo)) { location.hash = "#/account"; return; }
    modal('<div class="ph-view"><img src="' + m.photo + '" alt=""><b translate="no">' + esc(m.name || m.u || "") + "</b><small>" + roleName(m) + "</small></div>" +
      '<div class="row"><button class="btn pri" id="pv-ch">' + ic("image") + '<span>Change photo</span></button><button class="btn ghost" id="pv-no">Close</button></div>',
      function (box, close) { $("#pv-no", box).onclick = close; $("#pv-ch", box).onclick = function () { close(); location.hash = "#/account"; }; });
  }
  function viewVisitors() {
    var url = umamiShare();
    if (!url) { location.replace("#/"); return; }
    shell("visitors", '<div class="card vis-card"><div class="card-h"><h2>' + ic("chart") + tr("Visitor stats", "إحصائيات الزوار") + '</h2><a class="btn sm" href="' + esc(url) + '" target="_blank" rel="noopener">' + ic("arrow") + tr("Open full screen", "افتح في صفحة كاملة") + "</a></div>" +
      '<iframe class="vis-frame" src="' + esc(url) + '" title="Visitor stats" loading="lazy" referrerpolicy="no-referrer"></iframe></div>');
  }
  function viewAccount() {
    shell("account", loadingHtml());
    var m = me() || {}, boss = isBoss(), photo = m.photo || "";
    var chips = boss ? '<span class="tag">Everything</span>' : ((m.perms || []).length ? m.perms.map(function (p) { return '<span class="tag soft" translate="no">' + esc(permLabel(p)) + "</span>"; }).join("") : '<span class="tag draft">No access yet</span>');
    $("#main").innerHTML =
      '<div class="h"><div><h1>Account settings</h1><p>Your photo and name as the team sees them.</p></div></div>' +
      '<div class="grid g2 acc-grid">' +
      '<div class="card"><h2>' + ic("user") + "My profile</h2>" + PHOTO_FIELD +
      '<label class="fld"><span>Full name</span><input class="inp" id="a-name" maxlength="60" value="' + esc(m.name || "") + '"></label>' +
      '<div class="err" id="a-err"></div><div class="row"><button class="btn pri" id="a-ok">Save changes</button></div></div>' +
      '<div class="card"><h2>' + ic("lock") + "Login and access</h2>" +
      '<dl class="ro"><dt>Username</dt><dd dir="ltr" translate="no">@' + esc(m.u || "") + "</dd>" +
      "<dt>Password</dt><dd>••••••••••</dd>" +
      "<dt>Role</dt><dd>" + roleName(m) + "</dd>" +
      '<dt>What you can do</dt><dd><div class="chips2">' + chips + "</div></dd></dl>" +
      (boss
        ? '<div class="row wrap"><button class="btn" data-act="pass">' + ic("key") + '<span>Change my password</span></button><button class="btn" data-act="recovery">' + ic("lock") + '<span>Recovery code</span></button><a class="btn" href="#/users">' + ic("users") + "<span>Manage team</span></a></div>"
        : '<p class="note-lock">' + ic("lock") + "<span>Only a manager can change your username, password, role or what you can see. Ask your manager if something needs to change.</span></p>") +
      "</div></div>";
    photoField($("#main"), m, function (d) { photo = d; });
    $$("#main [data-act]").forEach(function (b) { b.onclick = function () { if (b.dataset.act === "pass") changePassword(); else makeRecovery(); }; });
    $("#a-ok").onclick = function () {
      var name = $("#a-name").value.replace(/\s+/g, " ").trim(), err = $("#a-err"), btn = this;
      if (!name) { err.textContent = "Please type your name."; return; }
      btn.disabled = true; err.textContent = "Saving...";
      teamChange(function (t2) {
        var rec = (t2.data.users || []).filter(function (x) { return x.id === m.id; })[0];
        if (!rec) throw { msg: tr("Your account was not found. Log out and in again.", "لم يتم العثور على حسابك. سجّل الخروج ثم ادخل مرة أخرى.") };
        rec.name = name; if (okPhoto(photo)) rec.photo = photo; else delete rec.photo;   // only name and photo: never role, perms or login
        S.vault.me.name = name; if (okPhoto(photo)) S.vault.me.photo = photo; else delete S.vault.me.photo;
      }, "Update my profile").then(function () { saveSession(S.vault); toast("Saved ✓"); viewAccount(); })
        .catch(function (e) { btn.disabled = false; err.textContent = (e && e.msg) || "Couldn’t save. Check your internet and try again."; });
    };
  }
  function roleName(m) { return m && m.role === "manager" ? tr("Manager", "مدير") : tr("Staff", "موظف"); }
  function shell(active, inner) {
    var tabs = allowedTabs();
    function links(skipNew) {
      return tabs.filter(function (x) { return !(skipNew && x[0] === "new"); }).map(function (x) {
        var on = x[0] === "new" ? active === "edit" && location.hash === "#/new" : active === x[0];
        return '<a href="#/' + x[0] + '" class="' + (on ? "on" : "") + '">' + ic(x[1]) + "<span>" + x[2] + '</span><i class="go">' + ic("arrow") + "</i></a>";
      }).join("");
    }
    var logo = '<span class="logo-chip"><img src="../assets/img/logo-icon.png" alt=""></span>';
    var m = me() || {};
    var avatar = avaHtml(m);
    var hasPh = okPhoto(m.photo);
    var who = '<div class="who who2"><button type="button" class="ava-btn" data-act="' + (hasPh ? "photo-view" : "account") + '" aria-label="' + (hasPh ? "View photo" : "Account settings") + '">' + avaHtml(m, "lg") + "</button>" +
      '<span><b translate="no">' + esc(m.name || m.u || "") + '</b><small><span dir="ltr" translate="no">@' + esc(m.u || "") + "</span> · " + roleName(m) + "</small></span></div>";
    var menuItems = who +
      '<a href="#/account" class="acc-link">' + ic("gear") + '<span>Account settings</span></a>' +
      (isBoss() ? '<button data-act="umami">' + ic("bars") + "<span>" + (umamiOn() ? "Visitor counter" : "Connect visitor counter") + "</span></button>" : "") +
      '<a href="' + SITE + '" target="_blank" rel="noopener">' + ic("globe") + '<span>Open website</span></a>' +
      langBtn() + '<button data-act="out" class="red">' + ic("out") + '<span>Log out</span></button>';
    var menuCore = menuItems;
    var d = new Date(), hour = d.getHours();
    var hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    var canWrite = can("write");
    app.innerHTML =
      '<div class="mtop">' + logo + '<b>Dar Alamana</b><span class="sp"></span>' +
      (canWrite ? '<a class="btn pri add" href="#/new" aria-label="New article">' + ic("plus") + "</a>" : "") +
      '<div class="menu"><button class="btn icon" id="menu-btn" aria-label="Menu" aria-haspopup="true">' + ic("menu") + '</button><div class="menu-pop nav acc-pop" id="menu-pop" hidden>' + menuItems + "</div></div></div>" +
      '<aside class="side side2">' +
      '<a class="brand2" href="#/" aria-label="Dar Alamana"><img src="../assets/img/logo-h.webp" alt="Dar Alamana" translate="no"></a>' +
      '<nav class="nav">' + links() + "</nav>" +
      '<span class="sp"></span>' +
      '<div class="lseg" role="group" aria-label="Language"><button type="button" data-l="ar"' + (LANG === "ar" ? ' class="on"' : "") + '>عربي</button><button type="button" data-l="en"' + (LANG === "en" ? ' class="on"' : "") + '>ENGLISH</button></div>' +
      '<div class="acct2"><button type="button" class="acct-btn" id="acct-btn" aria-haspopup="true">' + avatar + '<span><b translate="no">' + esc(m.name || m.u || "") + "</b><small>" + roleName(m) + "</small></span></button>" +
      '<button type="button" class="acct-out" data-act="out" aria-label="Log out" title="Log out">' + ic("out") + "</button>" +
      '<div class="menu-pop nav up acc-pop" id="acct-pop" hidden>' + menuCore + "</div></div></aside>" +
      '<div class="colm"><div class="topbar">' +
      (can("posts") ? '<form class="search" id="q-form" role="search">' + ic("search") + '<input id="q-in" type="search" placeholder="Search articles..." autocomplete="off"></form>' : '<span class="sp"></span>') +
      '<button class="rb" data-act="lang" aria-label="Language" title="Language">' + ic("lang") + "</button>" +
      '<div class="menu"><button class="rb' + (okPhoto(m.photo) ? " rb-ph" : "") + '" id="me-btn" aria-label="My account" aria-haspopup="true">' + (okPhoto(m.photo) ? '<img src="' + m.photo + '" alt="">' : ic("user")) + '</button><div class="menu-pop nav acc-pop" id="me-pop" hidden>' + menuItems + "</div></div></div>" +
      '<header class="top"><div class="hi"><h1><span class="hello">' + hello + "</span>" + tr(", ", "، ") + '<span translate="no">' + esc(m.name || "Dar Alamana") + "</span></h1><p>" + d.toLocaleDateString(LOC, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + "</p></div>" +
      "</header>" +
      '<main id="main">' + inner + "</main></div>" +
      (tabs.length > 1 ? '<nav class="btab">' + links(true) + "</nav>" : "");
    var pop = $("#menu-pop"), pop2 = $("#me-pop"), pop3 = $("#acct-pop");
    $("#menu-btn").onclick = function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; };
    $("#me-btn").onclick = function (e) { e.stopPropagation(); pop2.hidden = !pop2.hidden; };
    $("#acct-btn").onclick = function (e) { e.stopPropagation(); pop3.hidden = !pop3.hidden; };
    $$(".lseg button").forEach(function (b) { b.onclick = function () { if (b.dataset.l !== LANG) switchLang(b.dataset.l); }; });
    document.onclick = function () { pop.hidden = true; pop2.hidden = true; pop3.hidden = true; };
    $$(".acc-pop a").forEach(function (x) { x.addEventListener("click", function () { pop.hidden = true; pop2.hidden = true; pop3.hidden = true; }); });
    if ($("#q-form")) $("#q-form").onsubmit = function (e) { e.preventDefault(); listState.q = $("#q-in").value.trim(); if (location.hash === "#/posts") viewPosts(); else location.hash = "#/posts"; };
    $$("[data-act]").forEach(function (b) {
      b.onclick = function () {
        pop.hidden = true; pop2.hidden = true; pop3.hidden = true; var a = b.dataset.act;
        if (a === "pass") changePassword(); else if (a === "account") location.hash = "#/account"; else if (a === "photo-view") viewPhoto(); else if (a === "recovery") makeRecovery(); else if (a === "umami") setupUmami(); else if (a === "lang") switchLang(LANG === "ar" ? "en" : "ar");
        else confirmBox("Log out?", "You will need your username and password to log in again.", "Log out").then(function (ok) { if (ok) logout(); });
      };
    });
    document.body.classList.toggle("editing", active === "edit");
    document.body.classList.toggle("dash", active === "");
    document.body.classList.toggle("no-btab", tabs.length <= 1);
    window.scrollTo(0, 0);
  }
  function loadingHtml(t) { return '<div class="loading"><span class="spin"></span>' + (t || "Loading...") + "</div>"; }

  /* ---------- home ---------- */
  var RANGE = 14;
  function viewDash() {
    shell("", loadingHtml());
    loadPosts().then(function (posts) {
      var live = posts.filter(function (p) { return !p.d.draft; }), drafts = posts.length - live.length;
      var ar = live.filter(function (p) { return p.lang === "ar"; }).length, en = live.length - ar;
      var u = umamiOn(), sh = !u && umamiShare();
      var stat = function (cls, icon, k, id, tag) { return '<div class="card stat ' + cls + '"><div class="k">' + ic(icon) + "<span>" + k + '</span><span class="pt">' + tag + '</span></div><div class="v" id="' + id + '">' + (u ? "…" : "—") + '</div><div class="s" id="' + id + '-s">' + (u ? "" : sh ? '<a href="#/visitors">' + tr("See visitor stats", "شوف الإحصائيات") + "</a>" : "Not connected yet") + "</div></div>"; };
      var waiting = function (id) { return '<div id="' + id + '">' + (u ? loadingHtml("") : '<p class="muted" style="margin:0">' + (sh ? '<a href="#/visitors">' + tr("Open visitor stats", "افتح إحصائيات الزوار") + "</a>" : "Connect the visitor counter to see this.") + "</p>") + "</div>"; };
      var tiles = posts.slice(0, 2).map(function (p) {
        return '<a class="tile" href="' + (canEdit(p) ? "#/edit/" + p.lang + "/" + encodeURIComponent(p.d.slug) + '"' : esc(postUrl(p)) + '" target="_blank" rel="noopener"') + '><img src="' + esc(siteUrl(p.d.image || "/assets/img/vitals.webp")) + '" alt="" loading="lazy">' +
          '<b translate="no" dir="' + (p.lang === "en" ? "ltr" : "rtl") + '">' + esc(p.d.title) + '</b><small>' + (p.d.draft ? '<span class="tag draft">Draft</span>' : '<span class="tag live">Live</span>') + esc(fmtDate(p.d.date)) + "</small></a>";
      }).join("");
      var h =
        '<div class="grid g4">' +
        stat("pur", "users", "Visitors", "st-today", "Today") +
        stat("", "visit", "Visitors", "st-week", "7 days") +
        stat("", "eye", "Page views", "st-month", "30 days") +
        '<div class="card stat"><div class="k">' + ic("article") + '<span>Published articles</span><span class="pt">Live</span></div><div class="v">' + live.length + '</div><div class="s">' + tr("Arabic ", "عربي ") + ar + tr(" · English ", " · إنجليزي ") + en + (drafts ? " · " + drafts + tr(" draft" + (drafts > 1 ? "s" : ""), " مسودة") : "") + "</div></div></div>" +
        '<div class="grid g3 sec">' +
        '<div class="card glow"><div class="cta-ic">' + ic(sh || (!u && isBoss()) ? "chart" : "plus") + "</div>" + (sh
          ? '<h2>See who visits your website</h2><p>' + tr("Visitors, pages, countries and devices, all in one page.", "الزوار والصفحات والدول والأجهزة في صفحة واحدة.") + '</p><a class="btn pri" href="#/visitors">' + ic("chart") + "<span>" + tr("Open visitor stats", "افتح إحصائيات الزوار") + "</span></a>"
          : !u && isBoss()
          ? '<h2>See who visits your website</h2><p>Connect the free visitor counter once. Then all your numbers show up right here.</p><button class="btn pri" id="go-umami">' + ic("chart") + "<span>Connect visitor counter</span></button>"
          : can("write") ? '<h2>Share something helpful</h2><p>New articles help families find you on Google. Write one in a few minutes.</p><a class="btn pri" href="#/new">' + ic("plus") + "<span>Write a new article</span></a>"
          : '<h2>Welcome to the dashboard</h2><p>Here you can follow the website visitors and the latest articles.</p><a class="btn pri" href="' + SITE + '" target="_blank" rel="noopener">' + ic("globe") + "<span>Open website</span></a>") + "</div>" +
        '<div class="card"><h2>' + ic("eye") + 'Top pages <small class="muted">· 30 days</small></h2>' + waiting("u-pages") + "</div>" +
        '<div class="card wide"><div class="card-h"><h2>' + ic("posts") + 'Latest articles</h2>' + (can("posts") ? '<a class="rb sm" href="#/posts" title="See all" aria-label="See all">' + ic("arrow") + "</a>" : "") + '</div>' +
        (tiles ? '<div class="tiles">' + tiles + "</div>" : '<p class="muted">No articles yet.</p>') + "</div></div>" +
        '<div class="dash-more"><div class="card sec"><div class="card-h"><h2>' + ic("chart") + 'Website traffic</h2><div class="pills" id="rng">' +
        [[7, "7D"], [14, "14D"], [30, "1M"], [90, "3M"]].map(function (r) { return '<button class="pill' + (r[0] === RANGE ? " on" : "") + '" data-r="' + r[0] + '">' + r[1] + "</button>"; }).join("") +
        "</div></div>" + (u ? '<div id="u-chart">' + loadingHtml("") + "</div>" : '<div class="note">Your daily visitors will show here as a chart once the visitor counter is connected.</div>') + "</div>" +
        '<div class="grid g3 sec">' +
        '<div class="card"><h2>' + ic("link") + 'Where visitors come from <small class="muted">· 30 days</small></h2>' + waiting("u-refs") + "</div>" +
        '<div class="card"><h2>' + ic("phone") + 'Devices <small class="muted">· 30 days</small></h2>' + waiting("u-dev") + "</div>" +
        '<div class="card wide"><h2>' + ic("rocket") + 'Website status</h2><div class="deploy" id="deploy"><span class="dot run"></span><span class="muted">Checking...</span></div>' +
        '<p class="muted" style="font-size:13.5px;margin:12px 0 14px">Articles you save show up on the website in about 1 minute.</p>' +
        '<a class="btn sm" href="' + SITE + '" target="_blank" rel="noopener">' + ic("globe") + "Open website</a></div></div></div>";
      $("#main").innerHTML = h;
      if ($("#go-umami")) $("#go-umami").onclick = setupUmami;
      $$("#rng .pill").forEach(function (b) {
        b.onclick = function () { if (!u) return isBoss() ? setupUmami() : null; RANGE = +b.dataset.r; $$("#rng .pill").forEach(function (x) { x.classList.toggle("on", x === b); }); loadChart(); };
      });
      watchDeploy();
      if (u) loadVisitors();
    }).catch(failView);
  }
  function loadVisitors() {
    var now = Date.now();
    function set(id, v, s) { var el = $("#" + id); if (el) el.textContent = v; if (s != null && $("#" + id + "-s")) $("#" + id + "-s").textContent = s; }
    var fail = function () { set("st-today", "—", "Couldn’t load"); };
    um("/stats", { startAt: dayStart(0), endAt: now }).then(function (s) { set("st-today", num(val(s.visitors)), num(val(s.pageviews)) + tr(" page views", " مشاهدة")); }).catch(fail);
    um("/stats", { startAt: dayStart(6), endAt: now }).then(function (s) { set("st-week", num(val(s.visitors)), num(val(s.pageviews)) + tr(" page views", " مشاهدة")); }).catch(function () { set("st-week", "—"); });
    um("/stats", { startAt: dayStart(29), endAt: now }).then(function (s) { set("st-month", num(val(s.pageviews)), num(val(s.visitors)) + tr(" visitors", " زائر")); }).catch(function () { set("st-month", "—"); });
    loadChart();
    var start30 = dayStart(29);
    function list(id, type, label, icon, bars) {
      metric(type, start30).then(function (rows) {
        var el = $("#" + id); if (!el) return;
        if (!rows || !rows.length) { el.innerHTML = '<p class="muted" style="margin:0">No data yet.</p>'; return; }
        var total = rows.reduce(function (a, r) { return a + (+r.y || 0); }, 0) || 1;
        el.innerHTML = '<ul class="rank">' + rows.slice(0, bars ? 5 : 5).map(function (r) {
          var pct = Math.round((+r.y || 0) / total * 100);
          return '<li><span class="ri">' + ic(icon(r.x)) + '</span><span class="t">' + esc(label(r.x)) + (bars ? '<span class="bar"><i style="width:' + pct + '%"></i></span>' : "") + '</span><span class="n">' + num(r.y) + (bars ? "<small>" + pct + "%</small>" : "") + "</span></li>";
        }).join("") + "</ul>";
      }).catch(function () { var el = $("#" + id); if (el) el.innerHTML = '<p class="muted" style="margin:0">Couldn’t load. Check the visitor counter in the menu.</p>'; });
    }
    list("u-pages", "path", pageName, function (x) { return /blog\//.test(x) ? "article" : "globe"; }, false);
    list("u-refs", "referrer", refName, function () { return "link"; }, true);
    list("u-dev", "device", function (x) { return { mobile: "Phone", desktop: "Computer", laptop: "Laptop", tablet: "Tablet" }[x] || x || "Unknown"; }, function (x) { return x === "mobile" || x === "tablet" ? "phone" : "chart"; }, true);
  }
  var chartCache = {};
  function loadChart() {
    var el = $("#u-chart"); if (!el) return;
    var n = RANGE, key = n + ":" + dayStart(0);
    var draw = function (days) { var e2 = $("#u-chart"); if (e2 && RANGE === n) lineChart(e2, days); };
    if (chartCache[key]) return draw(chartCache[key]);
    el.innerHTML = loadingHtml("");
    um("/pageviews", { startAt: dayStart(n - 1), endAt: Date.now(), unit: "day", timezone: TZ }).then(function (r) {
      var m = {}; (r.pageviews || []).forEach(function (p) { m[String(p.x).slice(0, 10)] = +p.y || 0; });
      var days = []; for (var i = n - 1; i >= 0; i--) { var d = new Date(dayStart(i)); days.push({ d: d, y: m[d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate())] || 0 }); }
      chartCache[key] = days; draw(days);
    }).catch(function () { var e2 = $("#u-chart"); if (e2) e2.innerHTML = '<p class="note amber">Can’t load visitor numbers right now. Check the visitor counter in the menu.</p>'; });
  }
  function lineChart(el, pts) {
    el.innerHTML = '<div class="lc"></div><div class="lc-x"></div>';
    var box = $(".lc", el), W = Math.max(280, box.clientWidth), H = box.clientHeight, L = 38, T = 14, B = 10, R = 8;
    var max = Math.max.apply(null, pts.map(function (p) { return p.y; }).concat([4]));
    var step = Math.pow(10, Math.floor(Math.log10(max))); var top = Math.ceil(max / step) * step; if (top / step < 3) { step /= 2; top = Math.ceil(max / step) * step; }
    var X = function (i) { return L + (W - L - R) * (pts.length === 1 ? .5 : i / (pts.length - 1)); }, Y = function (v) { return T + (H - T - B) * (1 - v / top); };
    var xy = pts.map(function (p, i) { return [X(i), Y(p.y)]; });
    var line = "M" + xy[0][0] + "," + xy[0][1];
    for (var i = 1; i < xy.length; i++) { var a = xy[i - 1], b = xy[i], mx = (a[0] + b[0]) / 2; line += " C" + mx + "," + a[1] + " " + mx + "," + b[1] + " " + b[0] + "," + b[1]; }
    var area = line + " L" + xy[xy.length - 1][0] + "," + (H - B) + " L" + xy[0][0] + "," + (H - B) + " Z";
    var grid = ""; for (var v = 0; v <= top; v += step) { var y = Y(v); grid += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#ECE7F6"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" fill="#9A92AE" font-size="11" text-anchor="end">' + num(v) + "</text>"; }
    box.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-label="Page views per day"><defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9B78D7" stop-opacity=".35"/><stop offset="1" stop-color="#5A3E98" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="gl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5A3E98"/><stop offset="1" stop-color="#9B78D7"/></linearGradient></defs>' + grid +
      '<path d="' + area + '" fill="url(#ga)"/><path d="' + line + '" fill="none" stroke="url(#gl)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<line id="lc-v" y1="' + T + '" y2="' + (H - B) + '" stroke="rgba(90,62,152,.35)" stroke-dasharray="3 4"/><circle id="lc-d" r="6" fill="#fff" stroke="#5A3E98" stroke-width="3"/></svg><div class="tip" id="lc-t"></div>';
    var xs = $(".lc-x", el), every = Math.ceil(pts.length / 7);
    xs.innerHTML = pts.map(function (p, i) { return i % every === 0 || i === pts.length - 1 ? "<span>" + p.d.getDate() + " " + (LANG === "ar" ? AR_MA : AR_M)[p.d.getMonth()] + "</span>" : ""; }).join("");
    function show(i) {
      var p = pts[i], q = xy[i];
      $("#lc-v").setAttribute("x1", q[0]); $("#lc-v").setAttribute("x2", q[0]); $("#lc-d").setAttribute("cx", q[0]); $("#lc-d").setAttribute("cy", q[1]);
      var t = $("#lc-t"); t.style.left = Math.min(Math.max(q[0], 60), W - 60) + "px"; t.style.top = q[1] + "px"; t.classList.toggle("below", q[1] < 70);
      t.innerHTML = "<span>" + p.d.toLocaleDateString(LOC, { weekday: "short", day: "numeric", month: "short" }) + "</span><b>" + p.y + tr(" page view" + (p.y === 1 ? "" : "s"), " مشاهدة") + "</b>";
    }
    var best = 0; pts.forEach(function (p, i) { if (p.y >= pts[best].y) best = i; }); show(best);
    box.addEventListener("pointermove", function (e) { var r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; var i = Math.round((x - L) / ((W - L - R) / Math.max(1, pts.length - 1))); show(Math.max(0, Math.min(pts.length - 1, i))); });
    clearTimeout(lineChart.t);
    window.onresize = function () { clearTimeout(lineChart.t); lineChart.t = setTimeout(function () { var e2 = $("#u-chart"); if (e2 && $(".lc", e2) && Math.abs($(".lc", e2).clientWidth - W) > 20) lineChart(e2, pts); }, 200); };
  }
  function pageName(x) {
    var p = String(x || "/").replace(/^\/daralamana-site/, "").replace(/\.html$/, "").replace(/\/index$/, "/") || "/";
    var map = { "/": "Home (Arabic)", "/en/": "Home (English)", "/blog": "Blog (Arabic)", "/en/blog": "Blog (English)", "/services": "Services", "/en/services": "Services (English)", "/request": "Request a nurse", "/en/request": "Request a nurse (English)", "/contact": "Contact", "/en/contact": "Contact (English)", "/faq": "FAQ", "/en/faq": "FAQ (English)", "/about": "About", "/en/about": "About (English)", "/careers": "Careers", "/en/careers": "Careers (English)" };
    if (map[p]) return map[p];
    var m = p.match(/^\/(en\/)?blog\/(.+)$/);
    if (m) { var post = findPost(m[1] ? "en" : "ar", m[2]); return tr("Article: ", "مقال: ") + (post ? post.d.title : m[2]); }
    return p;
  }
  function refName(x) {
    if (!x) return "Direct (typed or saved link)";
    var h = String(x).replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    var map = { "google": "Google", "instagram": "Instagram", "l.instagram": "Instagram", "facebook": "Facebook", "l.facebook": "Facebook", "m.facebook": "Facebook", "t.co": "X (Twitter)", "x": "X (Twitter)", "wa.me": "WhatsApp", "whatsapp": "WhatsApp", "tiktok": "TikTok", "snapchat": "Snapchat", "bing": "Bing", "linkedin": "LinkedIn", "youtube": "YouTube" };
    var base = h.replace(/\.(com|net|org|co|qa|ae|sa)(\.[a-z]+)?$/, "");
    return map[base] || map[base.split(".").pop()] || h;
  }

  /* ---------- all articles ---------- */
  var listState = { q: "", f: "all" };
  function viewPosts() {
    shell("posts", loadingHtml());
    loadPosts().then(function () {
      $("#main").innerHTML = '<div class="h"><div><h1>All articles</h1><p id="p-count"></p></div>' + (can("write") ? '<a class="btn pri" href="#/new">' + ic("plus") + '<span>New article</span></a>' : "") + '</div>' +
        '<div class="tools"><input class="inp" id="p-q" type="search" placeholder="Search titles..." value="' + esc(listState.q) + '">' +
        '<div class="chips" id="p-f">' + [["all", "All"], ["ar", "Arabic"], ["en", "English"], ["draft", "Drafts"]].map(function (c) { return '<button class="chip' + (listState.f === c[0] ? " on" : "") + '" data-f="' + c[0] + '">' + c[1] + "</button>"; }).join("") + "</div></div>" +
        '<div class="plist" id="p-list"></div>';
      $("#p-q").oninput = function () { listState.q = this.value; drawList(); };
      $$("#p-f .chip").forEach(function (b) { b.onclick = function () { listState.f = b.dataset.f; $$("#p-f .chip").forEach(function (x) { x.classList.toggle("on", x === b); }); drawList(); }; });
      drawList();
    }).catch(failView);
  }
  function drawList() {
    var q = listState.q.trim().toLowerCase(), f = listState.f;
    var rows = S.posts.filter(function (p) {
      if (f === "ar" || f === "en") { if (p.lang !== f) return false; } else if (f === "draft" && !p.d.draft) return false;
      return !q || (String(p.d.title) + " " + String(p.d.description || "")).toLowerCase().indexOf(q) >= 0;
    });
    $("#p-count").textContent = S.posts.length + tr(S.posts.length === 1 ? " article" : " articles", " مقال") + (rows.length !== S.posts.length ? tr(" · showing ", " · المعروض ") + rows.length : "");
    var el = $("#p-list");
    if (!rows.length) { el.innerHTML = '<div class="card empty">' + (S.posts.length ? "No articles match your search." : "No articles yet. Tap \"New article\" to write your first one.") + "</div>"; return; }
    el.innerHTML = rows.map(function (p, i) {
      var img = siteUrl(p.d.image || "/assets/img/vitals.webp");
      return '<div class="card prow"><img src="' + esc(img) + '" alt="" loading="lazy" class="pimg">' +
        '<div class="m"><b translate="no" dir="' + (p.lang === "en" ? "ltr" : "rtl") + '">' + esc(p.d.title || tr("(No title)", "(بدون عنوان)")) + '</b><small><span class="tag">' + LANGS[p.lang] + '</span>' +
        (p.d.draft ? '<span class="tag draft">Draft</span>' : '<span class="tag live">Published</span>') + "<span>" + esc(fmtDate(p.d.date)) + "</span></small></div>" +
        '<div class="a">' + (canEdit(p) ? '<a class="btn sm" href="#/edit/' + p.lang + "/" + encodeURIComponent(p.d.slug) + '">' + ic("edit") + "<span>Edit</span></a>" : "") +
        (p.d.draft ? "" : '<a class="btn sm ghost" href="' + esc(postUrl(p)) + '" target="_blank" rel="noopener">' + ic("eye") + "<span>View</span></a>") +
        (can("delete") ? '<button class="btn sm danger" data-del="' + S.posts.indexOf(p) + '">' + ic("trash") + "<span>Delete</span></button>" : "") + "</div></div>";
    }).join("");
    $$("img.pimg", el).forEach(function (im) { im.addEventListener("error", function () { im.style.visibility = "hidden"; }); });
    $$("[data-del]", el).forEach(function (b) { b.onclick = function () { deletePost(S.posts[+b.dataset.del]); }; });
  }
  function deletePost(p) {
    if (!can("delete")) return;
    confirmBox("Delete this article?", "«" + p.d.title + "» " + tr("will be removed from the website for good. You can’t undo this.", "سيتم حذفه من الموقع نهائيًا. لا يمكن التراجع عن ذلك."), "Delete", true).then(function (ok) {
      if (!ok) return;
      toast("Deleting...", false, 0);
      delFile(p.path, p.sha, "Delete article: " + p.d.slug).then(function () {
        S.posts = S.posts.filter(function (x) { return x !== p; });
        toast("Deleted ✓ It will disappear from the website in about 1 minute.");
        if (location.hash.indexOf("#/edit") === 0) { S.dirty = false; location.hash = "#/posts"; } else drawList();
      }).catch(function () { toast("Couldn’t delete. Please try again.", true); });
    });
  }

  /* ---------- editor: Markdown <-> HTML ---------- */
  // only https/http/mailto/tel or site links (blocks javascript: and data: links)
  function safeUrl(u) {
    u = String(u || "").replace(/&amp;/g, "&").trim().toLowerCase();
    if (/^(\/(?!\/)|#|\.\.?\/)/.test(u)) return true;
    return /^(https?:\/\/|mailto:|tel:)/.test(u);
  }
  function mdInline(t) {
    t = esc(t);
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (_, a, s) { return safeUrl(s) ? '<img src="' + esc(siteUrl(s)) + '" data-src="' + s + '" alt="' + a + '">' : ""; });
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, a, h) { return safeUrl(h) ? '<a href="' + h + '">' + a + "</a>" : a; });
    t = t.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?![\w*])/g, function (m, pre, x) { return /\s$/.test(x) ? m : pre + "<em>" + x + "</em>"; });
    return t;
  }
  function mdToHtml(text) {
    var out = [], para = [], lst = null;
    function flush() {
      if (para.length) { out.push("<p>" + para.map(mdInline).join("<br>") + "</p>"); para = []; }
      if (lst) { out.push("<" + lst[0] + ">" + lst[1].map(function (x) { return "<li>" + mdInline(x) + "</li>"; }).join("") + "</" + lst[0] + ">"); lst = null; }
    }
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (raw) {
      var line = raw.trim(), m;
      if (!line) return flush();
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) { flush(); var h = Math.max(2, Math.min(3, m[1].length)); out.push("<h" + h + ">" + mdInline(m[2]) + "</h" + h + ">"); return; }
      if (line.indexOf("> ") === 0) { flush(); out.push("<blockquote>" + mdInline(line.slice(2)) + "</blockquote>"); return; }
      var mu = line.match(/^[-*]\s+(.*)/), mo = line.match(/^\d+[.)]\s+(.*)/);
      if (mu || mo) {
        var kind = mu ? "ul" : "ol"; if (para.length) flush(); if (lst && lst[0] !== kind) flush();
        lst = lst || [kind, []]; lst[1].push((mu || mo)[1]); return;
      }
      if (lst) flush();
      para.push(line);
    });
    flush();
    return out.join("");
  }
  var BLOCK = /^(P|DIV|H[1-6]|UL|OL|LI|BLOCKQUOTE|SECTION|ARTICLE|HEADER|FOOTER|FIGURE|PRE|TABLE)$/;
  function imgMd(n) {
    var s = n.getAttribute("data-src") || n.getAttribute("src") || "";
    if (s.indexOf(SITE) === 0) s = "/" + s.slice(SITE.length);
    if (!s || /^(blob|data):/.test(s)) return "";
    return "![" + (n.getAttribute("alt") || "").replace(/[\[\]\n]/g, " ") + "](" + s.replace(/\s/g, "%20") + ")";
  }
  function wrapMd(c, m) { var t = c.trim(); if (!t) return c; return c.match(/^\s*/)[0] + m + t + m + c.match(/\s*$/)[0]; }
  function inl(node) {
    var s = "";
    Array.prototype.forEach.call(node.childNodes, function (n) {
      if (n.nodeType === 3) { s += n.nodeValue.replace(/ /g, " ").replace(/[ \t\r\n]+/g, " "); return; }
      if (n.nodeType !== 1) return;
      var t = n.tagName, st = n.getAttribute("style") || "";
      if (t === "BR") { s += "\n"; return; }
      if (t === "IMG") { var im = imgMd(n); if (im) s += "\n" + im + "\n"; return; }
      var c = inl(n);
      if (t === "B" || t === "STRONG" || /font-weight:\s*(bold|[6-9]00)/.test(st)) s += wrapMd(c, "**");
      else if (t === "I" || t === "EM" || /font-style:\s*italic/.test(st)) s += wrapMd(c, "*");
      else if (t === "A") { var h = (n.getAttribute("href") || "").trim(); s += h && c.trim() ? "[" + c.trim().replace(/[\[\]]/g, "") + "](" + h.replace(/\s/g, "%20") + ")" : c; }
      else if (BLOCK.test(t)) s += "\n" + c + "\n";
      else s += c;
    });
    return s;
  }
  function cleanLines(s) { return s.split("\n").map(function (l) { return l.replace(/\s+/g, " ").trim(); }).filter(Boolean); }
  function htmlToMd(root) {
    var out = [], run = [];
    function flushRun() {
      if (!run.length) return; var box = document.createElement("div"); run.forEach(function (n) { box.appendChild(n.cloneNode(true)); }); run = [];
      var l = cleanLines(inl(box)); if (l.length) out.push(l.join("\n"));
    }
    (function walk(el) {
      Array.prototype.forEach.call(el.childNodes, function (n) {
        var t = n.nodeType === 1 ? n.tagName : "";
        if (/^H[1-6]$/.test(t)) { flushRun(); var x = cleanLines(inl(n)).join(" "); if (x) out.push((/^H[1-2]$/.test(t) ? "## " : "### ") + x); }
        else if (t === "UL" || t === "OL") {
          flushRun(); var i = 0, lines = [];
          Array.prototype.forEach.call(n.children, function (li) { var x = cleanLines(inl(li)).join(" "); if (x) lines.push((t === "OL" ? (++i) + ". " : "- ") + x); });
          if (lines.length) out.push(lines.join("\n"));
        }
        else if (t === "BLOCKQUOTE") {
          flushRun(); var q = [];
          cleanLines(inl(n)).forEach(function (l) { if (/^!\[/.test(l)) { if (q.length) out.push(q.join("\n")); q = []; out.push(l); } else q.push("> " + l); });
          if (q.length) out.push(q.join("\n"));
        }
        else if (t === "IMG") { flushRun(); var im = imgMd(n); if (im) out.push(im); }
        else if (t && BLOCK.test(t)) {
          flushRun();
          if ($$("h1,h2,h3,h4,h5,h6,ul,ol,blockquote,p,div", n).length) walk(n);
          else { var l = cleanLines(inl(n)); if (l.length) out.push(l.join("\n")); }
        }
        else run.push(n);
      });
    })(root);
    flushRun();
    return out.map(function (b) { return b.split("\n").map(function (l) { return l; }).join("\n"); }).join("\n\n").trim();
  }

  /* ---------- images ---------- */
  function shrink(file, maxW) {
    if (!/^image\//.test(file.type) || /gif|svg/.test(file.type)) return Promise.resolve(file);
    return new Promise(function (res) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, maxW / w);
        var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var done = function (b) { res(b && b.size < file.size * 1.1 ? b : file); };
        c.toBlob(function (b) { if (b && b.type === "image/webp") done(b); else c.toBlob(done, "image/jpeg", 0.84); }, "image/webp", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }
  function pickImage(cb) {
    var i = document.createElement("input"); i.type = "file"; i.accept = "image/*";
    i.onchange = function () { if (i.files && i.files[0]) cb(i.files[0]); };
    i.click();
  }
  function uploadImage(blob, slug) {
    var ext = /png/.test(blob.type) ? "png" : /gif/.test(blob.type) ? "gif" : /webp/.test(blob.type) ? "webp" : "jpg";
    var name = (slug || "img") + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) + "." + ext;
    return blobB64(blob).then(function (b64) { return putFile(IMG_DIR + "/" + name, b64, "Upload image: " + name); })
      .then(function () { return "/assets/img/blog/" + name; });
  }

  /* ---------- link (slug) from the title ---------- */
  var TR = { "ا": "a", "أ": "a", "إ": "e", "آ": "a", "ب": "b", "ت": "t", "ث": "th", "ج": "j", "ح": "h", "خ": "kh", "د": "d", "ذ": "th", "ر": "r", "ز": "z", "س": "s", "ش": "sh",
    "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ع": "a", "غ": "gh", "ف": "f", "ق": "q", "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h", "ة": "a", "و": "w", "ي": "y", "ى": "a",
    "ئ": "e", "ؤ": "o", "ء": "", "ـ": "" };
  function slugify(t) {
    var s = String(t || "").replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[ً-ْ]/g, "");
    s = s.split("").map(function (c) { return TR[c] != null ? TR[c] : c; }).join("").toLowerCase();
    s = s.normalize ? s.normalize("NFKD").replace(/[̀-ͯ]/g, "") : s;
    s = s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (s.length > 60) s = s.slice(0, 60).replace(/-[^-]*$/, "");
    return s;
  }

  /* ---------- editor ---------- */
  var E = null;
  function viewEditor(L, slug) {
    shell("edit", loadingHtml());
    loadPosts().then(function () {
      var orig = slug ? findPost(L, slug) : null;
      if (slug && !orig) { $("#main").innerHTML = '<div class="card empty">This article doesn’t exist. It may have been deleted.<br><br><a class="btn" href="#/posts">All articles</a></div>'; return; }
      if (orig && !canEdit(orig)) { $("#main").innerHTML = '<div class="card empty">This article is live on the website. Only someone who can publish can change it. Ask the manager.<br><br><a class="btn" href="#/posts">All articles</a></div>'; return; }
      var pub = can("publish");
      var startL = orig ? orig.lang : (listState.f === "en" ? "en" : "ar");
      var sib = orig ? findPost(startL === "ar" ? "en" : "ar", orig.d.slug) : null;
      if (sib && !canEdit(sib)) sib = null;
      var d = orig ? orig.d : { title: "", description: "", date: today(), image: "", image_alt: "", body: "", draft: false };
      var v = {};
      [orig, sib].forEach(function (o) { if (o) v[o.lang] = { orig: o, title: o.d.title || "", desc: o.d.description || "", body: mdToHtml(o.d.body), kw: o.d.keyword || "", seo: o.d.seo_title || "", alt: o.d.image_alt || "" }; });
      ["ar", "en"].forEach(function (x) { if (!v[x]) v[x] = { orig: null, title: "", desc: "", body: "", kw: "", seo: "", alt: "" }; });
      E = { orig: orig, v: v, lang: startL, cover: d.image || (sib && sib.d.image) || "", coverBlob: null, slugTouched: !!orig, pending: {} };
      var title = orig ? "Edit article" : "New article";
      $("#main").innerHTML =
        '<div class="h"><div><h1>' + title + '</h1><p>' + (orig ? (orig.d.draft ? "This article is a draft. It is not on the website." : "This article is live on the website.") : "Write your article, add a photo, then tap Publish.") + '</p></div>' +
        '<a class="btn ghost sm" href="#/posts">Back to articles</a></div>' +
        '<div class="ed"><div>' +
        '<div class="card">' +
        '<div class="seg ltabs" id="e-ltabs" role="tablist"><button type="button" data-l="ar">العربية<i></i></button><button type="button" data-l="en">English<i></i></button></div>' +
        '<p class="muted ltabs-note">' + tr("Write the article in Arabic and English. Visitors see the version that matches their phone language.", "اكتبوا المقال بالعربية والإنجليزية، ويرى كل زائر النسخة التي تطابق لغة جهازه.") + '</p>' +
        '<label class="fld"><span>Title</span><input class="inp title-inp" id="e-title" maxlength="140" placeholder="Example: How to get your home ready after a hospital stay" value=""></label>' +
        '<label class="fld"><span>Short description <em class="count" id="e-dcount"></em></span><textarea class="inp" id="e-desc" rows="2" placeholder="1 or 2 lines. Shown under the title and in Google results."></textarea><small>Best between 120 and 160 characters.</small></label>' +
        '<div class="fld" style="margin:0"><span>Article</span>' +
        '<div class="tb" id="e-tb" role="toolbar" aria-label="Formatting tools">' +
        '<button type="button" data-cmd="h2" title="Big heading">Heading</button><button type="button" data-cmd="h3" title="Small heading">Sub</button><button type="button" data-cmd="p" title="Normal text">Text</button><span class="sep"></span>' +
        '<button type="button" data-cmd="bold" title="Bold"><b>B</b></button><button type="button" data-cmd="italic" title="Italic"><i>I</i></button><span class="sep"></span>' +
        '<button type="button" data-cmd="ul" title="Bullet list">' + ic("ul") + '</button><button type="button" data-cmd="ol" title="Numbered list">' + ic("ol") + '</button><button type="button" data-cmd="quote" title="Quote / note">' + ic("quote") + '</button><span class="sep"></span>' +
        '<button type="button" data-cmd="link" title="Link">' + ic("link") + '</button><button type="button" data-cmd="image" title="Photo in the article">' + ic("image") + "</button></div>" +
        '<div class="rte" id="e-body" contenteditable="true" data-ph="Start writing here... Use the Heading button for headings." spellcheck="true"></div></div>' +
        "</div></div>" +
        '<aside class="ed-side">' +
        '<div class="card ed-actions acts">' + (pub ? '<button class="btn pri" data-save="pub">' + ic("rocket") + "<span>" + (orig && !orig.d.draft ? "Save changes" : "Publish") + "</span></button>" : "") +
        ('<button class="btn' + (pub ? "" : " pri") + '" data-save="draft">Save as draft</button>') +
        (pub ? "" : '<p class="muted" style="margin:4px 0 0;font-size:13px">Your article is saved as a draft. The manager will check it and publish it.</p>') +
        (orig && can("delete") ? '<button class="btn danger sm" id="e-del">' + ic("trash") + "<span>Delete article</span></button>" : "") + "</div>" +
        '<div class="card seo-card"><h2>' + ic("search") + 'SEO check <span class="score" id="e-score"></span></h2>' +
        '<label class="fld"><span>Main keyword</span><input class="inp" id="e-kw" maxlength="80" placeholder="' + (E.lang === "en" ? "Example: home nurse in Doha" : "مثال: ممرضة منزلية في الدوحة") + '" value=""><small>The phrase families type in Google. Put it in the title, the description, the first paragraph and one heading.</small></label>' +
        '<ul class="chk" id="e-chk"></ul></div>' +
        '<div class="card"><h2>' + ic("image") + 'Cover photo</h2><div class="cover" id="e-cover" role="button" tabindex="0"></div>' +
        '<div class="cover-act"><button class="btn sm" id="e-cover-pick">Choose photo</button><button class="btn sm ghost" id="e-cover-rm">Remove</button></div>' +
        '<label class="fld" style="margin:12px 0 0"><span>Photo description (for Google)</span><input class="inp" id="e-alt" placeholder="Example: A nurse checking a patient’s blood pressure at home" value=""></label></div>' +
        '<div class="card"><h2>' + ic("globe") + 'Date and status</h2>' +

        '<label class="fld"><span>Publish date</span><input class="inp" type="date" id="e-date" value="' + esc(String(d.date || today()).slice(0, 10)) + '"></label>' +
        '<label class="switch"><span>Draft (hidden from the website)</span><input type="checkbox" id="e-draft"' + (d.draft ? " checked" : "") + "></label>" +
        '<details class="adv" style="margin-top:14px"><summary>Google settings (SEO)</summary>' +
        '<label class="fld" style="margin:10px 0 0"><span>Google title <em class="count" id="e-scount"></em></span><input class="inp" id="e-seo" maxlength="90" placeholder="Leave empty to use the article title" value=""><small>The blue title in Google results. Best under 60 characters.</small></label>' +
        '<label class="fld" style="margin:10px 0 0"><span>Article link</span><input class="inp ltr" id="e-slug" dir="ltr" placeholder="how-to-prepare-home" value="' + esc(d.slug || "") + '">' +
        '<small>Small English letters, numbers and dashes only. It is made from the title for you. Use the same link for the Arabic article and its English version. If you change the link of a live article, the old link sends visitors to the new one automatically.</small><small dir="ltr" id="e-url" style="word-break:break-all"></small></label></details>' +
        "</div></aside></div>" +
        '<div class="ed-bar">' + ('<button class="btn' + (pub ? "" : " pri") + '" data-save="draft">' + (pub ? "Draft" : "Save as draft") + "</button>") +
        (pub ? '<button class="btn pri" data-save="pub">' + ic("rocket") + "<span>" + (orig && !orig.d.draft ? "Save" : "Publish") + "</span></button>" : "") + "</div>";

      var body = $("#e-body");
      try { document.execCommand("defaultParagraphSeparator", false, "p"); } catch (e) {}
      fillLang();
      drawCover();
      var dirty = function () { S.dirty = true; };
      ["#e-title", "#e-desc", "#e-alt", "#e-date", "#e-draft", "#e-seo", "#e-kw"].forEach(function (s) { $(s).addEventListener("input", dirty); $(s).addEventListener("change", dirty); $(s).addEventListener("input", seoLater); });
      body.addEventListener("input", seoLater);
      $("#e-title").addEventListener("input", markTabs); body.addEventListener("input", markTabs);
      body.addEventListener("input", dirty);
      $("#e-title").addEventListener("input", function () { if (!E.slugTouched) $("#e-slug").value = autoSlug(); showUrl(); });
      $("#e-slug").addEventListener("input", function () { E.slugTouched = true; S.dirty = true; showUrl(); });
      var sc = function () { var n = $("#e-seo").value.trim().length; $("#e-scount").textContent = n ? n + " / 60" : ""; $("#e-scount").style.color = n > 60 ? "#C0392B" : ""; };
      $("#e-seo").addEventListener("input", sc); sc();
      $("#e-desc").addEventListener("input", countDesc); countDesc(); showUrl();
      $$("#e-ltabs button").forEach(function (b) { b.onclick = function () { if (b.dataset.l === E.lang) return; stashLang(); E.lang = b.dataset.l; fillLang(); showUrl(); seoCheck(); }; });
      $("#e-cover").onclick = $("#e-cover-pick").onclick = function () { pickImage(function (f) { shrink(f, 1600).then(function (b) { E.coverBlob = b; E.cover = URL.createObjectURL(b); S.dirty = true; drawCover(); }); }); };
      $("#e-cover").onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); this.click(); } };
      $("#e-cover-rm").onclick = function () { E.cover = ""; E.coverBlob = null; S.dirty = true; drawCover(); };
      $$("[data-save]").forEach(function (b) { b.onclick = function () { save(b.dataset.save === "draft"); }; });
      if ($("#e-del")) $("#e-del").onclick = function () { deletePost(orig); };
      setupToolbar(body);
      seoCheck();
      S.dirty = false;
    }).catch(failView);
  }
  function stashLang() {
    var r = E.v[E.lang]; r.title = $("#e-title").value; r.desc = $("#e-desc").value; r.body = $("#e-body").innerHTML;
    r.kw = $("#e-kw").value; r.seo = $("#e-seo").value; r.alt = $("#e-alt").value;
  }
  function fillLang() {
    var r = E.v[E.lang]; $("#e-title").value = r.title; $("#e-desc").value = r.desc; $("#e-body").innerHTML = r.body;
    $("#e-kw").value = r.kw; $("#e-seo").value = r.seo; $("#e-alt").value = r.alt;
    $("#e-kw").placeholder = E.lang === "en" ? "Example: home nurse in Doha" : "مثال: ممرضة منزلية في الدوحة";
    setLang(E.lang); countDesc(); if ($("#e-scount")) $("#e-seo").dispatchEvent(new Event("input"));
    markTabs();
  }
  function hasText(r) { return !!(r.title.trim() || String(r.body).replace(/<[^>]+>/g, "").trim()); }
  function markTabs() {
    if (E.v) { var cur = E.v[E.lang]; cur.title = $("#e-title").value; }
    $$("#e-ltabs button").forEach(function (b) { var r = E.v[b.dataset.l]; b.classList.toggle("on", b.dataset.l === E.lang); b.classList.toggle("has", b.dataset.l === E.lang ? !!$("#e-title").value.trim() || !!$("#e-body").textContent.trim() : hasText(r)); });
  }
  function autoSlug() { var en = E.lang === "en" ? $("#e-title").value : E.v.en.title; return slugify(en) || slugify(E.lang === "ar" ? $("#e-title").value : E.v.ar.title); }
  function setLang(L) {
    E.lang = L; var b = $("#e-body"); b.dir = L === "en" ? "ltr" : "rtl"; $("#e-title").dir = $("#e-desc").dir = b.dir;
  }
  function countDesc() { var n = $("#e-desc").value.trim().length, c = $("#e-dcount"); c.textContent = n + tr(" characters", " حرف"); c.className = "count" + (n > 170 ? " over" : ""); }
  function showUrl() { var s = $("#e-slug").value.trim() || autoSlug(); $("#e-url").textContent = s ? SITE + (E.lang === "en" ? "en/" : "") + "blog/" + s + ".html" : ""; }
  function drawCover() {
    var c = $("#e-cover");
    c.innerHTML = E.cover ? '<img src="' + esc(E.cover.indexOf("blob:") === 0 ? E.cover : siteUrl(E.cover)) + '" alt="">' : ic("image") + "<b>Tap to choose a photo</b><small>From your phone or computer. We make it smaller for you.</small>";
    $("#e-cover-rm").hidden = !E.cover;
    if ($("#e-chk")) seoLater();
  }
  function setupToolbar(body) {
    var saved = null;
    function keep() { var s = getSelection(); if (s.rangeCount && body.contains(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); }
    function restore() { body.focus(); if (saved) { var s = getSelection(); s.removeAllRanges(); s.addRange(saved); } }
    document.addEventListener("selectionchange", function () { if (document.activeElement === body) { keep(); mark(); } });
    function block() { var n = getSelection().anchorNode; while (n && n !== body) { if (n.nodeType === 1 && /^(H2|H3|BLOCKQUOTE|P|LI)$/.test(n.tagName)) return n.tagName; n = n.parentNode; } return ""; }
    function mark() {
      var b = block();
      $$("#e-tb [data-cmd]").forEach(function (x) {
        var c = x.dataset.cmd, on = false;
        try { on = c === "h2" ? b === "H2" : c === "h3" ? b === "H3" : c === "quote" ? b === "BLOCKQUOTE" : c === "bold" ? document.queryCommandState("bold") : c === "italic" ? document.queryCommandState("italic") : c === "ul" ? document.queryCommandState("insertUnorderedList") : c === "ol" ? document.queryCommandState("insertOrderedList") : false; } catch (e) {}
        x.classList.toggle("on", on);
      });
    }
    $$("#e-tb [data-cmd]").forEach(function (btn) {
      btn.addEventListener("mousedown", function (e) { e.preventDefault(); });  // keep the text selection
      btn.onclick = function () {
        var c = btn.dataset.cmd; restore();
        if (c === "h2" || c === "h3") document.execCommand("formatBlock", false, block() === c.toUpperCase() ? "p" : c);
        else if (c === "p") document.execCommand("formatBlock", false, "p");
        else if (c === "quote") document.execCommand("formatBlock", false, block() === "BLOCKQUOTE" ? "p" : "blockquote");
        else if (c === "bold" || c === "italic") document.execCommand(c);
        else if (c === "ul") document.execCommand("insertUnorderedList");
        else if (c === "ol") document.execCommand("insertOrderedList");
        else if (c === "link") return addLink(restore);
        else if (c === "image") return addImage(restore);
        S.dirty = true; keep(); mark();
      };
    });
    body.addEventListener("paste", function (e) {
      var t = (e.clipboardData || window.clipboardData).getData("text/plain"); if (t == null) return;
      e.preventDefault();
      t = t.replace(/\r/g, "");
      // pasted Markdown (## heading, ### sub, - list, 1. list, > note, **bold**, [text](link)) becomes real formatting
      if (/^(#{2,4} |[-*] |\d+[.)] |> )/m.test(t)) { document.execCommand("insertHTML", false, mdToHtml(t)); S.dirty = true; return; }
      var parts = t.split(/\n\s*\n/).map(function (p) { return esc(p.trim()).replace(/\n/g, "<br>"); }).filter(Boolean);
      document.execCommand("insertHTML", false, parts.length > 1 ? parts.map(function (p) { return "<p>" + p + "</p>"; }).join("") : (parts[0] || ""));
      S.dirty = true;
    });
    body.addEventListener("keydown", function (e) {
      // Enter inside a quote or heading goes back to normal text
      if (e.key === "Enter" && !e.shiftKey && /^(BLOCKQUOTE|H2|H3)$/.test(block())) {
        e.preventDefault(); document.execCommand("insertParagraph"); document.execCommand("formatBlock", false, "p"); S.dirty = true; return;
      }
      if ((e.ctrlKey || e.metaKey) && /^[bi]$/i.test(e.key)) { e.preventDefault(); document.execCommand(e.key.toLowerCase() === "b" ? "bold" : "italic"); S.dirty = true; }
    });
  }
  function addLink(restore) {
    var sel = getSelection(), txt = sel.toString();
    modal('<h1>Add a link</h1><label class="fld"><span>Link</span><input class="inp ltr" id="l-url" dir="ltr" placeholder="https://..." inputmode="url"></label>' +
      (txt ? "" : '<label class="fld"><span>Text to show</span><input class="inp" id="l-txt" placeholder="Example: Request a nurse"></label>') +
      '<div class="err" id="l-err"></div><div class="row"><button class="btn pri" id="l-ok">Add</button><button class="btn ghost" id="l-no">Cancel</button></div>',
      function (box, close) {
        $("#l-no", box).onclick = close;
        $("#l-ok", box).onclick = function () {
          var u = $("#l-url", box).value.trim(); if (!u) { $("#l-err", box).textContent = "Please type the link."; return; }
          if (!/^(https?:|mailto:|tel:|\/|#)/.test(u)) u = /^[\w.-]+\.[a-z]{2,}/i.test(u) ? "https://" + u : u;
          var t2 = $("#l-txt", box) ? $("#l-txt", box).value.trim() || u : null;
          close(); restore();
          if (t2) document.execCommand("insertHTML", false, '<a href="' + esc(u) + '">' + esc(t2) + "</a>&nbsp;");
          else document.execCommand("createLink", false, u);
          S.dirty = true;
        };
        $("#l-url", box).onkeydown = function (e) { if (e.key === "Enter") $("#l-ok", box).click(); };
      });
  }
  function addImage(restore) {
    pickImage(function (f) {
      shrink(f, 1400).then(function (b) {
        var id = "p" + Date.now().toString(36); E.pending[id] = b;
        restore();
        document.execCommand("insertHTML", false, '<img src="' + URL.createObjectURL(b) + '" data-pid="' + id + '" class="pending" alt="' + esc($("#e-title").value.trim()) + '"><p><br></p>');
        S.dirty = true;
      });
    });
  }
  /* ---------- SEO + content rules check (live, in the editor) ---------- */
  // Words the website must never use (Ahmed's rules): prices, licence, live-in, medical reports, guarantees/outcomes, dialect, old name.
  var RULES = [
    { re: /(ريال|ر\.ق|\bQAR\b|\bQR\s?\d|\d+\s?(?:riyal|ريال))/i, en: "No prices. Prices are given by phone only.", ar: "لا أسعار في المقال، الأسعار بالهاتف فقط." },
    { re: /(وزارة الصحة|ترخيص|مرخّص|مرخص|MoPH|licen[cs])/i, en: "Do not mention the licence or the Ministry.", ar: "لا نذكر الترخيص أو الوزارة." },
    { re: /(مقيمة|مقيم|live-?in)/i, en: "No live-in nurse. Use 12h / 8h shifts or a quick visit.", ar: "لا ممرضة مقيمة: مناوبة ١٢ أو ٨ ساعات أو زيارة سريعة." },
    { re: /(تقرير حالة|تقارير حالة|تقرير طبي|تقارير طبية|medical report|patient report|status report)/i, en: "Say “daily follow-up”, not a report.", ar: "نقول «متابعة يومية» وليس تقرير." },
    { re: /(نضمن|ضمان|مضمون|الشفاء|شفاء|يعالج|علاج نهائي|guarantee|\bcure|heal(?:s|ed|ing)?\b|best in qatar|الأفضل في قطر|الأول في قطر|رقم\s?1|#1|100\s?%)/i, en: "No promises or medical results (cure, guarantee, best, 100%).", ar: "لا وعود ولا نتائج علاج (شفاء، ضمان، الأفضل، ١٠٠٪)." },
    { re: /(المهد|almhd)/i, en: "Wrong company name. Use Dar Alamana.", ar: "اسم الشركة خطأ، اكتبوا دار الأمانة." }
  ];
  var DIALECT = /(^|[\s،.؟!])(وش|ايش|إيش|تبي|تبون|تبغى|تبغون|لين|مو|هالـ?\S*|إحنا|احنا|ليش|زين|عشان|علشان|ابغى|أبغى|يبي)(?=[\s،.؟!]|$)/;
  var seoT = null;
  function seoLater() { clearTimeout(seoT); seoT = setTimeout(seoCheck, 350); }
  function norm(t) { return String(t || "").toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\w\u0600-\u06FF]+/g, " ").replace(/(^| )(?:وال|بال|لل|ال)(?=\S{2})/g, "$1").replace(/\s+/g, " ").trim(); }
  function seoCheck() {
    var box = $("#e-chk"); if (!box) return;
    var L = E.lang, body = $("#e-body"), title = $("#e-title").value.trim(), seo = $("#e-seo").value.trim(), desc = $("#e-desc").value.trim();
    var kw = norm($("#e-kw").value), text = body.innerText || "", words = text.split(/\s+/).filter(Boolean).length;
    var heads = $$("h2,h3", body).map(function (h) { return h.textContent; }), h2 = $$("h2", body).length;
    var first = ($$("p", body).filter(function (p) { return p.textContent.trim(); })[0] || {}).textContent || text.slice(0, 300);
    var links = $$("a", body).map(function (a) { return a.getAttribute("href") || ""; });
    var internal = links.some(function (h) { return /(^\/|daralamana|ahmedtalaat2\.github\.io)/.test(h) && /(services|request|contact)/.test(h); });
    var longP = $$("p,li", body).some(function (p) { return p.textContent.split(/\s+/).length > 90; });
    var all = [title, seo, desc, text, $("#e-alt").value].join("\n");
    var has = function (t) { return kw && norm(t).indexOf(kw) >= 0; };
    var gTitle = seo || title, tl = gTitle.length;
    var items = [];
    function add(level, en, ar) { items.push({ l: level, t: tr(en, ar) }); }
    // content rules first (red)
    RULES.forEach(function (r) { var m = all.match(r.re); if (m) add("bad", r.en + " (“" + m[0] + "”)", r.ar + " («" + m[0] + "»)"); });
    if (L === "ar") { var dm = all.replace(/\n/g, " ").match(DIALECT); if (dm) add("bad", "Dialect word: “" + dm[2] + "”. Use refined Arabic.", "كلمة عامية: «" + dm[2] + "». استخدموا عربية راقية."); }
    // SEO
    if (!kw) add("warn", "Add the main keyword above.", "أضيفوا الكلمة المفتاحية بالأعلى.");
    else {
      has(gTitle) ? add("ok", "Keyword is in the title.", "الكلمة المفتاحية في العنوان.") : add("warn", "Put the keyword in the title.", "ضعوا الكلمة المفتاحية في العنوان.");
      has(desc) ? add("ok", "Keyword is in the description.", "الكلمة المفتاحية في الوصف.") : add("warn", "Put the keyword in the description.", "ضعوا الكلمة المفتاحية في الوصف.");
      has(first) ? add("ok", "Keyword is in the first paragraph.", "الكلمة المفتاحية في أول فقرة.") : add("warn", "Use the keyword in the first paragraph.", "استخدموا الكلمة المفتاحية في أول فقرة.");
      heads.some(has) ? add("ok", "Keyword is in a heading.", "الكلمة المفتاحية في عنوان فرعي.") : add("warn", "Use the keyword in one heading.", "استخدموا الكلمة المفتاحية في عنوان فرعي واحد.");
    }
    tl >= 25 && tl <= 60 ? add("ok", "Google title length is good (" + tl + ").", "طول عنوان جوجل مناسب (" + tl + ").") : add("warn", "Google title should be 25 to 60 characters (now " + tl + "). Use the Google title box below.", "عنوان جوجل الأفضل بين ٢٥ و٦٠ حرفًا (الآن " + tl + "). استخدموا خانة عنوان جوجل بالأسفل.");
    desc.length >= 110 && desc.length <= 165 ? add("ok", "Description length is good.", "طول الوصف مناسب.") : add("warn", "Description should be 120 to 160 characters (now " + desc.length + ").", "الوصف الأفضل بين ١٢٠ و١٦٠ حرفًا (الآن " + desc.length + ").");
    words >= 600 ? add("ok", "Length is good (" + words + " words).", "طول المقال جيد (" + words + " كلمة).") : add("warn", "Write at least 600 words (now " + words + ").", "اكتبوا ٦٠٠ كلمة على الأقل (الآن " + words + ").");
    h2 >= 2 ? add("ok", "Has " + h2 + " headings.", "فيه " + h2 + " عناوين فرعية.") : add("warn", "Add at least 2 headings (Heading button).", "أضيفوا عنوانين فرعيين على الأقل (زر العنوان).");
    E.cover ? ($("#e-alt").value.trim() ? add("ok", "Cover photo and its description are set.", "صورة الغلاف ووصفها موجودان.") : add("warn", "Write the photo description (for Google).", "اكتبوا وصف الصورة (لجوجل).")) : add("warn", "Add a cover photo (a new one, not used before).", "أضيفوا صورة غلاف جديدة لم تُستخدم من قبل.");
    internal ? add("ok", "Links to a service or the request page.", "فيه رابط لخدمة أو لصفحة الطلب.") : add("warn", "Add a link to a service page or the request page.", "أضيفوا رابطًا لصفحة خدمة أو لصفحة الطلب.");
    /(قطر|الدوحة|الريان|الوكرة|لوسيل|qatar|doha|lusail|al wakrah|al rayyan)/i.test(all) ? add("ok", "Mentions Qatar / Doha.", "يذكر قطر أو الدوحة.") : add("warn", "Mention Doha or Qatar at least once.", "اذكروا الدوحة أو قطر مرة على الأقل.");
    if (longP) add("warn", "Some paragraphs are long. Keep each under 90 words.", "بعض الفقرات طويلة، اجعلوا كل فقرة أقل من ٩٠ كلمة.");
    var ok = items.filter(function (i) { return i.l === "ok"; }).length, bad = items.filter(function (i) { return i.l === "bad"; }).length;
    var score = Math.round(100 * ok / items.length);
    E.seo = { bad: bad, score: score };
    var sc = $("#e-score"); sc.textContent = score + "%"; sc.className = "score " + (bad ? "bad" : score >= 80 ? "ok" : "warn");
    items.sort(function (a, b) { var o = { bad: 0, warn: 1, ok: 2 }; return o[a.l] - o[b.l]; });
    box.innerHTML = items.map(function (i) { return '<li class="' + i.l + '"><i></i><span>' + esc(i.t) + "</span></li>"; }).join("");
  }
  function ruleHits(r, L) {
    var div = document.createElement("div"); div.innerHTML = r.body;
    var all = [r.title, r.seo, r.desc, div.textContent, r.alt].join("\n"), n = 0;
    RULES.forEach(function (x) { if (x.re.test(all)) n++; });
    if (L === "ar" && DIALECT.test(all.replace(/\n/g, " "))) n++;
    return n;
  }
  function save(asDraft, forced) {
    if (!can("publish")) asDraft = true;
    stashLang();
    var tidy = function (t) { return String(t || "").replace(/\s+/g, " ").trim(); };
    var langs = ["ar", "en"].filter(function (L) { return hasText(E.v[L]); });
    if (!langs.length) { toast("Please add a title first.", true); $("#e-title").focus(); return; }
    for (var i = 0; i < langs.length; i++) {
      var L0 = langs[i], r0 = E.v[L0], nm = L0 === "ar" ? tr("Arabic", "العربية") : "English";
      var bodyEmpty = !String(r0.body).replace(/<[^>]+>/g, "").trim() && !/<img/i.test(r0.body);
      var bad = !tidy(r0.title) ? tr("Please add a title", "أضيفوا العنوان") : (!asDraft && bodyEmpty) ? tr("The article is empty", "المقال فارغ") : (!asDraft && !tidy(r0.desc)) ? tr("Please add a short description", "أضيفوا وصفًا قصيرًا") : "";
      if (bad) {
        if (E.lang !== L0) { E.lang = L0; fillLang(); seoCheck(); }
        toast(bad + " (" + nm + ").", true); return;
      }
    }
    seoCheck();
    var hits = langs.reduce(function (n, L) { return n + ruleHits(E.v[L], L); }, 0);
    if (!asDraft && !forced && hits) {
      modal('<h1>' + tr("Check the article first", "راجعوا المقال أولًا") + '</h1><p>' + tr("The SEO check found " + hits + " problem(s) in red. These break the website rules or hurt Google ranking.", "وجد فحص السيو " + hits + " مشكلة باللون الأحمر، وهي تخالف قواعد الموقع أو تضعف الترتيب في جوجل.") + '</p>' +
        '<div class="row"><button class="btn pri" id="s-fix">' + tr("Fix it", "سأصلحها") + '</button><button class="btn ghost" id="s-go">' + tr("Publish anyway", "انشر على أي حال") + '</button></div>',
        function (box, close) { $("#s-fix", box).onclick = function () { close(); var c = $(".seo-card"); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); }; $("#s-go", box).onclick = function () { close(); save(false, true); }; });
      return;
    }
    var slug = slugify($("#e-slug").value.trim()) || autoSlug() || "post-" + Date.now().toString(36);
    var mine = langs.map(function (L) { return E.v[L].orig; });
    var taken = function (x) { return (S.posts || []).some(function (p) { return langs.indexOf(p.lang) >= 0 && p.d.slug === x && mine.indexOf(p) < 0; }); };
    if (taken(slug)) { var n = 2; while (taken(slug + "-" + n)) n++; slug = slug + "-" + n; }
    $("#e-slug").value = slug;
    var btns = $$("[data-save]"); btns.forEach(function (b) { b.disabled = true; });
    toast("Saving...", false, 0);
    var image = E.cover && E.cover.indexOf("blob:") !== 0 ? E.cover : "";
    var steps = Promise.resolve();
    if (E.coverBlob) steps = steps.then(function () { toast("Uploading the cover photo...", false, 0); return uploadImage(E.coverBlob, slug).then(function (p) { image = p; E.cover = p; E.coverBlob = null; }); });
    var boxes = {};
    langs.forEach(function (L) {
      var box = document.createElement("div"); box.innerHTML = E.v[L].body; boxes[L] = box;
      $$("img[data-pid]", box).forEach(function (img) {
        steps = steps.then(function () {
          var blob = E.pending[img.dataset.pid]; if (!blob) { img.remove(); return; }
          toast("Uploading photos...", false, 0);
          return uploadImage(blob, slug).then(function (p) { img.setAttribute("data-src", p); img.removeAttribute("data-pid"); img.classList.remove("pending"); });
        });
      });
    });
    var date = $("#e-date").value || today(), saved = [];
    langs.forEach(function (L) {
      steps = steps.then(function () {
        var r = E.v[L], orig = r.orig, d = {};
        if (orig) Object.keys(orig.d).forEach(function (k) { d[k] = orig.d[k]; });
        d.title = tidy(r.title); d.slug = slug; d.date = date; d.description = tidy(r.desc);
        d.image = image; d.image_alt = r.alt.trim(); d.body = htmlToMd(boxes[L]); d.draft = !!asDraft;
        d.seo_title = r.seo.trim(); if (!d.seo_title) delete d.seo_title;
        d.keyword = r.kw.trim(); if (!d.keyword) delete d.keyword;
        if (orig && !orig.d.draft && !asDraft) d.updated = today(); else delete d.updated;
        if (!d.image) delete d.image; if (!d.image_alt) delete d.image_alt;
        var path = "content/blog/" + L + "/" + slug + ".json", json = JSON.stringify(d, null, 2) + "\n";
        var same = orig && orig.path === path;
        return putFile(path, textB64(json), (orig ? "Edit article: " : "New article: ") + slug + " (" + L + ")", same ? orig.sha : undefined).then(function (sha) {
          var rec = { lang: L, path: path, sha: sha, d: d };
          var after = orig && !same ? delFile(orig.path, orig.sha, "Move article: " + orig.d.slug + " -> " + slug) : Promise.resolve();
          if (orig && !same && !orig.d.draft) after = after.then(function () { return addRedirect(L, orig.d.slug, slug); });
          return after.then(function () { S.posts = sortPosts((S.posts || []).filter(function (p) { return p !== orig; }).concat([rec])); r.orig = rec; saved.push(L); });
        });
      });
    });
    steps.then(function () {
      S.dirty = false;
      var one = langs.length < 2 ? tr(" Tip: add the " + (langs[0] === "ar" ? "English" : "Arabic") + " version too.", " نصيحة: أضيفوا النسخة " + (langs[0] === "ar" ? "الإنجليزية" : "العربية") + " أيضًا.") : "";
      toast((asDraft ? "Saved as draft ✓ (not on the website)" : "Saved ✓ It will be on the website in about 1 minute.") + one, false, 5500);
      location.hash = "#/posts";
    }).catch(function (e) {
      btns.forEach(function (b) { b.disabled = false; });
      toast(e && e.status === 422 ? "Another article already uses this link. Change the article link and try again." : e && e.status === 409 ? "This article was changed somewhere else. Open it again and retry." : "Couldn’t save. Check your internet and try again.", true, 6000);
    });
  }

  /* ---------- redirects (old article link -> new link) ---------- */
  function addRedirect(L, from, to) {
    if (!from || from === to) return Promise.resolve();
    return getFile(REDIR_FILE).then(function (f) {
      var list = []; try { list = f ? JSON.parse(f.text) : []; } catch (e) { list = []; }
      if (!Array.isArray(list)) list = [];
      list = list.filter(function (r) { return !(r.lang === L && r.from === to); });             // new link is live again
      list.forEach(function (r) { if (r.lang === L && r.to === from) r.to = to; });              // keep chains short
      if (!list.some(function (r) { return r.lang === L && r.from === from; })) list.push({ lang: L, from: from, to: to, date: today() });
      return putFile(REDIR_FILE, textB64(JSON.stringify(list, null, 2) + "\n"), "Redirect old article link: " + from + " -> " + to, f && f.sha);
    }).catch(function () { toast("The article moved, but the old link could not be redirected. Try saving again.", true, 6000); });
  }

  /* ---------- settings: tracking + verification codes (IDs only) ---------- */
  var SETTINGS = [
    ["Google", [
      ["GA4_ID", "Google Analytics 4 ID", "G-XXXXXXXXXX", /^G-[A-Z0-9]{4,20}$/],
      ["GOOGLE_ADS_ID", "Google Ads ID", "AW-123456789", /^AW-\d{6,15}$/],
      ["GOOGLE_ADS_LEAD_LABEL", "Google Ads conversion label: form request", "AbC-D_efG123", /^[A-Za-z0-9_-]{4,40}$/],
      ["GOOGLE_ADS_CONTACT_LABEL", "Google Ads conversion label: WhatsApp or call", "AbC-D_efG123", /^[A-Za-z0-9_-]{4,40}$/],
      ["GTM_ID", "Google Tag Manager ID (optional)", "GTM-XXXXXXX", /^GTM-[A-Z0-9]{4,12}$/],
      ["GOOGLE_SITE_VERIFICATION", "Google Search Console verification code", "the content=\"...\" value only", /^[A-Za-z0-9_-]{10,100}$/]]],
    ["Meta (Facebook + Instagram)", [
      ["META_PIXEL_ID", "Meta Pixel ID", "123456789012345", /^\d{6,20}$/],
      ["FACEBOOK_DOMAIN_VERIFICATION", "Meta domain verification code", "the content=\"...\" value only", /^[A-Za-z0-9_-]{10,100}$/]]],
    ["Other", [
      ["SNAP_PIXEL_ID", "Snapchat Pixel ID", "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx", /^[a-f0-9-]{20,40}$/i],
      ["TIKTOK_PIXEL_ID", "TikTok Pixel ID", "CXXXXXXXXXXXXXXXXXXX", /^[A-Z0-9]{10,30}$/i],
      ["BING_SITE_VERIFICATION", "Bing Webmaster verification code", "the content=\"...\" value only", /^[A-Za-z0-9_-]{10,100}$/]]]
  ];
  function cfgGet(t, k) { var m = t.match(new RegExp("\\b" + k + ':\\s*"([^"]*)"')); return m ? m[1] : ""; }
  function cfgSet(t, k, v) {
    var re = new RegExp("(\\b" + k + ':\\s*)"[^"]*"');
    if (re.test(t)) return t.replace(re, '$1"' + v + '"');
    return t.replace(/(window\.SITE_CONFIG\s*=\s*\{\s*\n)/, '$1  ' + k + ': "' + v + '",\n');
  }
  function viewSettings() {
    shell("settings", loadingHtml());
    getFile(CFG_FILE).then(function (f) {
      if (!f) throw new Error("no config");
      var html = '<div class="h"><div><h1>Settings</h1><p>Paste only the ID or code, not the full script. The website adds the right script by itself. Leave a box empty to turn that tool off.</p></div></div>';
      SETTINGS.forEach(function (g) {
        html += '<div class="card" style="margin-bottom:16px"><h2>' + esc(g[0]) + '</h2>' + g[1].map(function (x) {
          return '<label class="fld"><span>' + esc(x[1]) + '</span><input class="inp ltr" dir="ltr" data-k="' + x[0] + '" placeholder="' + esc(x[2]) + '" value="' + esc(cfgGet(f.text, x[0])) + '" autocomplete="off" spellcheck="false"><small class="err" data-e="' + x[0] + '"></small></label>';
        }).join("") + "</div>";
      });
      html += '<div class="card"><p class="muted" style="margin-top:0">Changes reach the website in about 1 minute after you save.</p><button class="btn pri" id="s-save">Save settings</button></div>';
      $("#main").innerHTML = html;
      $$("[data-k]").forEach(function (i) { i.addEventListener("input", function () { S.dirty = true; }); });
      $("#s-save").onclick = function () {
        var btn = this, bad = false, vals = {};
        SETTINGS.forEach(function (g) { g[1].forEach(function (x) {
          var inp = $('[data-k="' + x[0] + '"]'), v = inp.value.trim().replace(/^["']|["']$/g, ""), e = $('[data-e="' + x[0] + '"]');
          if (x[0] === "GA4_ID" || x[0] === "GTM_ID" || x[0] === "GOOGLE_ADS_ID") v = v.toUpperCase();
          inp.value = v; e.textContent = "";
          if (v && !x[3].test(v)) { e.textContent = tr("This doesn’t look right. Example: ", "هذه القيمة غير صحيحة. مثال: ") + x[2]; bad = true; }
          vals[x[0]] = v;
        }); });
        if (bad) { toast("Please fix the boxes marked in red.", true); return; }
        btn.disabled = true; toast("Saving...", false, 0);
        getFile(CFG_FILE).then(function (f2) {
          var t = f2.text; Object.keys(vals).forEach(function (k) { t = cfgSet(t, k, vals[k]); });
          return t === f2.text ? null : putFile(CFG_FILE, textB64(t), "Update tracking settings", f2.sha);
        }).then(function (r) {
          S.dirty = false; btn.disabled = false;
          window.SITE_CONFIG = window.SITE_CONFIG || {}; Object.keys(vals).forEach(function (k) { window.SITE_CONFIG[k] = vals[k]; });
          toast(r === null ? "Nothing changed." : "Saved ✓ The website updates in about 1 minute.", false, 4500);
        }).catch(function () { btn.disabled = false; toast("Couldn’t save. Check your internet and try again.", true, 6000); });
      };
    }).catch(function () { $("#main").innerHTML = '<div class="card empty">Can’t load the settings right now. Check your internet and try again.</div>'; });
  }

  /* ---------- my password ---------- */
  function changePassword() {
    if (!isBoss()) return;
    $("#menu-pop") && ($("#menu-pop").hidden = true);
    modal('<h1>Change my password</h1><p class="muted">Your new password works right away on this device, and on other devices in 1 to 2 minutes.</p>' +
      '<label class="fld"><span>Current password</span><input class="inp ltr" type="password" id="c-0" autocomplete="current-password"></label>' +
      '<label class="fld"><span>New password (at least 10 characters)</span><input class="inp ltr" type="password" id="c-1" autocomplete="new-password"></label>' +
      '<label class="fld"><span>Type the new password again</span><input class="inp ltr" type="password" id="c-2" autocomplete="new-password"></label>' +
      '<div class="err" id="c-err"></div><div class="row"><button class="btn pri" id="c-ok">Save</button><button class="btn ghost" id="c-no">Cancel</button></div>',
      function (box, close) {
        $("#c-no", box).onclick = close;
        $("#c-ok", box).onclick = function () {
          var old = $("#c-0", box).value, a = $("#c-1", box).value, b = $("#c-2", box).value, err = $("#c-err", box), btn = this;
          if (a.length < 10) { err.textContent = "The password needs at least 10 characters."; return; }
          if (a !== b) { err.textContent = "The two passwords don’t match."; return; }
          btn.disabled = true; err.textContent = "Saving...";
          getFile(AUTH_FILE).then(function (f) {
            var j = JSON.parse(f.text), id = me().id, entry = j.logins && j.logins[id];
            if (!entry) throw { msg: "Your account was not found. Ask the manager." };
            return unwrapKey(entry, old).catch(function () { throw { msg: "Your current password is wrong." }; }).then(function (raw) {
              return wrapKey(raw, a).then(function (e2) { j.logins[id] = e2; return writeAuth(j, "Change password", f.sha); });
            });
          }).then(function () { close(); toast("Password changed ✓"); })
            .catch(function (e) { btn.disabled = false; err.textContent = (e && e.msg) || "Something went wrong. Please try again."; });
        };
      });
  }

  /* ---------- recovery code (second way in), manager only ----------
     A random code that also unlocks the team key K, like a spare password. It is stored in auth.json only in
     encrypted form (j.recovery[managerId]). Logging in with it asks for a new password right away. */
  var RC_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  function newRecoveryCode() { var b = crypto.getRandomValues(new Uint8Array(20)), c = ""; for (var i = 0; i < 20; i++) c += RC_ABC[b[i] % 32]; return c.match(/.{5}/g).join("-"); }
  function normCode(c) { return String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
  function makeRecovery() {
    $("#menu-pop") && ($("#menu-pop").hidden = true);
    confirmBox(tr("Make a recovery code?", "إنشاء كود استعادة؟"), tr("If you ever forget your username or password, this code lets you in and asks you for a new password. Making a new code cancels the old one.", "لو نسيت اسم المستخدم أو كلمة المرور، هذا الكود يدخلك للوحة ويطلب منك كلمة مرور جديدة. إنشاء كود جديد يلغي الكود القديم."), tr("Make the code", "أنشئ الكود")).then(function (ok) {
      if (!ok) return;
      var code = newRecoveryCode();
      toast("Saving...", false, 0);
      getFile(AUTH_FILE).then(function (f) {
        var j = JSON.parse(f.text);
        return wrapKey(b64Bytes(S.vault.k), normCode(code)).then(function (e) { j.recovery = j.recovery || {}; j.recovery[me().id] = e; return writeAuth(j, "New recovery code", f.sha); });
      }).then(function () {
        toast(tr("Saved ✓", "تم الحفظ ✓"));
        modal('<h1>' + tr("Your recovery code", "كود الاستعادة") + '</h1><p class="muted">' + tr("Save it somewhere safe (a screenshot or a note on your phone). It is shown only once. It works on all devices in 1 to 2 minutes.", "احفظه في مكان آمن (لقطة شاشة أو ملاحظة على الهاتف). يظهر مرة واحدة فقط، ويعمل على كل الأجهزة خلال دقيقة أو دقيقتين.") + '</p>' +
          '<p class="rcode" dir="ltr" translate="no">' + code + '</p><div class="row"><button class="btn" id="r-copy">' + tr("Copy", "نسخ") + '</button><button class="btn pri" id="r-ok">' + tr("I saved it", "حفظته") + '</button></div>',
          function (box, close) {
            $("#r-ok", box).onclick = close;
            $("#r-copy", box).onclick = function () { try { navigator.clipboard.writeText(code).then(function () { toast(tr("Copied ✓", "تم النسخ ✓")); }); } catch (e) {} };
          });
      }).catch(function () { toast("Something went wrong. Please try again.", true); });
    });
  }
  function recoveryLogin(box) {
    var card = $(".g-card");
    card.outerHTML = '<form class="g-card" id="g-rec"><span class="logo-chip big"><img src="../assets/img/logo-icon.png" alt=""></span><h1>' + tr("Log in with recovery code", "الدخول بكود الاستعادة") + '</h1>' +
      '<p>' + tr("Type the recovery code the manager saved. Then choose a new password.", "اكتب كود الاستعادة الذي حفظه المدير، ثم اختر كلمة مرور جديدة.") + '</p>' +
      '<label class="fld"><span>' + tr("Recovery code", "كود الاستعادة") + '</span><input class="inp ltr" id="r-code" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX" required></label>' +
      '<div class="err" id="r-err"></div><button class="btn pri" type="submit">' + tr("Continue", "متابعة") + '</button>' +
      '<p class="muted forgot"><a href="#" id="r-back">' + tr("Back to username and password", "الرجوع لاسم المستخدم وكلمة المرور") + '</a></p></form>';
    $("#r-back").onclick = function (e) { e.preventDefault(); viewLogin(box); };
    $("#g-rec").onsubmit = function (e) {
      e.preventDefault();
      var code = normCode($("#r-code").value), b = $("button[type=submit]", this), err = $("#r-err");
      var ids = Object.keys(box.recovery || {});
      if (code.length < 16 || !ids.length) { err.textContent = tr("This code doesn’t work.", "هذا الكود غير صحيح."); return; }
      b.disabled = true; err.textContent = tr("Checking...", "جارٍ التحقق...");
      (function tryAt(i) {
        if (i >= ids.length) { err.textContent = tr("This code doesn’t work.", "هذا الكود غير صحيح."); b.disabled = false; return; }
        unwrapKey(box.recovery[ids[i]], code).then(function (raw) {
          return openData(raw, box.box).then(function (data) {
            var m = (data.users || []).filter(function (x) { return x.id === ids[i]; })[0];
            if (!m) throw 0;
            err.textContent = "";
            newPassAfterRecovery(box, raw, data, m);
          });
        }, function () { tryAt(i + 1); }).catch(function () { err.textContent = tr("This code doesn’t work.", "هذا الكود غير صحيح."); b.disabled = false; });
      })(0);
    };
  }
  function newPassAfterRecovery(box, raw, data, m) {
    var card = $(".g-card");
    card.outerHTML = '<form class="g-card" id="g-np"><span class="logo-chip big"><img src="../assets/img/logo-icon.png" alt=""></span><h1>' + tr("Choose a new password", "اختر كلمة مرور جديدة") + '</h1>' +
      '<p>' + tr("Your username is ", "اسم المستخدم الخاص بك: ") + '<b dir="ltr">' + esc(m.u) + '</b></p>' +
      '<label class="fld"><span>New password (at least 10 characters)</span><input class="inp ltr" id="n-1" type="password" autocomplete="new-password" minlength="10" required></label>' +
      '<label class="fld"><span>Type the new password again</span><input class="inp ltr" id="n-2" type="password" autocomplete="new-password" minlength="10" required></label>' +
      '<div class="err" id="n-err"></div><button class="btn pri" type="submit">Save and log in</button></form>';
    $("#g-np").onsubmit = function (e) {
      e.preventDefault();
      var a = $("#n-1").value, c = $("#n-2").value, b = $("button[type=submit]", this), err = $("#n-err");
      if (a.length < 10) { err.textContent = "The password needs at least 10 characters."; return; }
      if (a !== c) { err.textContent = "The two passwords don’t match."; return; }
      b.disabled = true; err.textContent = "Saving...";
      var v = { token: data.token, umami: data.umami || "", k: bytesB64(raw), me: m };
      S.vault = v;
      getFile(AUTH_FILE).then(function (f) {
        var j = JSON.parse(f.text);
        return wrapKey(raw, a).then(function (e2) { j.logins[m.id] = e2; return writeAuth(j, "Reset password with recovery code", f.sha); });
      }).then(function () { saveSession(v); route(true); toast(tr("Done ✓ Log in with your new password from now on.", "تم ✓ استخدم كلمة المرور الجديدة من الآن."), false, 6000); })
        .catch(function () { S.vault = null; b.disabled = false; err.textContent = tr("Couldn’t save. The website key may have stopped working. Check your internet and try again.", "تعذّر الحفظ. ربما توقف مفتاح الموقع عن العمل. تحقق من الإنترنت وحاول مرة أخرى."); });
    };
  }

  /* ---------- website connection (GitHub key), manager only ---------- */
  function updateToken(why) {
    modal('<h1>Update GitHub key</h1><p class="muted">' + esc(why || "The dashboard saves your work on GitHub with this key. Paste a new key if the old one stopped working or after someone leaves the team.") + "</p>" +
      '<label class="fld"><span>New GitHub key (token)</span><input class="inp ltr" id="t-new" type="password" autocomplete="off"><small>Fine-grained token for the website repository only. Contents: Read and write. Actions: Read-only.</small></label>' +
      '<div class="err" id="t-err"></div><div class="row"><button class="btn pri" id="t-ok">Save</button><button class="btn ghost" id="t-no">Cancel</button></div>',
      function (box, close) {
        $("#t-no", box).onclick = close;
        $("#t-ok", box).onclick = function () {
          var tok = $("#t-new", box).value.trim(), err = $("#t-err", box), btn = this;
          if (!tok) { err.textContent = "Please paste the key."; return; }
          btn.disabled = true; err.textContent = "Checking...";
          checkToken(tok).then(function (bad) {
            if (bad) throw { msg: bad };
            var old = S.vault.token; S.vault.token = tok;                      // save with the new key
            return loadTeam().then(function (t) { t.data.token = tok; return saveTeam(t, "Update GitHub key"); })
              .catch(function (e) { S.vault.token = old; throw e; });
          }).then(function () { saveSession(S.vault); close(); toast("GitHub key updated ✓"); route(true); })
            .catch(function (e) { btn.disabled = false; err.textContent = (e && e.msg) || "Something went wrong. Please try again."; });
        };
      });
  }

  /* ---------- visitor counter (Umami), manager only ---------- */
  function setupUmamiOwn() {
    var host = umamiHost();
    modal('<h1>Connect visitor counter</h1><p class="muted">' + tr("Log in once with your Umami account. We keep only a sign-in key, locked with your team password. Your Umami password is not saved.", "سجّل دخول مرة واحدة بحساب Umami. بنحفظ مفتاح دخول بس، مقفول بباسورد الفريق. باسورد Umami مش بيتحفظ.") + "</p>" +
      '<p class="muted" translate="no" style="font-size:13px"><a href="' + esc(host) + '" target="_blank" rel="noopener">' + esc(host.replace(/^https:\/\//, "")) + "</a></p>" +
      '<label class="fld"><span>Website ID</span><input class="inp ltr" id="u-id" dir="ltr" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value="' + esc(umamiId()) + '"></label>' +
      '<label class="fld"><span>' + tr("Umami username", "اسم المستخدم في Umami") + '</span><input class="inp ltr" id="u-user" dir="ltr" autocomplete="off"></label>' +
      '<label class="fld"><span>' + tr("Umami password", "باسورد Umami") + '</span><input class="inp ltr" id="u-pass" dir="ltr" type="password" autocomplete="off"></label>' +
      '<div class="err" id="u-err"></div><div class="row"><button class="btn pri" id="u-ok">Save</button><button class="btn ghost" id="u-no">Cancel</button></div>',
      function (box, close) {
        $("#u-no", box).onclick = close;
        $("#u-ok", box).onclick = function () {
          var id = $("#u-id", box).value.trim(), user = $("#u-user", box).value.trim(), pass = $("#u-pass", box).value, err = $("#u-err", box), btn = this, key;
          if (!/^[0-9a-f-]{36}$/i.test(id)) { err.textContent = "This Website ID doesn’t look right. Copy it exactly from Umami."; return; }
          if (!user || !pass) { err.textContent = tr("Please type your Umami username and password.", "اكتب اسم المستخدم والباسورد بتوع Umami."); return; }
          btn.disabled = true; err.textContent = "Checking...";
          fetch(host + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ username: user, password: pass }) })
            .catch(function () { throw { msg: "Can’t reach Umami. Check your internet and try again." }; })
            .then(function (r) { if (!r.ok) throw { msg: r.status === 401 || r.status === 403 ? tr("Wrong Umami username or password.", "اسم المستخدم أو الباسورد غلط.") : tr("Umami returned an error (", "Umami رجّع خطأ (") + r.status + ")." }; return r.json(); })
            .then(function (j) { key = j && j.token; if (!key) throw { msg: "Umami didn’t send a sign-in key." };
              return fetch(host + "/api/websites/" + id + "/stats?startAt=" + dayStart(0) + "&endAt=" + Date.now(), { headers: umHeaders(key) }); })
            .then(function (r) { if (!r.ok) throw { msg: r.status === 404 ? "This Website ID was not found." : tr("This account can’t see this website.", "الحساب ده مش شايف الموقع ده.") }; })
            .then(function () {
              err.textContent = "Saving...";
              return loadTeam().then(function (t) { t.data.umami = key; return saveTeam(t, "Connect visitor counter"); })
                .then(function () { S.vault.umami = key; saveSession(S.vault); return getFile(CFG_FILE); }).then(function (f) {
                  var t = f.text.replace(/UMAMI_WEBSITE_ID:\s*"[^"]*"/, 'UMAMI_WEBSITE_ID: "' + id + '"');
                  return t === f.text ? null : putFile(CFG_FILE, textB64(t), "Connect visitor counter", f.sha);
                });
            })
            .then(function () { window.SITE_CONFIG.UMAMI_WEBSITE_ID = id; close(); toast("Visitor counter connected ✓", false, 4000); route(true); })
            .catch(function (e) { btn.disabled = false; err.textContent = (e && e.msg) || "Something went wrong. Please try again."; });
        };
      });
  }

  function setupUmami() {
    $("#menu-pop") && ($("#menu-pop").hidden = true);
    if (!isBoss()) return;
    if (umamiHost()) return setupUmamiOwn();
    modal('<h1>Connect visitor counter</h1><p class="muted">' + tr("We use Umami (free). You only do this once:", "نستخدم Umami (مجاني). تعملها مرة واحدة بس:") + "</p>" +
      '<ol translate="no" style="margin:0 0 16px;padding-inline-start:20px;font-size:14px;line-height:1.9">' +
      tr('<li>Go to <a href="https://cloud.umami.is/signup" target="_blank" rel="noopener">cloud.umami.is</a> and make a free account.</li>' +
        '<li>Tap <b>Add website</b>, type the website name and link, then copy the <b>Website ID</b>.</li>' +
        '<li>Go to <b>Settings → API keys</b>, make a new key and copy it.</li>',
        '<li>ادخل على <a href="https://cloud.umami.is/signup" target="_blank" rel="noopener">cloud.umami.is</a> واعمل حساب مجاني.</li>' +
        '<li>اضغط <b>Add website</b>، واكتب اسم الموقع ورابطه، وبعدين انسخ <b>Website ID</b>.</li>' +
        '<li>ادخل <b>Settings ← API keys</b>، اعمل مفتاح جديد وانسخه.</li>') + "</ol>" +
      '<label class="fld"><span>Website ID</span><input class="inp ltr" id="u-id" dir="ltr" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value="' + esc(umamiId()) + '"></label>' +
      '<label class="fld"><span>API key</span><input class="inp ltr" id="u-key" dir="ltr" type="password" autocomplete="off" placeholder="' + (S.vault.umami ? "Saved (type a new key to change it)" : "api_...") + '"></label>' +
      '<div class="err" id="u-err"></div><div class="row"><button class="btn pri" id="u-ok">Save</button><button class="btn ghost" id="u-no">Cancel</button></div>',
      function (box, close) {
        $("#u-no", box).onclick = close;
        $("#u-ok", box).onclick = function () {
          var id = $("#u-id", box).value.trim(), key = $("#u-key", box).value.trim() || S.vault.umami || "", err = $("#u-err", box), btn = this;
          if (!/^[0-9a-f-]{36}$/i.test(id)) { err.textContent = "This Website ID doesn’t look right. Copy it exactly from Umami."; return; }
          if (!key) { err.textContent = "Please add the API key."; return; }
          btn.disabled = true; err.textContent = "Checking...";
          fetch(UMAMI_API + "/websites/" + id + "/stats?startAt=" + dayStart(0) + "&endAt=" + Date.now(), { headers: { "x-umami-api-key": key, Accept: "application/json" } })
            .catch(function () { throw { msg: "Can’t reach Umami. Check your internet and try again." }; })
            .then(function (r) { if (!r.ok) throw { msg: r.status === 401 || r.status === 403 ? "This API key doesn’t work, or it can’t access this website." : r.status === 404 ? "This Website ID was not found." : tr("Umami returned an error (", "Umami رجّع خطأ (") + r.status + ")." }; })
            .then(function () {
              err.textContent = "Saving...";
              return loadTeam().then(function (t) { t.data.umami = key; return saveTeam(t, "Connect visitor counter"); })
                .then(function () { S.vault.umami = key; saveSession(S.vault); return getFile(CFG_FILE); }).then(function (f) {
                  var t = f.text;
                  if (/UMAMI_WEBSITE_ID:\s*"[^"]*"/.test(t)) t = t.replace(/UMAMI_WEBSITE_ID:\s*"[^"]*"/, 'UMAMI_WEBSITE_ID: "' + id + '"');
                  else t = t.replace(/(GA4_ID:[^\n]*\n)/, '$1  UMAMI_WEBSITE_ID: "' + id + '",  // عداد الزوار (Umami) — بيتظبط من لوحة التحكم\n');
                  return t === f.text ? null : putFile(CFG_FILE, textB64(t), "Connect visitor counter", f.sha);
                });
            })
            .then(function () { window.SITE_CONFIG = window.SITE_CONFIG || {}; window.SITE_CONFIG.UMAMI_WEBSITE_ID = id; close(); toast("Visitor counter connected ✓ Counting starts after the website updates (about 1 minute).", false, 5000); route(true); })
            .catch(function (e) { btn.disabled = false; err.textContent = (e && e.msg) || "Something went wrong. Please try again."; });
        };
      });
  }

  /* ---------- team (manager only) ---------- */
  var USER_RE = /^[a-z0-9._-]{3,30}$/i;
  function makePassword() {
    var abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(12)), s = "";
    for (var i = 0; i < r.length; i++) { s += abc[r[i] % abc.length]; if (i === 3 || i === 7) s += "-"; }
    return s;
  }
  function permLabel(p) { var x = PERMS.filter(function (q) { return q[0] === p; })[0]; return x ? tr(x[1], x[2]) : p; }
  // load the newest copy, change it, save it (so two managers don't overwrite each other)
  function teamChange(fn, msg) { return loadTeam().then(function (t) { return Promise.resolve(fn(t)).then(function () { return saveTeam(t, msg); }); }); }
  function viewUsers() {
    shell("users", loadingHtml());
    loadTeam().then(function (t) {
      var users = t.data.users || [], my = me().id;
      var rows = users.map(function (u) {
        var boss = u.role === "manager";
        var chips = boss ? '<span class="tag">Everything</span>' : (u.perms && u.perms.length ? u.perms.map(function (p) { return '<span class="tag soft" translate="no">' + esc(permLabel(p)) + "</span>"; }).join("") : '<span class="tag draft">No access yet</span>');
        return '<div class="card urow">' + avaHtml(u, "big") +
          '<div class="m"><b><span translate="no">' + esc(u.name || u.u) + "</span>" + (u.id === my ? ' <small class="muted">(you)</small>' : "") + "</b>" +
          '<small><span class="tag ' + (boss ? "boss" : "") + '">' + (boss ? "Manager" : "Staff") + '</span><span dir="ltr" translate="no">@' + esc(u.u) + "</span></small>" +
          '<div class="chips2">' + chips + "</div></div>" +
          '<div class="a"><button class="btn sm" data-edit="' + esc(u.id) + '">' + ic("edit") + "<span>Edit</span></button>" +
          (u.id === my ? "" : '<button class="btn sm danger" data-rm="' + esc(u.id) + '">' + ic("trash") + "<span>Remove</span></button>") + "</div></div>";
      }).join("");
      $("#main").innerHTML =
        '<div class="h"><div><h1>Team</h1><p>Give each person their own username and password, and choose what they can see.</p></div>' +
        '<button class="btn pri" id="u-add">' + ic("useradd") + "<span>Add a person</span></button></div>" +
        '<div class="plist">' + rows + "</div>" +
        '<div class="grid g2 sec">' +
        '<div class="card"><h2>' + ic("shield") + "Good to know</h2><ul class=\"tips\">" +
        "<li>Managers can see and change everything, including this page.</li>" +
        "<li>Staff only see the pages you tick for them.</li>" +
        "<li>Send each password to the person privately, not in a group chat.</li>" +
        "<li>When someone leaves, remove them here. Then update the GitHub key.</li></ul></div>" +
        '<div class="card"><h2>' + ic("github") + "Website connection</h2>" +
        '<p class="muted" style="margin-top:0">The dashboard saves your work on GitHub with a key. If saving stops working, or after someone leaves the team, put in a new key.</p>' +
        '<button class="btn" id="u-token">' + ic("key") + "<span>Update GitHub key</span></button></div></div>";
      $("#u-add").onclick = function () { userModal(t, null); };
      $("#u-token").onclick = function () { updateToken(); };
      $$("[data-edit]").forEach(function (b) { b.onclick = function () { userModal(t, users.filter(function (u) { return u.id === b.dataset.edit; })[0]); }; });
      $$("[data-rm]").forEach(function (b) {
        b.onclick = function () {
          var u = users.filter(function (x) { return x.id === b.dataset.rm; })[0]; if (!u) return;
          confirmBox(tr("Remove ", "حذف ") + (u.name || u.u) + "?", "This person will not be able to log in anymore.", "Remove", true).then(function (ok) {
            if (!ok) return;
            toast("Saving...", false, 0);
            teamChange(function (t2) {
              t2.data.users = (t2.data.users || []).filter(function (x) { return x.id !== u.id; });
              delete t2.j.logins[u.id]; if (t2.j.recovery) delete t2.j.recovery[u.id];
            }, "Remove a team member").then(function () { toast("Removed ✓"); viewUsers(); })
              .catch(function () { toast("Couldn’t save. Check your internet and try again.", true, 6000); });
          });
        };
      });
    }).catch(function (e) {
      if (e && e.message === "401") return;
      $("#main").innerHTML = '<div class="card empty">Can’t load the team right now. Check your internet and try again.</div>';
    });
  }
  function userModal(t, u) {
    var isNew = !u; u = u || { u: "", name: "", role: "staff", perms: ["dash", "posts", "write"] };
    var boxes = PERMS.map(function (p) {
      return '<label class="check"><input type="checkbox" data-p="' + p[0] + '"' + ((u.perms || []).indexOf(p[0]) >= 0 ? " checked" : "") + '><span translate="no">' + esc(tr(p[1], p[2])) + "</span></label>";
    }).join("");
    var photo = u.photo || "";
    modal('<h1>' + (isNew ? "Add a person" : "Edit person") + "</h1>" + PHOTO_FIELD +
      '<label class="fld"><span>Full name</span><input class="inp" id="m-name" maxlength="60" value="' + esc(u.name || "") + '" placeholder="Example: Sara Ahmed"></label>' +
      '<label class="fld"><span>Username</span><input class="inp ltr" id="m-user" dir="ltr" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(u.u || "") + '"' + (isNew ? "" : " disabled") + ' placeholder="sara"><small>' + (isNew ? "English letters and numbers, no spaces. They use it to log in." : "The username can’t be changed.") + "</small></label>" +
      '<label class="fld"><span>' + (isNew ? "Password" : "New password (leave empty to keep the old one)") + '</span><div class="pw"><input class="inp ltr" id="m-pass" type="text" autocomplete="new-password" spellcheck="false"><button type="button" class="btn sm" id="m-gen">Make one</button></div><small>At least 10 characters.</small></label>' +
      '<div class="fld"><span>Role</span><div class="seg" id="m-role"><button type="button" data-r="staff">Staff</button><button type="button" data-r="manager">Manager</button></div></div>' +
      '<div class="fld" id="m-perms"><span>What can this person do?</span><div class="checks">' + boxes + "</div></div>" +
      '<p class="muted" id="m-bossnote" style="font-size:13.5px">A manager can see and change everything, and can add or remove people.</p>' +
      '<div class="err" id="m-err"></div><div class="row"><button class="btn pri" id="m-ok">Save</button><button class="btn ghost" id="m-no">Cancel</button></div>',
      function (box, close) {
        var role = u.role === "manager" ? "manager" : "staff";
        photoField(box, u, function (d) { photo = d; });
        function drawRole() { $$("#m-role button", box).forEach(function (b) { b.classList.toggle("on", b.dataset.r === role); }); $("#m-perms", box).hidden = role === "manager"; $("#m-bossnote", box).hidden = role !== "manager"; }
        $$("#m-role button", box).forEach(function (b) { b.onclick = function () { role = b.dataset.r; drawRole(); }; });
        drawRole();
        // ticking "write", "publish" or "delete" also ticks "see the list of articles"; "publish" also ticks "write"
        $$("[data-p]", box).forEach(function (c) {
          c.onchange = function () {
            var p = c.dataset.p, get = function (k) { return $('[data-p="' + k + '"]', box); };
            if (c.checked && (p === "write" || p === "publish" || p === "delete")) get("posts").checked = true;
            if (c.checked && p === "publish") get("write").checked = true;
            if (!c.checked && p === "posts") ["write", "publish", "delete"].forEach(function (k) { get(k).checked = false; });
            if (!c.checked && p === "write") get("publish").checked = false;
          };
        });
        $("#m-gen", box).onclick = function () { $("#m-pass", box).value = makePassword(); };
        $("#m-no", box).onclick = close;
        $("#m-ok", box).onclick = function () {
          var name = $("#m-name", box).value.replace(/\s+/g, " ").trim(), user = $("#m-user", box).value.trim().toLowerCase(), pass = $("#m-pass", box).value, err = $("#m-err", box), btn = this;
          var perms = $$("[data-p]", box).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.p; });
          if (!name) { err.textContent = "Please type the name."; return; }
          if (isNew && !USER_RE.test(user)) { err.textContent = "The username needs 3 to 30 English letters or numbers, with no spaces."; return; }
          if ((isNew || pass) && pass.length < 10) { err.textContent = "The password needs at least 10 characters."; return; }
          if (role === "staff" && !perms.length) { err.textContent = "Tick at least one thing this person can do."; return; }
          btn.disabled = true; err.textContent = "Saving...";
          var raw = b64Bytes(S.vault.k), saved = null;
          (isNew ? userId(user) : Promise.resolve(u.id)).then(function (id) {
            return teamChange(function (t2) {
              var list = t2.data.users = t2.data.users || [];
              var cur = list.filter(function (x) { return x.id === id; })[0];
              if (isNew && cur) throw { msg: "This username is already taken. Choose another one." };
              if (!isNew && !cur) throw { msg: "This person was removed. Close this window and try again." };
              if (!isNew && cur.role === "manager" && role !== "manager" && list.filter(function (x) { return x.role === "manager"; }).length < 2) throw { msg: "The team needs at least one manager. Make someone else a manager first." };
              var rec = cur || { id: id, u: user }; rec.name = name; rec.role = role; rec.perms = role === "manager" ? [] : perms;
              if (okPhoto(photo)) rec.photo = photo; else delete rec.photo;
              if (isNew) { rec.added = today(); list.push(rec); }
              saved = rec;
              return pass ? wrapKey(raw, pass).then(function (e) { t2.j.logins[id] = e; }) : null;
            }, isNew ? "Add a team member" : "Update a team member");
          }).then(function () {
            if (saved.id === me().id) { S.vault.me = saved; saveSession(S.vault); }
            close();
            if (pass) shareLogin(saved, pass); else toast("Saved ✓");
            if (saved.id === me().id && saved.role !== "manager") route(true); else viewUsers();
          }).catch(function (e) { btn.disabled = false; err.textContent = (e && e.msg) || "Couldn’t save. Check your internet and try again."; });
        };
      });
  }
  function shareLogin(u, pass) {
    var link = location.href.split("#")[0];
    var text = tr("Dar Alamana dashboard", "لوحة تحكم دار الأمانة") + "\n" + link + "\n" + tr("Username: ", "اسم المستخدم: ") + u.u + "\n" + tr("Password: ", "كلمة المرور: ") + pass;
    modal('<h1>Saved ✓</h1><p class="muted">Send these login details to the person privately. The password is shown only now.</p>' +
      '<pre class="share" translate="no" dir="ltr">' + esc(text) + "</pre>" +
      '<div class="row"><button class="btn pri" id="sh-copy">Copy</button><button class="btn ghost" id="sh-ok">Done</button></div>',
      function (box, close) {
        $("#sh-ok", box).onclick = close;
        $("#sh-copy", box).onclick = function () {
          var b = this;
          (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { b.textContent = tr("Copied ✓", "تم النسخ ✓"); })
            .catch(function () { var r = document.createRange(); r.selectNodeContents($(".share", box)); var s = getSelection(); s.removeAllRanges(); s.addRange(r); });
        };
      });
  }

  /* ---------- login ---------- */
  function viewLogin(box, msg) {
    var mode = !box ? "setup" : box.logins ? "team" : "old";
    var logo = '<span class="logo-chip big"><img src="../assets/img/logo-icon.png" alt=""></span>';
    app.innerHTML = '<div class="login"><div class="login-lang">' + langBtn("btn sm ghost") + "</div>" +
      (mode !== "setup"
        ? '<form class="g-card" id="g-login">' + logo + "<h1>Dar Alamana Dashboard</h1><p>" + (mode === "old" ? "New: everyone now logs in with a username. Choose a username for the manager account and type your current password." : "Type your username and password to log in") + "</p>" +
          '<label class="fld"><span>Username</span><input class="inp ltr" id="g-user" dir="ltr" autocomplete="username" autocapitalize="off" spellcheck="false" required' + (mode === "old" ? ' placeholder="admin"' : "") + "></label>" +
          '<label class="fld"><span>Password</span><input class="inp ltr" id="g-pass" type="password" autocomplete="current-password" required></label>' +
          '<div class="err" id="g-err">' + esc(msg || "") + '</div><button class="btn pri" type="submit">Log in</button>' +
          '<p class="muted forgot">Forgot your password? Ask the manager to set a new one for you.</p>' +
          (mode === "team" ? '<div class="alt-login"><span>' + tr("or", "أو") + '</span></div><button type="button" class="btn ghost" id="g-rc">' + ic("lock") + '<span>' + tr("Log in with recovery code", "الدخول بكود الاستعادة") + '</span></button>' : "") + '</form>'
        : '<form class="g-card" id="g-setup">' + logo + "<h1>First-time setup</h1><p>Paste your GitHub key and make the manager account.</p>" +
          '<label class="fld"><span>GitHub key (token)</span><input class="inp ltr" id="s-token" type="password" autocomplete="off" required></label>' +
          '<label class="fld"><span>Your name</span><input class="inp" id="s-name" maxlength="60" required></label>' +
          '<label class="fld"><span>Username</span><input class="inp ltr" id="s-user" dir="ltr" autocomplete="username" autocapitalize="off" spellcheck="false" required placeholder="admin"></label>' +
          '<label class="fld"><span>Password (at least 10 characters)</span><input class="inp ltr" id="s-pass" type="password" autocomplete="new-password" minlength="10" required></label>' +
          '<label class="fld"><span>Type it again</span><input class="inp ltr" id="s-pass2" type="password" autocomplete="new-password" minlength="10" required></label>' +
          '<div class="err" id="s-err"></div><button class="btn pri" type="submit">Save and log in</button></form>') +
      '<div class="dev-sig"><span>© ' + new Date().getFullYear() + ' Ahmed Al Gamal</span><a href="https://wa.me/971507761628?text=' + encodeURIComponent("مرحبًا أحمد، أتواصل معك من موقع دار الأمانة") + '" target="_blank" rel="noopener" class="dev-wa" title="WhatsApp" aria-label="WhatsApp"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg></a></div></div>';
    $$("[data-act=lang]").forEach(function (b) { b.onclick = function () { switchLang(LANG === "ar" ? "en" : "ar"); }; });
    if (mode === "setup") {
      $("#g-setup").onsubmit = function (e) {
        e.preventDefault(); var tok = $("#s-token").value.trim(), name = $("#s-name").value.trim(), user = $("#s-user").value.trim().toLowerCase(), p = $("#s-pass").value, b = $("button[type=submit]", this), err = $("#s-err");
        if (!USER_RE.test(user)) { err.textContent = "The username needs 3 to 30 English letters or numbers, with no spaces."; return; }
        if (p.length < 10) { err.textContent = "The password needs at least 10 characters."; return; }
        if (p !== $("#s-pass2").value) { err.textContent = "The two passwords don’t match."; return; }
        b.disabled = true; err.textContent = "";
        checkToken(tok).then(function (why) {
          if (why) throw why;
          return newAuth(tok, "", user, name, p).then(function (x) {
            S.vault = { token: tok, umami: "", k: bytesB64(x.raw), me: x.me };
            return getFile(AUTH_FILE).then(function (f) { return writeAuth(x.j, "Set up the dashboard team", f && f.sha); }).then(function () { saveSession(S.vault); route(true); });
          });
        }).catch(function (why) { S.vault = null; err.textContent = typeof why === "string" ? why : "This key doesn’t work, or it can’t open the website files."; b.disabled = false; });
      };
      return;
    }
    if ($("#g-rc")) $("#g-rc").onclick = function () { recoveryLogin(box); };
    $("#g-login").onsubmit = function (e) {
      e.preventDefault();
      var user = $("#g-user").value.trim().toLowerCase(), pass = $("#g-pass").value, b = $("button[type=submit]", this), err = $("#g-err");
      b.disabled = true; err.textContent = "";
      var wrong = function () { err.textContent = "Wrong username or password. Please try again."; b.disabled = false; };
      if (mode === "old") {
        // one-time move from the single shared password to team logins
        if (!USER_RE.test(user)) { err.textContent = "The username needs 3 to 30 English letters or numbers, with no spaces."; b.disabled = false; return; }
        unseal(box, pass).then(function (v) {
          return checkToken(v.token).then(function (why) {
            if (why) { err.textContent = why; b.disabled = false; return; }
            return newAuth(v.token, v.umami, user, user, pass).then(function (x) {
              S.vault = { token: v.token, umami: v.umami || "", k: bytesB64(x.raw), me: x.me };
              return getFile(AUTH_FILE).then(function (f) { return writeAuth(x.j, "Move the dashboard to team logins", f && f.sha); })
                .then(function () { saveSession(S.vault); route(true); toast(tr("Done ✓ You are the manager. From now on log in with the username ", "تم ✓ أنت المدير. من الآن ادخل باسم المستخدم ") + user, false, 7000); });
            });
          });
        }, wrong).catch(function () { S.vault = null; err.textContent = "Something went wrong. Please try again."; b.disabled = false; });
        return;
      }
      userId(user).then(function (id) {
        var entry = box.logins[id]; if (!entry) throw 0;
        return unwrapKey(entry, pass).then(function (raw) {
          return openData(raw, box.box).then(function (data) {
            var m = (data.users || []).filter(function (x) { return x.id === id; })[0]; if (!m) throw 0;
            return { raw: raw, data: data, m: m };
          });
        });
      }).then(function (x) {
        var v = { token: x.data.token, umami: x.data.umami || "", k: bytesB64(x.raw), me: x.m };
        return checkToken(v.token).then(function (why) {
          if (why && x.m.role !== "manager") { err.textContent = "The website connection stopped working. Ask the manager to update the GitHub key."; b.disabled = false; return; }
          saveSession(v); route(true);
          if (why) setTimeout(function () { updateToken(why); }, 300);
        });
      }, wrong);
    };
  }

  /* ---------- navigation ---------- */
  function failView(e) {
    if (e && e.message === "401") return;
    $("#main").innerHTML = '<div class="card empty">Can’t load your data right now. Check your internet and try again.<br><br><button class="btn" id="retry">Try again</button></div>';
    var rb = $("#retry"); if (rb) rb.onclick = function () { location.reload(); };
  }
  function viewNoAccess() {
    shell("none", '<div class="card empty">' + ic("lock") + "<h2>No pages yet</h2><p>The manager hasn’t given you access to any page yet. Please ask the manager.</p></div>");
  }
  var lastHash = location.hash, skip = false;
  function route(force) {
    if (!S.vault) {
      var msg = ""; try { msg = sessionStorage.getItem("gate-msg") || ""; sessionStorage.removeItem("gate-msg"); } catch (e) {}
      return fetchAuthBox().then(function (box) { viewLogin(box && (box.data || box.logins) ? box : null, msg); });
    }
    var h = location.hash.replace(/^#\/?/, ""), m;
    if (!force && h === lastHash.replace(/^#\/?/, "") && app.firstChild && app.firstChild.className === "top") return;
    lastHash = location.hash;
    var tabs = allowedTabs();
    if (!tabs.length) return viewNoAccess();
    if ((h === "new" || /^edit\//.test(h)) && !can("write")) h = "";
    if ((h === "posts" && !can("posts")) || (h === "settings" && !can("settings")) || (h === "users" && !isBoss())) h = "";
    if (h === "" && !can("dash")) { location.replace("#/" + tabs[0][0]); return; }
    if (h === "new") viewEditor();
    else if ((m = h.match(/^edit\/(ar|en)\/(.+)$/))) viewEditor(m[1], decodeURIComponent(m[2]));
    else if (h === "posts") viewPosts();
    else if (h === "settings") viewSettings();
    else if (h === "users") viewUsers();
    else if (h === "account") viewAccount();
    else if (h === "visitors" && can("dash")) viewVisitors();
    else viewDash();
  }
  window.addEventListener("hashchange", function () {
    if (skip) { skip = false; return; }
    if (S.dirty) {
      var to = location.hash; skip = true; history.replaceState(null, "", lastHash || "#/");
      confirmBox("Leave without saving?", "You have changes that are not saved. They will be lost if you leave.", "Leave without saving", true).then(function (ok) {
        skip = false; if (ok) { S.dirty = false; location.hash = to; }
      });
      return;
    }
    route(true);
  });
  window.addEventListener("beforeunload", function (e) { if (S.dirty) { e.preventDefault(); e.returnValue = ""; } });

  window.__darMd = { toHtml: mdToHtml, toMd: htmlToMd };   // for tests
  S.vault = loadSession();
  if (S.vault) refreshMe().then(function () { route(true); }); else route(true);
})();
