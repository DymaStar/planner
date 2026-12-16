// Menu item «Жива заставка з годинником» (Android only). Kept out of app.js on purpose: it only adds one button
// to the ☰ menu. The intent link opens the wallpaper screen of the installed APK; without the APK, Chrome
// follows the fallback and downloads it.
(function () {
  if (!/Android/i.test(navigator.userAgent)) return;
  var APK = 'https://github.com/DymaStar/planner/releases/latest/download/planner.apk';
  var LINK = 'intent://wallpaper#Intent;scheme=planner;package=io.github.dymastar.planner;S.browser_fallback_url=' + encodeURIComponent(APK) + ';end';
  var ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><circle cx="12" cy="11" r="3.6"/><path d="M12 9.4V11l1.1.8M10 18.5h4"/></svg>';
  function add() {
    var ex = document.querySelector('.menu [data-m=export]');
    if (!ex || ex.parentNode.querySelector('[data-m=wallpaper]')) return;
    var b = document.createElement('button');
    b.setAttribute('data-m', 'wallpaper');
    b.innerHTML = ICO + _t('Встановити живу заставку з годинником');
    b.onclick = function () { location.href = LINK; };
    ex.parentNode.insertBefore(b, ex);
  }
  new MutationObserver(add).observe(document.body, { childList: true, subtree: true });
})();
