/* Visit statistics with GoatCounter (no cookies). Dashboard: https://leonelmerino.goatcounter.com
   To stop counting your own visits in a browser, open any page with #toggle-goatcounter. */
(function () {
  window.goatcounter = window.goatcounter || {};

  // The root page redirects to /en/ or /es/ and keeps the real origin of the visit here.
  try {
    var ref = sessionStorage.getItem('entry-ref');
    if (ref !== null) { window.goatcounter.referrer = ref; sessionStorage.removeItem('entry-ref'); }
  } catch (e) { /* storage disabled: nothing to restore */ }

  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://gc.zgo.at/count.js';
  s.setAttribute('data-goatcounter', 'https://leonelmerino.goatcounter.com/count');
  document.body.appendChild(s);

  // Clicks on PDFs, external links and email. Delegated: page bodies are loaded after this script.
  function onClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !window.goatcounter.count) return;
    var path;
    if (a.protocol === 'mailto:') path = 'email';
    else if (!/^https?:$/.test(a.protocol)) return;
    else if (/\.pdf$/i.test(a.pathname)) path = 'pdf: ' + (a.host === location.host ? '' : a.host) + a.pathname;
    else if (a.host !== location.host) path = 'out: ' + a.host + a.pathname + a.search;
    else return; // internal pages are counted when they load
    window.goatcounter.count({ path: path, title: a.textContent.trim().slice(0, 200), event: true });
  }
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
})();
