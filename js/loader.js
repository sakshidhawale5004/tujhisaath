/* =========================================================
   Tuzhi Saath — "A Divine Union" Preloader
   Straight full-bleed Parvati & Shiv hands reaching across
   from left & right edges, with marigold garlands, temple bell & petals.
   ========================================================= */
(function () {
  var params = new URLSearchParams(window.location.search);
  var forceReplay = params.get('intro') === '1';
  var seen = false;
  try {
    seen = !forceReplay && sessionStorage.getItem('ts_loader_seen') === '1';
  } catch (e) {}

  var base = 'assets/images/';
  ['preloader-parvati-hand-straight.png', 'preloader-shiv-hand-straight.png', 'preloader-garland.png', 'preloader-bell.png'].forEach(function (src) {
    var im = new Image();
    im.src = base + src;
  });

  var el = document.createElement('div');
  el.id = 'ts-loader';
  if (seen) el.className = 'quick';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Loading Tuzhi Saath — A Divine Union');

  el.innerHTML =
    '<div class="ts-loader-bg"></div>' +
    '<div class="ts-deco-wrap" aria-hidden="true">' +
      '<img src="' + base + 'preloader-garland.png" class="ts-garland-img" alt="">' +
      '<img src="' + base + 'preloader-bell.png" class="ts-bell-img" alt="">' +
    '</div>' +
    '<div class="ts-petals" aria-hidden="true"></div>' +
    '<div class="ts-union-full" aria-hidden="true">' +
      '<div class="ts-spark-halo"></div>' +
      '<div class="ts-hand ts-hand-parvati"><img src="' + base + 'preloader-parvati-hand-straight.png" alt=""></div>' +
      '<div class="ts-hand ts-hand-shiv"><img src="' + base + 'preloader-shiv-hand-straight.png" alt=""></div>' +
      '<div class="ts-union-caption">' +
        '<span class="ts-union-title">A Divine Union</span>' +
        '<span class="ts-union-line"></span>' +
      '</div>' +
    '</div>' +
    '<div class="ts-loader-brand">' +
      '<img src="assets/logo.png" alt="Tuzhi Saath">' +
      '<small>Where Two Souls Find Their Saath</small>' +
    '</div>' +
    '<button type="button" class="ts-skip" aria-label="Skip intro">Skip Intro <i class="bi bi-arrow-right-short"></i></button>';

  document.body.prepend(el);
  document.documentElement.classList.add('ts-loading');

  var pc = el.querySelector('.ts-petals');
  var count = seen ? 0 : 28;
  for (var p = 0; p < count; p++) {
    var d = document.createElement('i');
    if (p % 5 === 0) d.className = 'mote';
    d.style.left = (Math.random() * 100).toFixed(2) + '%';
    d.style.animationDelay = (Math.random() * 2.8).toFixed(2) + 's';
    d.style.animationDuration = (3.8 + Math.random() * 3.4).toFixed(2) + 's';
    d.style.setProperty('--s', (0.55 + Math.random() * 0.85).toFixed(2));
    d.style.setProperty('--drift', ((Math.random() - 0.5) * 90).toFixed(0) + 'px');
    pc.appendChild(d);
  }

  var done = false;
  function hide() {
    if (done) return;
    done = true;
    el.classList.add('out');
    document.documentElement.classList.remove('ts-loading');
    try { sessionStorage.setItem('ts_loader_seen', '1'); } catch (e) {}
    setTimeout(function () {
      el.remove();
      document.dispatchEvent(new Event('ts:loaded'));
    }, 850);
  }

  el.querySelector('.ts-skip').addEventListener('click', hide);

  var minTime = seen ? 480 : 4000;
  var start = Date.now();
  function scheduleHide() {
    setTimeout(hide, Math.max(0, minTime - (Date.now() - start)));
  }

  if (document.readyState === 'complete') {
    scheduleHide();
  } else {
    window.addEventListener('load', scheduleHide);
  }
  setTimeout(hide, seen ? 1500 : 6500);

  window.tsReplayIntro = function () {
    try { sessionStorage.removeItem('ts_loader_seen'); } catch (e) {}
    var u = new URL(window.location.href);
    u.searchParams.set('intro', '1');
    window.location.href = u.toString();
  };
})();
