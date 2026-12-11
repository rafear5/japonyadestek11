/* Çerez onayı: Google Analytics yalnızca ziyaretçi "Kabul et" derse yüklenir. */
(function () {
  var GA_ID = "G-JJGF6EKSPV";
  var KEY = "cerez-onay";
  var doc = document, win = window;

  function read() { try { return win.localStorage.getItem(KEY); } catch (e) { return null; } }
  function write(v) { try { win.localStorage.setItem(KEY, v); } catch (e) {} }

  function loadAnalytics() {
    if (win.__gaYuklendi) return;
    win.__gaYuklendi = true;
    win.dataLayer = win.dataLayer || [];
    win.gtag = function () { win.dataLayer.push(arguments); };
    var s = doc.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    doc.head.appendChild(s);
    win.gtag("js", new Date());
    win.gtag("config", GA_ID);
  }

  var bar = null;
  function closeBar() { if (bar && bar.parentNode) bar.parentNode.removeChild(bar); bar = null; }

  function policyHref() {
    var scripts = doc.getElementsByTagName("script");
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].getAttribute("src") || "";
      if (/(^|\/)consent\.js$/.test(src)) return src.replace(/assets\/consent\.js$/, "gizlilik/index.html");
    }
    return "gizlilik/index.html";
  }

  function showBar() {
    if (bar) return;
    /* style.css yüklemeyen sayfalar (bazı blog yazıları) için bant görünümü */
    if (!doc.querySelector('link[href$="style.css"]')) {
      var st = doc.createElement("style");
      st.textContent = ".cerez{position:fixed;left:16px;bottom:16px;z-index:90;width:calc(100% - 32px);max-width:440px;box-sizing:border-box;background:#fff;color:#252525;border:1px solid #ddd;border-radius:12px;padding:20px;box-shadow:0 14px 34px -14px rgba(0,0,0,.35);font:14px/1.6 system-ui,sans-serif}.cerez p{margin:0 0 10px}.cerez-baslik{font-weight:600;font-size:16px}.cerez a{color:#C62828}.cerez-butonlar{display:flex;gap:8px}.cerez button{padding:10px 16px;border-radius:8px;border:1px solid #C62828;background:#C62828;color:#fff;font:inherit;cursor:pointer}.cerez button.ghost{background:#fff;color:#C62828}";
      doc.head.appendChild(st);
    }
    bar = doc.createElement("div");
    bar.className = "cerez";
    bar.setAttribute("role", "dialog");
    bar.setAttribute("aria-label", "Çerez tercihleri");
    bar.innerHTML =
      '<p class="cerez-baslik">Çerez tercihiniz</p>' +
      '<p class="cerez-metin">Siteyi geliştirmek için, yalnızca onay verirseniz, Google Analytics ile ziyaretleri ve reklamlarımızın sonuçlarını ölçüyoruz. Reddederseniz hiçbir analiz çerezi çalışmaz. <a href="' + policyHref() + '">Gizlilik ve çerez politikası</a></p>' +
      '<div class="cerez-butonlar">' +
      '<button type="button" class="btn" data-cerez="kabul">Kabul et</button>' +
      '<button type="button" class="btn ghost" data-cerez="red">Reddet</button>' +
      '</div>';
    doc.body.appendChild(bar);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-cerez]");
      if (!b) return;
      var v = b.getAttribute("data-cerez");
      write(v);
      closeBar();
      if (v === "kabul") loadAnalytics();
      else if (win.__gaYuklendi) { win.location.reload(); }
    });
  }

  var saved = read();
  if (saved === "kabul") loadAnalytics();
  if (saved !== "kabul" && saved !== "red") {
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", showBar);
    else showBar();
  }

  /* Reklam ve ziyaret ölçümü: WhatsApp, LINE ve telefon tıklamaları (yalnızca onay verildiyse) */
  doc.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || !win.gtag) return;
    var h = a.getAttribute("href") || "";
    var ad = /wa\.me\//.test(h) ? "whatsapp_tiklama" : /line\.me\//.test(h) ? "line_tiklama" : /^tel:/.test(h) ? "telefon_tiklama" : null;
    if (ad) win.gtag("event", ad);
  });

  /* Alt bilgideki "Çerez ayarları" düğmesi bandı yeniden açar */
  doc.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("[data-cerez-ayar]");
    if (!t) return;
    e.preventDefault();
    showBar();
  });
})();
