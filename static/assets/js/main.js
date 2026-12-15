/* دار الأمانة — main.js */
(function () {
  var d = document, root = d.documentElement;

  // ---- حجم الخط (A+ / A-) ويتذكره ----
  var levels = ["fs--1", "", "fs-1", "fs-2"], cur = 1;
  try { var saved = localStorage.getItem("fs"); if (saved !== null) cur = +saved; } catch (e) {}
  function applyFs() { levels.forEach(function (c) { if (c) root.classList.remove(c); }); if (levels[cur]) root.classList.add(levels[cur]); }
  applyFs();
  d.querySelectorAll("[data-font]").forEach(function (b) {
    b.addEventListener("click", function () {
      cur = Math.max(0, Math.min(levels.length - 1, cur + (+b.dataset.font)));
      applyFs(); try { localStorage.setItem("fs", cur); } catch (e) {}
    });
  });

  // ---- الهيدر: شفاف فوق، وتظهر خلفيته أول ما تعمل سكرول ----
  function onScroll() { root.classList.toggle("scrolled", (window.scrollY || window.pageYOffset) > 8); }
  onScroll(); window.addEventListener("scroll", onScroll, { passive: true });

  // ---- القائمة في الموبايل ----
  // language dropdown
  d.querySelectorAll(".ldd").forEach(function (dd) {
    var b = dd.querySelector(".ldd-btn");
    function set(o) { dd.classList.toggle("open", o); b.setAttribute("aria-expanded", o); }
    b.addEventListener("click", function (ev) { ev.stopPropagation(); set(!dd.classList.contains("open")); });
    d.addEventListener("click", function (ev) { if (!dd.contains(ev.target)) set(false); });
    d.addEventListener("keydown", function (ev) { if (ev.key === "Escape") set(false); });
  });
  // phone footer: link lists open and close on tap
  d.querySelectorAll(".site-footer .fcol").forEach(function (col) {
    var h = col.querySelector("h2"), ul = col.querySelector("ul");
    if (!h || !ul || col.querySelector('a[href^="tel:"]')) return;
    col.classList.add("fold");
    h.setAttribute("role", "button"); h.setAttribute("tabindex", "0"); h.setAttribute("aria-expanded", "false");
    function tog() { var o = !col.classList.contains("open"); col.classList.toggle("open", o); h.setAttribute("aria-expanded", o); }
    h.addEventListener("click", tog);
    h.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); tog(); } });
  });
  var burger = d.querySelector(".burger"), nav = d.getElementById("nav");
  if (burger) burger.addEventListener("click", function () {
    var open = burger.getAttribute("aria-expanded") !== "true";
    burger.setAttribute("aria-expanded", open); nav.classList.toggle("open", open); root.classList.toggle("menu-open", open);
  });

  // ---- حفظ اختيار اللغة ----
  d.querySelectorAll(".ldd-menu a").forEach(function (a) {
    a.addEventListener("click", function () { try { localStorage.setItem("lang", a.getAttribute("hreflang")); } catch (e) {} });
  });

  // ---- ظهور العناصر مع السكرول ----
  var els = d.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } });
    }, { threshold: .12, rootMargin: "0px 0px -40px 0px" });
    els.forEach(function (el, i) { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
  } else els.forEach(function (el) { el.classList.add("in"); });

  // ---- تتبع النقرات ----
  d.addEventListener("click", function (ev) {
    var a = ev.target.closest("[data-track]");
    if (a && window.track) window.track(a.dataset.track, { page: location.pathname });
  });

  // ---- كارت الحجز السريع في الهيرو (اسم، جوال، خدمة، منطقة → n8n) ----
  (function () {
    var q = d.getElementById("quick");
    if (!q) return;
    var openedAt = Date.now(), sent = 0, started = false, labels = JSON.parse(q.dataset.labels);
    var err = q.querySelector(".err"), btn = q.querySelector(".qk-send");
    function v(n) { var el = q.querySelector('[name="' + n + '"]'); if (!el) return ""; if (el.tagName === "SELECT") return el.value ? el.options[el.selectedIndex].text : ""; return el.value.trim(); }
    q.addEventListener("input", function () { if (!started && window.track) { started = true; window.track("form_start", { page: location.pathname }); } });
    q.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var miss = false;
      q.querySelectorAll("[required]").forEach(function (el) { var bad = !el.value.trim(); el.classList.toggle("bad", bad); if (bad) miss = true; });
      var digits = v("phone").replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }).replace(/[\s\-+()]/g, "");
      var phoneBad = !miss && !/^\d{8,15}$/.test(digits);
      if (phoneBad) q.querySelector('[name="phone"]').classList.add("bad");
      if (miss || phoneBad) { err.hidden = false; err.textContent = miss ? q.dataset.required : q.dataset.phoneBad; return; }
      err.hidden = true;
      var hp = q.querySelector('[name="website"]');
      if ((hp && hp.value) || Date.now() - openedAt < 3000 || sent >= 3) return;
      sent++;
      var lines = [q.dataset.intro, ""];
      ["service", "area", "start", "shift", "name", "phone"].forEach(function (k) { var x = v(k); if (x) lines.push("• " + labels[k] + ": " + x); });
      var url = "https://wa.me/" + q.dataset.wa + "?text=" + encodeURIComponent(lines.join("\n"));
      var data = { source: "website", form: q.dataset.form || "hero", lang_site: d.documentElement.lang, page: location.pathname, sent_at: new Date().toISOString() };
      ["service", "who", "area", "lang", "when", "start", "shift", "name", "phone", "notes"].forEach(function (k) { data[k] = String(v(k)).slice(0, 600); });
      var label = btn.innerHTML; btn.disabled = true; btn.textContent = btn.dataset.sending || "...";
      function finish(ok) {
        btn.disabled = false; btn.innerHTML = label;
        if (ok) {
          q.querySelector(".qk-form").hidden = true; q.querySelector(".qk-fail").hidden = true; q.querySelector(".qk-done").hidden = false;
          if (window.track) window.track("lead", { channel: "form" });  // no service or health details go to ad tools
        } else {
          var fail = q.querySelector(".qk-fail"); q.querySelector(".qk-form").hidden = true; fail.hidden = false; fail.querySelector(".qk-open").href = url;
        }
      }
      var hook = (window.SITE_CONFIG || {}).N8N_LEAD_WEBHOOK;
      if (!hook || !window.fetch) { finish(false); return; }
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
      fetch(hook, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { clearTimeout(timer); finish(r.ok); })
        .catch(function () { clearTimeout(timer); finish(false); });
    });
  })();

  // ---- فورم الطلب (٣ خطوات ← واتساب) ----
  var f = d.getElementById("wizard");
  if (!f) return;
  var steps = f.querySelectorAll(".wz-step"), step = 0;
  var next = f.querySelector(".wz-next"), back = f.querySelector(".wz-back"), send = f.querySelector(".wz-send");
  var bar = f.querySelector(".wz-bar i"), num = f.querySelector(".wz-n");
  var labels = JSON.parse(f.dataset.labels);
  var openedAt = Date.now(), sentCount = 0;

  // لو جاي من صفحة خدمة، نختارها تلقائياً
  var pre = new URLSearchParams(location.search).get("service");
  if (pre) { var r = f.querySelector('input[name=service][value="' + pre + '"]'); if (r) r.checked = true; }

  function show(i) {
    steps.forEach(function (s, k) { s.hidden = k !== i; s.classList.toggle("is-on", k === i); });
    step = i; num.textContent = i + 1; bar.style.width = ((i + 1) / steps.length * 100) + "%";
    back.hidden = i === 0; next.hidden = i === steps.length - 1; send.hidden = i !== steps.length - 1;
    var first = steps[i].querySelector("legend"); if (first) { first.setAttribute("tabindex", "-1"); first.focus({ preventScroll: true }); }
    f.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function valid(i) {
    var s = steps[i], ok = true, names = {};
    s.querySelectorAll("[required]").forEach(function (el) {
      if (el.type === "radio") { names[el.name] = names[el.name] || !!s.querySelector('input[name="' + el.name + '"]:checked'); }
      else if (el.type === "checkbox") { if (!el.checked) ok = false; }
      else if (!el.value.trim()) ok = false;
    });
    for (var n in names) if (!names[n]) ok = false;
    // رقم الجوال: أرقام بس (مع + ومسافات)، من ٨ لـ ١٥ رقم
    var ph = s.querySelector('[name="phone"]'), phoneBad = false;
    if (ph && ph.value.trim()) {
      var digits = ph.value.replace(/[٠-٩]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }).replace(/[\s\-+()]/g, "");
      if (!/^\d{8,15}$/.test(digits)) { ok = false; phoneBad = true; }
    }
    var err = s.querySelector(".err"); err.hidden = ok;
    err.textContent = ok ? "" : (phoneBad && s.querySelectorAll("[required]").length && Array.prototype.every.call(s.querySelectorAll("[required]"), function (el) { return el.type === "checkbox" ? el.checked : el.type === "radio" || el.value.trim(); }) ? f.dataset.phoneBad : f.dataset.required);
    return ok;
  }
  // اختيار الخدمة ينقلك للخطوة اللي بعدها تلقائياً (أسهل لكبار السن)
  steps[0].addEventListener("change", function () { setTimeout(function () { if (valid(0)) show(1); }, 250); });
  next.addEventListener("click", function () { if (valid(step)) show(step + 1); });
  back.addEventListener("click", function () { show(step - 1); });

  function val(name) {
    var el = f.querySelector('[name="' + name + '"]:checked') || f.querySelector('[name="' + name + '"]');
    if (!el) return "";
    return (el.dataset && el.dataset.label) || el.value.trim();
  }
  var started = false;
  f.addEventListener("change", function () { if (!started && window.track) { started = true; window.track("form_start", { page: location.pathname }); } });
  f.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!valid(step)) return;
    // حماية من السبام: خانة مخفية لازم تفضل فاضية، ووقت معقول لملء الفورم، وحد أقصى للإرسال من نفس الصفحة
    var hp = f.querySelector('[name="website"]');
    if ((hp && hp.value) || Date.now() - openedAt < 4000 || sentCount >= 3) return;
    sentCount++;
    var lines = [f.dataset.intro, ""];
    ["service", "who", "area", "lang", "when", "name", "phone", "notes"].forEach(function (k) {
      var v = val(k); if (v) lines.push("• " + labels[k] + ": " + v);
    });
    var url = "https://wa.me/" + f.dataset.wa + "?text=" + encodeURIComponent(lines.join("\n"));
    var hook = (window.SITE_CONFIG || {}).N8N_LEAD_WEBHOOK;
    var data = { source: "website", lang_site: document.documentElement.lang, page: location.pathname, sent_at: new Date().toISOString() };
    ["service", "who", "area", "lang", "when", "name", "phone", "notes"].forEach(function (k) { data[k] = String(val(k)).slice(0, 600); });
    var btn = f.querySelector(".wz-send"), label = btn.textContent;
    btn.disabled = true; btn.textContent = btn.dataset.sending || "...";
    function finish(ok) {
      btn.disabled = false; btn.textContent = label;
      if (ok) {
        steps.forEach(function (s) { s.hidden = true; });
        f.querySelector(".wz-nav").hidden = true; f.querySelector(".wz-top").hidden = true;
        f.querySelector(".wz-fail").hidden = true;
        f.querySelector(".wz-done").hidden = false;
        if (window.track) window.track("lead", { channel: "form" });  // no service or health details go to ad tools
      } else {
        var fail = f.querySelector(".wz-fail"); fail.hidden = false;
        fail.querySelector(".wz-open").href = url;
        fail.scrollIntoView({ behavior: "smooth", block: "center" }); return;
      }
      f.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    // يرسل الطلب لـ n8n (بدون أي مفاتيح سرية في الموقع)، ويأكد للعميل بس لما السيرفر يرد بنجاح
    if (!hook || !window.fetch) { finish(false); return; }
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    fetch(hook, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(timer); finish(r.ok); })
      .catch(function () { clearTimeout(timer); finish(false); });
  });
})();
