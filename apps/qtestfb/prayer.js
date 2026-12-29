/* حساب مواقيت الصلاة والقبلة على الموبايل — بدون إنترنت وبدون أي خدمة خارجية.
   الطريقة الافتراضية: الهيئة المصرية العامة للمساحة (الفجر 19.5°، العشاء 17.5°). */
(function () {
  'use strict';

  var METHODS = {
    egypt:  { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5, maghribMin: 0 },
    mwl:    { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17, maghribMin: 0 },
    umm:    { name: 'أم القرى (مكة)', fajr: 18.5, isha: 90, maghribMin: 0, ishaMinutes: 90 },
    karachi:{ name: 'جامعة العلوم الإسلامية كراتشي', fajr: 18, isha: 18, maghribMin: 0 }
  };

  function dsin(d) { return Math.sin(d * Math.PI / 180); }
  function dcos(d) { return Math.cos(d * Math.PI / 180); }
  function dtan(d) { return Math.tan(d * Math.PI / 180); }
  function darcsin(x) { return Math.asin(x) * 180 / Math.PI; }
  function darccos(x) { return Math.acos(x) * 180 / Math.PI; }
  function darctan2(y, x) { return Math.atan2(y, x) * 180 / Math.PI; }
  function fixAngle(a) { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; }
  function fixHour(a) { a = a - 24 * Math.floor(a / 24); return a < 0 ? a + 24 : a; }

  // اليوم اليولياني
  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }

  function sunPosition(jd) {
    var D = jd - 2451545.0;
    var g = fixAngle(357.529 + 0.98560028 * D);
    var q = fixAngle(280.459 + 0.98564736 * D);
    var L = fixAngle(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g));
    var e = 23.439 - 0.00000036 * D;
    var RA = fixHour(darctan2(dcos(e) * dsin(L), dcos(L)) / 15);
    var decl = darcsin(dsin(e) * dsin(L));
    var eqTime = q / 15 - RA;
    return { decl: decl, eqTime: eqTime };
  }

  // زاوية الساعة لارتفاع معين
  function hourAngle(angle, lat, decl) {
    var c = (-dsin(angle) - dsin(lat) * dsin(decl)) / (dcos(lat) * dcos(decl));
    if (c > 1 || c < -1) return null; // مفيش حدوث (مناطق القطب)
    return darccos(c) / 15;
  }

  function asrAngle(lat, decl, factor) {
    return -darctan2(1, factor + dtan(Math.abs(lat - decl)));
  }

  /* يرجع {fajr, sunrise, dhuhr, asr, maghrib, isha} كساعات عشرية بالتوقيت المحلي */
  function times(opts) {
    var lat = opts.lat, lon = opts.lon, tz = opts.tz;
    var y = opts.year, mo = opts.month, d = opts.day;
    var method = METHODS[opts.method] || METHODS.egypt;
    var jd = julian(y, mo, d) - lon / (15 * 24);
    var sp = sunPosition(jd);
    var dhuhr = 12 + tz - lon / 15 - sp.eqTime;

    function t(angle) { return hourAngle(angle, lat, sp.decl); }
    var tf = t(method.fajr);       // الفجر: الشمس تحت الأفق 19.5°
    var ts = t(0.833);             // الشروق
    var ta = hourAngle(asrAngle(lat, sp.decl, 1), lat, sp.decl); // العصر (ظل مثل الشيء)
    var tm = t(0.833);             // المغرب
    var ti = method.ishaMinutes ? null : t(method.isha);

    var out = {
      fajr: tf === null ? null : fixHour(dhuhr - tf),
      sunrise: ts === null ? null : fixHour(dhuhr - ts),
      dhuhr: fixHour(dhuhr + 1 / 60),
      asr: ta === null ? null : fixHour(dhuhr + ta),
      maghrib: tm === null ? null : fixHour(dhuhr + tm + method.maghribMin / 60),
      isha: method.ishaMinutes ? null : (ti === null ? null : fixHour(dhuhr + ti)),
      method: method.name
    };
    if (method.ishaMinutes) out.isha = fixHour(out.maghrib + method.ishaMinutes / 60);
    return out;
  }

  /* القبلة: زاوية الكعبة من الشمال الحقيقي (درجات) */
  function qibla(lat, lon) {
    var kLat = 21.4225, kLon = 39.8262;
    var dLon = kLon - lon;
    var y = dsin(dLon);
    var x = dcos(lat) * dtan(kLat) - dsin(lat) * dcos(dLon);
    return fixAngle(darctan2(y, x));
  }

  window.Prayer = { times: times, qibla: qibla, METHODS: METHODS };
})();
