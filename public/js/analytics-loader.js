/* analytics-standard r2.1 § 4.1: the one analytics entry point.
 * It decides before the Umami tracker loads: with Global Privacy Control or Do Not Track,
 * nothing loads, so nothing is read or sent. A file of its own: the CSP needs no 'unsafe-inline'.
 * Config: data-website-id. The /legal opt-out (localStorage `umami.disabled`) stays with the
 * tracker, which checks it before every send. */
(function () {
    const me = document.currentScript;
    if (!me || !me.dataset.websiteId) return;

    if (navigator.globalPrivacyControl === true) return;
    if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return;

    const s = document.createElement('script');
    s.src = '/stats.js';
    s.setAttribute('data-website-id', me.dataset.websiteId);
    s.setAttribute('data-performance', 'true');
    document.head.appendChild(s);
})();
