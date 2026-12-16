/* Мова інтерфейсу. Українська — основна: рядки в app.js написані українською і є ключами словників.
   _t('текст') і _t`шаблон ${x}` повертають переклад для обраної мови або сам текст, якщо перекладу немає.
   Словник обраної мови (i18n/<мова>.js) підвантажується тут же, до app.js. Зміна мови = перезавантаження. */
(function () {
  var LANGS = { uk: 'uk-UA', ru: 'ru-RU', en: 'en-US', de: 'de-DE' };
  var lang = null;
  try { lang = localStorage.getItem('lang'); } catch (e) {}
  if (!LANGS[lang]) {
    // уже користувався застосунком (є будь-які налаштування) — лишаємо українську, як і було
    var used = false; try { used = localStorage.length > 0; } catch (e) {}
    if (used) lang = 'uk';
    else {
      var L = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'uk']).map(function (x) { return String(x).slice(0, 2).toLowerCase(); });
      lang = 'en';
      for (var i = 0; i < L.length; i++) if (LANGS[L[i]]) { lang = L[i]; break; }
    }
    try { localStorage.setItem('lang', lang); } catch (e) {}
  }
  window.LANG = lang; window.LOC = LANGS[lang];
  document.documentElement.lang = lang;
  window.I18N = {};
  if (lang !== 'uk') document.write('<script src="i18n/' + lang + '.js"><\/script>');
})();
(function () {
  var CY = /[А-Яа-яІіЇїЄєҐґ]/;
  var RUN = /[^<>"\n]*[А-Яа-яІіЇїЄєҐґ][^<>"\n]*/g;
  var SKIP = /(?:data-[\w-]+|value|id|name|class|href|src|for|type)="$/;
  var cache = new Map(), tcache = new WeakMap();
  function str(s) {
    if (window.LANG === 'uk' || typeof s !== 'string' || !CY.test(s)) return s;
    var c = cache.get(s); if (c !== undefined) return c;
    var D = window.I18N;
    var r = s.replace(RUN, function (m, off, all) {
      if (SKIP.test(all.slice(Math.max(0, off - 40), off))) return m;
      var k = m.trim(), v = D[k];
      if (v == null) return m;
      var a = m.indexOf(k);
      return m.slice(0, a) + v + m.slice(a + k.length);
    });
    cache.set(s, r); return r;
  }
  window._t = function (a) {
    if (a && a.raw && Array.isArray(a)) {
      var p = tcache.get(a);
      if (!p) { p = window.LANG === 'uk' ? a.slice() : a.map(str); tcache.set(a, p); }
      var out = p[0];
      for (var i = 1; i < p.length; i++) out += arguments[i] + p[i];
      return out;
    }
    return str(a);
  };
  // множина: forms = [1, 2–4, 5+] (як в українській); для en/de — однина лише для 1
  window._plural = function (n, forms) {
    n = Math.abs(Math.round(+n || 0));
    if (window.LANG === 'en' || window.LANG === 'de') return forms[n === 1 ? 0 : 2];
    return forms[n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 1 : 2];
  };
  // статичні тексти й підписи з index.html
  window._tDom = function (root) {
    if (window.LANG === 'uk' || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) if (CY.test(n.nodeValue)) n.nodeValue = str(n.nodeValue);
    root.querySelectorAll('[aria-label],[title],[placeholder]').forEach(function (el) {
      ['aria-label', 'title', 'placeholder'].forEach(function (a) { var v = el.getAttribute(a); if (v && CY.test(v)) el.setAttribute(a, str(v)); });
    });
  };
})();
