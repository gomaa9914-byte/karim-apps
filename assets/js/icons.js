/* أيقونات SVG مرسومة جوه الكود. مفيش إيموجي ولا خط أيقونات ولا صور خارجية. */
(function () {
  var P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.8V20.5h13V9.8"/>',
    book: '<path d="M12 6.5C10 4.8 7 4.5 4 5.2v13c3-.7 6-.4 8 1.3 2-1.7 5-2 8-1.3v-13c-3-.7-6-.4-8 1.3z"/><path d="M12 6.5v13"/>',
    cap: '<path d="M2.5 8.5 12 4l9.5 4.5L12 13z"/><path d="M6 10.4V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.6"/>',
    store: '<path d="M4 9.5V20h16V9.5"/><path d="M3 9.5 5 4h14l2 5.5z"/><path d="M9.5 20v-5h5v5"/>',
    sparkles: '<path d="M12 3.5 13.6 8l4.4 1.6L13.6 11 12 15.5 10.4 11 6 9.6 10.4 8z"/><path d="M18.6 15.4l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    star: '<path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 17l-5.3 2.8 1.1-5.9L3.5 9.8l5.9-.8z" fill="currentColor" stroke="none"/>',
    flame: '<path d="M12 21c3.3 0 6-2.4 6-5.5 0-3.9-4.2-6.6-4.2-11.5-2.6 1.6-4.3 4-4.3 6.3 0 1 .2 1.8.6 2.5-.9-.3-1.6-.9-2-1.7-.7 1.2-1.1 2.6-1.1 4.1C7 18.6 8.7 21 12 21z" fill="currentColor" stroke="none"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><path d="M16 5.6a3 3 0 0 1 0 5.4"/><path d="M17.6 20c0-2-.6-3.6-1.7-4.7 2.6.2 4.6 2.1 4.6 4.7"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    check: '<path d="M4.5 12.5l5 5 10-11" stroke-width="2.4"/>',
    circle: '<circle cx="12" cy="12" r="8.5"/>',
    gift: '<rect x="3.5" y="8.5" width="17" height="11.5" rx="2"/><path d="M3.5 12.5h17M12 8.5V20"/><path d="M12 8.5C12 5.5 10.5 4 8.5 4S6 6 8.5 8.5"/><path d="M12 8.5C12 5.5 13.5 4 15.5 4S18 6 15.5 8.5"/>',
    candy: '<circle cx="12" cy="12" r="3.2"/><path d="M8.8 12 4.5 9.2v5.6z"/><path d="M15.2 12 19.5 9.2v5.6z"/>',
    film: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M8 5v14M16 5v14"/><path d="M3.5 9.5H8M16 9.5h4.5M3.5 14.5H8M16 14.5h4.5"/>',
    gamepad: '<path d="M7.6 8.5h8.8a4 4 0 0 1 4 4.2l-.3 3a2.5 2.5 0 0 1-4.3 1.6L14.5 16H9.5l-1.3 1.3a2.5 2.5 0 0 1-4.3-1.6l-.3-3a4 4 0 0 1 4-4.2z"/><path d="M7.4 12h2.2M8.5 10.9v2.2"/><circle cx="15.4" cy="11.7" r=".9" fill="currentColor" stroke="none"/><circle cx="17.2" cy="13.5" r=".9" fill="currentColor" stroke="none"/>',
    ticket: '<path d="M3.5 9.6V7a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v2.6a2.4 2.4 0 0 0 0 4.8V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-2.6a2.4 2.4 0 0 0 0-4.8z"/><path d="M14 5v14" stroke-dasharray="2 2.6"/>',
    bell: '<path d="M6.6 17.5h10.8l-1.2-2.2V11a4.2 4.2 0 0 0-8.4 0v4.3z"/><path d="M10 20.2a2.2 2.2 0 0 0 4 0"/>',
    warning: '<path d="M12 4.4 21 19.6H3z"/><path d="M12 10v4"/><circle cx="12" cy="16.8" r=".9" fill="currentColor" stroke="none"/>',
    scan: '<path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M20 8.5V6a2 2 0 0 0-2-2h-2.5M4 15.5V18a2 2 0 0 0 2 2h2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5"/><path d="M3.5 12h17"/>',
    camera: '<path d="M4 8.5h3L8.5 6.5h7L17 8.5h3a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5z"/><circle cx="12" cy="14" r="3.2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M19.3 14.9a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 1 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5v.2a1.9 1.9 0 1 1-3.8 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a1.9 1.9 0 1 1 0-3.8h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a1.9 1.9 0 1 1 3.8 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1h.2a1.9 1.9 0 1 1 0 3.8h-.2a1.6 1.6 0 0 0-1.5 1z"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8.6 5.5v13M15.4 5.5v13" stroke-width="2.6"/>',
    next: '<path d="M6 5.5v13l8-6.5z" fill="currentColor" stroke="none"/><path d="M17 5.5v13" stroke-width="2.2"/>',
    prev: '<path d="M18 5.5v13l-8-6.5z" fill="currentColor" stroke="none"/><path d="M7 5.5v13" stroke-width="2.2"/>',
    download: '<path d="M12 4v10.5"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M15.8 15.8 20.5 20.5"/>',
    pen: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M14.5 6.5 17.5 9.5"/>',
    letters: '<path d="M3.5 17.5v-8c0-1.6 1.1-2.6 2.6-2.6s2.6 1 2.6 2.6v8"/><path d="M3.5 13.2h5.2"/><path d="M13 7.2h3.2a2.6 2.6 0 0 1 0 5.2H13zM13 12.4h3.6a2.6 2.6 0 0 1 0 5.1H13z"/>',
    calc: '<rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M8.5 7.6h7"/><circle cx="9" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r=".9" fill="currentColor" stroke="none"/><circle cx="9" cy="16.2" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="16.2" r=".9" fill="currentColor" stroke="none"/><circle cx="15" cy="16.2" r=".9" fill="currentColor" stroke="none"/>',
    flask: '<path d="M9 3.5h6"/><path d="M10 3.5v6L5.6 18a2 2 0 0 0 1.8 3h9.2a2 2 0 0 0 1.8-3L14 9.5v-6"/><path d="M7.6 14h8.8"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9z" fill="currentColor" stroke="none"/>',
    money: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.6 9.6h4.2a1.7 1.7 0 0 1 0 3.4H10a1.7 1.7 0 0 0 0 3.4h4.4"/>',
    box: '<path d="M12 3 20.5 7v10L12 21 3.5 17V7z"/><path d="M3.5 7 12 11l8.5-4M12 11v10"/>',
    cart: '<circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/><path d="M3 4h2l2.6 11h11L21 7H6.2"/>',
    stethoscope: '<path d="M6 4v5a4 4 0 0 0 8 0V4"/><path d="M10 13.2v2.8a4 4 0 0 0 8 0v-1.4"/><circle cx="18" cy="12" r="2"/>',
    pill: '<rect x="4.2" y="9.2" width="15.6" height="5.6" rx="2.8" transform="rotate(-45 12 12)"/><path d="M9.6 9.6l4.8 4.8"/>',
    factory: '<path d="M3.5 20V10l5 3.2V10l5 3.2V6.5h7V20z"/><path d="M16.8 10.6h1.6"/>',
    scales: '<path d="M12 4.5v15.5M6.5 20h11"/><path d="M3.8 8.2h16.4"/><path d="M7.2 8.2 4.2 14.4h6z"/><path d="M16.8 8.2l-3 6.2h6z"/>',
    apple: '<path d="M12 8.4c2.2-2.4 6.4-1.6 6.4 3.4 0 4.2-3 8.2-4.8 8.2-.9 0-1.5-.5-2.4-.5s-1.5.5-2.4.5c-1.8 0-4.8-4-4.8-8.2 0-5 4.2-5.8 6.4-3.4z"/><path d="M12 8.4c0-2 .8-3.4 2.6-4.4"/>',
    laptop: '<rect x="4" y="5.5" width="16" height="10" rx="1.8"/><path d="M2.5 19.2h19"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>',
    phone: '<path d="M6.6 3.5h2.8l1.5 3.9-2 1.4a11.2 11.2 0 0 0 6.3 6.3l1.4-2 3.9 1.5v2.8a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>',
    youtube: '<rect x="2.5" y="6" width="19" height="12" rx="3.5"/><path d="M10.6 9.7v4.6l4-2.3z" fill="currentColor" stroke="none"/>',
    mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4.2 7.2 7.8 5.8 7.8-5.8"/>',
    dot: '<circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/>'
  };
  window.I = function (name, extra) {
    var d = P[name] || P.dot;
    return '<svg class="ico' + (extra ? ' ' + extra : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + d + '</svg>';
  };
  window.ICON_KEYS = Object.keys(P);
})();
