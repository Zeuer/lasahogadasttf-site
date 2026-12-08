/* Las Ahogadas · shared behaviour (no libraries)
   helpers, header, open/closed chip, reveals, running bands, the loading screen (the logo assembles itself,
   then flies to its place), the page-change curtain, and the flames that follow the pointer. */
(function () {
  'use strict';
  var d = document, root = d.documentElement, w = window;
  var cfg = {};
  try { cfg = JSON.parse(d.getElementById('cfg').textContent); } catch (e) {}
  var T = cfg.t || {};
  var mm = w.matchMedia ? function (q) { return w.matchMedia(q).matches; } : function () { return false; };
  var reduce = mm('(prefers-reduced-motion: reduce)');
  var fine = mm('(hover: hover) and (pointer: fine)');
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var store = { get: function (k) { try { return w.sessionStorage.getItem(k); } catch (e) { return null; } },
                set: function (k, v) { try { w.sessionStorage.setItem(k, v); } catch (e) {} },
                del: function (k) { try { w.sessionStorage.removeItem(k); } catch (e) {} } };
  var E = { out: 'cubic-bezier(.22,.9,.24,1)', io: 'cubic-bezier(.76,0,.2,1)', back: 'cubic-bezier(.2,1.5,.4,1)', expo: 'cubic-bezier(.87,0,.13,1)' };

  /* one scroll loop for everything that follows the scroll */
  var tasks = [], ticking = false, lastY = w.scrollY, vel = 0, lastT = performance.now();
  function run() {
    ticking = false;
    var now = performance.now(), y = w.scrollY, dt = Math.max(1, now - lastT);
    vel = (y - lastY) / dt * 1000; lastT = now;
    for (var i = 0; i < tasks.length; i++) tasks[i](y, vel);
    lastY = y;
  }
  function req() { if (!ticking) { ticking = true; w.requestAnimationFrame(run); } }
  w.addEventListener('scroll', req, { passive: true });
  w.addEventListener('resize', req);

  var LA = w.LA = w.LA || {};
  LA.cfg = cfg; LA.reduce = reduce; LA.fine = fine; LA.$ = $; LA.$$ = $$; LA.E = E; LA.store = store;
  LA.onScroll = function (fn) { tasks.push(fn); req(); };
  LA.vel = function () { return vel; };
  LA.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  LA.lerp = function (a, b, t) { return a + (b - a) * t; };

  /* the page's entrance waits for the loading screen (or the curtain) to get out of the way */
  var entrada = { fns: [], dicho: null };
  LA.alEntrar = function (fn) { if (entrada.dicho !== null) fn(entrada.dicho); else entrada.fns.push(fn); };
  function entra(conCarga) {
    if (entrada.dicho !== null) return;
    entrada.dicho = !!conCarga; root.classList.add('lista');
    entrada.fns.forEach(function (fn) { fn(entrada.dicho); });
  }

  /* fires pause while the tab is hidden */
  var fuegos = LA.fuegos = [];
  d.addEventListener('visibilitychange', function () {
    fuegos.forEach(function (f) { if (d.hidden) { f._was = f.running; f.stop(); } else if (f._was) f.start(); });
  });

  /* ---- announcement strip */
  var avisoX = $('[data-aviso-x]');
  if (avisoX) avisoX.addEventListener('click', function () {
    root.classList.remove('con-aviso'); store.set('la-aviso', '1'); req();
  });

  /* ---- header: clear over the hero, then solid; hides on the way down */
  var cab = $('[data-cab]'), hero = $('[data-hero]'), movil = $('[data-movil]'), burger = $('[data-burger]');
  var open = false, prev = w.scrollY;
  function limite() { return hero ? hero.offsetHeight * 0.62 : 4; }
  if (cab) LA.onScroll(function (y) {
    var lim = limite();
    cab.classList.toggle('solida', y > lim || open);
    if (!open) {
      if (y > prev + 4 && y > lim + 240) cab.classList.add('oculta');
      else if (y < prev - 4 || y < lim) cab.classList.remove('oculta');
    }
    prev = y;
  });
  function setMenu(v) {
    open = v;
    movil.classList.toggle('abierto', v);
    burger.setAttribute('aria-expanded', v ? 'true' : 'false');
    burger.setAttribute('aria-label', burger.getAttribute(v ? 'data-close' : 'data-open'));
    root.classList.toggle('sin-scroll', v);
    cab.classList.remove('oculta');
    cab.classList.toggle('solida', v || w.scrollY > limite());
  }
  if (burger && movil) {
    movil.hidden = false;
    burger.addEventListener('click', function () { setMenu(!open); });
    movil.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { setMenu(false); burger.focus(); } });
  }

  /* ---- open now? (Houston time, from the hours in site.json) */
  function houston() {
    try {
      var f = new Intl.DateTimeFormat('en-US', { timeZone: cfg.tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      var o = {}; f.formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
      return { dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday), min: (parseInt(o.hour, 10) % 24) * 60 + parseInt(o.minute, 10) };
    } catch (e) { var n = new Date(); return { dow: n.getDay(), min: n.getHours() * 60 + n.getMinutes() }; }
  }
  LA.houston = houston;
  function mins(s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; }
  function clock(s) { var p = s.split(':'), h = +p[0]; return ((h + 11) % 12 + 1) + ':' + p[1] + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function hoursFor(dow) { return (cfg.hours || []).filter(function (h) { return h.days.indexOf(dow) > -1; })[0]; }
  function estado() {
    var n = houston(), h = hoursFor(n.dow), st;
    if (h && n.min >= mins(h.open) && n.min < mins(h.close)) st = { on: true, a: T['status.open'], b: (T['status.closes'] || '').replace('{t}', clock(h.close)) };
    else if (h && n.min < mins(h.open)) st = { on: false, a: T['status.closed'], b: (T['status.opens_today'] || '').replace('{t}', clock(h.open)) };
    else { var t = hoursFor((n.dow + 1) % 7); st = { on: false, a: T['status.closed'], b: t ? (T['status.opens_tomorrow'] || '').replace('{t}', clock(t.open)) : '' }; }
    $$('[data-estado]').forEach(function (el) {
      el.classList.toggle('abierto', st.on); el.classList.toggle('cerrado', !st.on);
      el.textContent = '';
      var b = d.createElement('b'); b.textContent = st.a; el.appendChild(b);
      if (st.b) { var s = d.createElement('small'); s.textContent = st.b; el.appendChild(s); }
    });
    $$('[data-dias]').forEach(function (el) {
      var is = el.getAttribute('data-dias').split(',').indexOf(String(n.dow)) > -1;
      el.classList.toggle('hoy', is);
      if (el.classList.contains('hoy__p')) el.hidden = !is;
    });
    var hoy = $('[data-hoy]'); if (hoy) hoy.classList.toggle('hay', !!$('.hoy__p:not([hidden])', hoy));
  }
  if (cfg.hours) { estado(); w.setInterval(estado, 60000); }

  /* ---- reveal on scroll. Measured in the scroll loop, not with an IntersectionObserver: a picture that starts
     fully clipped (data-rv="corte") has no visible area, so an observer would never report it. */
  var rv = $$('[data-rv]');
  if (reduce) rv.forEach(function (el) { el.classList.add('visto'); });
  else {
    LA.onScroll(function () {
      if (!rv.length) return;
      var lim = w.innerHeight * 0.9, i;
      for (i = rv.length - 1; i >= 0; i--) if (rv[i].getBoundingClientRect().top < lim) { rv[i].classList.add('visto'); rv.splice(i, 1); }
    });
    w.addEventListener('load', req);
  }

  /* ---- things that drift at their own depth while the page scrolls: data-px="0.12" */
  var px = $$('[data-px]');
  if (px.length && !reduce && 'IntersectionObserver' in w) {
    var live = [];
    var pio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { var i = live.indexOf(e.target); if (e.isIntersecting && i < 0) live.push(e.target); else if (!e.isIntersecting && i > -1) live.splice(i, 1); });
      req();
    }, { rootMargin: '20% 0px 20% 0px' });
    px.forEach(function (el) { el._py = 0; pio.observe(el); });
    LA.onScroll(function () {
      var vh = w.innerHeight;
      for (var i = 0; i < live.length; i++) {
        var el = live[i], r = el.getBoundingClientRect();
        var mid = r.top - el._py + r.height / 2 - vh / 2;
        el._py = -mid * parseFloat(el.getAttribute('data-px'));
        el.style.translate = '0 ' + el._py.toFixed(1) + 'px';
      }
    });
  }

  /* ---- running bands: they drift, and speed up with the scroll */
  var mqs = $$('[data-mq]').map(function (el, i) {
    var riel = $('.mq__riel', el), unit = riel.children[0], guard = 0;
    while (riel.scrollWidth < w.innerWidth * 2.4 && guard++ < 40) riel.appendChild(unit.cloneNode(true));
    return { el: el, riel: riel, x: 0, on: false, dir: el.classList.contains('mq--rojo') || el.hasAttribute('data-mq-inv') ? 1 : -1 };
  });
  if (mqs.length && !reduce && 'IntersectionObserver' in w) {
    var mio = new IntersectionObserver(function (es) { es.forEach(function (e) { mqs.forEach(function (m) { if (m.el === e.target) m.on = e.isIntersecting; }); }); });
    mqs.forEach(function (m) { mio.observe(m.el); });
    var mt = performance.now(), sm = 0;
    (function loop(now) {
      var dt = Math.min(0.05, (now - mt) / 1000); mt = now;
      sm += (vel - sm) * 0.08; vel *= 0.94;
      for (var i = 0; i < mqs.length; i++) {
        var m = mqs[i]; if (!m.on) continue;
        var u = m.riel.children[0].offsetWidth || 1;
        m.x += m.dir * (46 + Math.min(900, Math.abs(sm)) * 0.9) * (sm < -40 ? -1 : 1) * dt;
        m.x = ((m.x % u) - u) % u;
        m.riel.style.transform = 'translate3d(' + m.x.toFixed(1) + 'px,0,0)';
      }
      w.requestAnimationFrame(loop);
    })(mt);
  }

  /* ---- buttons that lean toward the pointer, pictures that tilt with it (mouse only) */
  if (fine && !reduce) {
    $$('[data-iman]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.2).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
    $$('[data-tilt]').forEach(function (b) {
      var k = parseFloat(b.getAttribute('data-tilt')) || 7;
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        b.style.setProperty('--rx', (-y * k).toFixed(2) + 'deg'); b.style.setProperty('--ry', (x * k).toFixed(2) + 'deg');
        b.style.setProperty('--mx', (x * 100 + 50).toFixed(1) + '%'); b.style.setProperty('--my', (y * 100 + 50).toFixed(1) + '%');
      });
      b.addEventListener('pointerleave', function () { b.style.setProperty('--rx', '0deg'); b.style.setProperty('--ry', '0deg'); });
    });
  }

  /* ---- WhatsApp: opens a chat with a greeting; the bubble says hello once per visit */
  var wa = $('[data-wa]');
  if (wa) {
    if (cfg.wa) wa.href = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(T['wa.text'] || '');
    if (!store.get('la-wa')) w.setTimeout(function () {
      wa.classList.add('habla'); store.set('la-wa', '1');
      w.setTimeout(function () { wa.classList.remove('habla'); }, 7000);
    }, 6500);
  }

  /* ---- the map gets ready ahead of time: it loads when the page is idle, not when it is asked for */
  $$('[data-mapa]').forEach(function (m) {
    function pon() {
      if (m._ok) return; m._ok = true;
      var f = d.createElement('iframe');
      f.src = m.getAttribute('data-src'); f.title = m.getAttribute('data-title') || 'Map';
      f.referrerPolicy = 'no-referrer-when-downgrade'; f.setAttribute('allowfullscreen', '');
      f.addEventListener('load', function () { m.classList.add('cargado'); });
      m.appendChild(f);
    }
    var b = $('[data-mapa-btn]', m);
    if (b) b.addEventListener('click', pon);
    var conn = navigator.connection;
    if (conn && conn.saveData) return;                    /* a visitor who saves data gets it on request */
    ['https://www.google.com', 'https://maps.gstatic.com', 'https://maps.googleapis.com'].forEach(function (h) {
      var l = d.createElement('link'); l.rel = 'preconnect'; l.href = h; d.head.appendChild(l);
    });
    function idle() { (w.requestIdleCallback || function (f) { w.setTimeout(f, 1500); })(pon, { timeout: 4000 }); }
    if (d.readyState === 'complete') idle(); else w.addEventListener('load', idle);
  });

  /* ---- video plays only while it is on screen; click or Enter pauses it */
  $$('[data-video]').forEach(function (v) {
    if (reduce) { v.controls = true; v.preload = 'metadata'; return; }
    var user = false;
    v.tabIndex = 0;
    function toggle() { user = true; if (v.paused) v.play().catch(function () {}); else v.pause(); }
    v.addEventListener('click', toggle);
    v.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting && !user) v.play().catch(function () {});
        else if (!e.isIntersecting) { v.pause(); user = false; }
      });
    }, { threshold: 0.35 }).observe(v);
  });

  /* ---- the trailita drives in (when its section shows up, or with the page), parks, and drives off with the scroll */
  $$('[data-trailita-fig]').forEach(function (fig) {
    var im = $('.trailita__cuerpo>img', fig);
    /* the two wheels are pictures of their own: they stay hidden until the body they belong to has loaded */
    if (im && !im.complete) { fig.classList.add('espera'); im.addEventListener('load', function () { fig.classList.remove('espera'); }); }
    /* waiting off screen to the left, its pictures are too far away for lazy loading to fetch them: they are fetched when the section comes near */
    function trae() { $$('img', fig).forEach(function (i) { if (i.getAttribute('loading') === 'lazy') i.loading = 'eager'; }); }
    if (reduce || !('IntersectionObserver' in w)) { fig.classList.add('llego'); return; }
    var state = 0, t0 = 0, alAbrir = fig.hasAttribute('data-al-entrar');     /* on the first screen it leaves with the first scroll */
    function gira() {
      var t = (performance.now() - t0) / 1900;
      if (t >= 1) { fig.style.setProperty('--giro', 0); return; }
      fig.style.setProperty('--giro', (Math.pow(1 - t, 3) * -1500).toFixed(1));
      w.requestAnimationFrame(gira);
    }
    function llega() {
      if (state) return; state = 1; trae();
      var ya = false;
      function va() {
        if (ya) return; ya = true; t0 = performance.now();
        fig.classList.add('llega'); gira();
        w.setTimeout(function () { state = 2; fig.classList.add('llego'); fig.classList.remove('llega'); req(); }, 1960);
      }
      /* it drives in once its picture is ready to paint (a jump straight to this section can get here before the
         picture has loaded), or after 2.5 s at the latest */
      if (im && im.decode) { im.decode().then(va, va); w.setTimeout(va, 2500); } else va();
    }
    if (alAbrir) LA.alEntrar(function () { w.setTimeout(llega, 420); });
    else {
      new IntersectionObserver(function (es, o) { es.forEach(function (e) { if (e.isIntersecting) { trae(); o.disconnect(); } }); }, { rootMargin: '1400px 0px' }).observe(fig);
      new IntersectionObserver(function (es, o) { es.forEach(function (e) { if (e.isIntersecting) { llega(); o.disconnect(); } }); }, { threshold: .3 }).observe(fig);
    }
    LA.onScroll(function () {
      if (state !== 2) return;
      var r = fig.getBoundingClientRect(), vh = w.innerHeight;
      var p = alAbrir ? LA.clamp(w.scrollY / (vh * .6), 0, 1) : LA.clamp((vh * .42 - (r.top + r.height * .5)) / (vh * .55), 0, 1), e = p * p;
      fig.style.setProperty('--sale', e.toFixed(4)); fig.style.setProperty('--giro', (e * 1500).toFixed(1));
    });
  });

  /* ---- the loading screen: the logo builds itself piece by piece, and once the page has loaded it flies to
     its place on the page while the black fades. Once per visit; skipped with reduced motion. */
  function carga(done) {
    var el = $('[data-carga]');
    if (!el || !root.classList.contains('con-carga') || !el.animate) { root.classList.remove('con-carga'); return false; }
    var logo = $('[data-carga-logo]', el), barra = $('.carga__barra', el), bar = $('i', barra), P = {}, names = [];
    $$('img', logo).forEach(function (im) {
      var n = im.getAttribute('data-p'), b = im.getAttribute('data-b').split(',').map(Number);
      P[n] = { el: im, b: b }; names.push(n);
      im.style.transformOrigin = ((b[0] + b[2]) * 50).toFixed(1) + '% ' + ((b[1] + b[3]) * 50).toFixed(1) + '%';
    });
    if (P.lema) P.lema.el.style.transformOrigin = '50% 46%';     /* the motto turns along the disc */
    root.classList.add('sin-scroll');
    var loaded = d.readyState === 'complete', gone = false, anims = [], LARGO = 2520;
    w.addEventListener('load', function () { loaded = true; });
    w.setTimeout(function () { loaded = true; }, 9000);          /* never keep the visitor waiting on one slow file */
    function abre(n) {                                           /* a clip that opens from the left of the piece */
      var b = P[n].b, t = (b[1] * 100 - 4).toFixed(1), bo = (96 - b[3] * 100).toFixed(1), l = (b[0] * 100 - 3).toFixed(1);
      return ['inset(' + t + '% ' + (100 - b[0] * 100 + 3).toFixed(1) + '% ' + bo + '% ' + l + '%)', 'inset(' + t + '% ' + (96 - b[2] * 100).toFixed(1) + '% ' + bo + '% ' + l + '%)'];
    }
    function K(n) {
      var c;
      switch (n) {
        case 'base': return [[{ opacity: 0, transform: 'scale(.2) rotate(-28deg)' }, { opacity: 1, transform: 'none' }], 0, 660, E.back];
        case 'aro': return [[{ opacity: 0, transform: 'rotate(-160deg) scale(.8)' }, { opacity: 1, transform: 'none' }], 260, 680, E.out];
        case 'torta': return [[{ opacity: 0, transform: 'translateY(-46%) rotate(-10deg) scale(.9)' }, { opacity: 1, offset: .62, transform: 'translateY(2.5%) rotate(1deg) scale(1.05,.93)' }, { opacity: 1, transform: 'none' }], 520, 560, E.out];
        case 'salsa': return [[{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, offset: .7, transform: 'scale(1.09)' }, { opacity: 1, transform: 'none' }], 880, 480, E.out];
        case 'las': c = abre(n); return [[{ opacity: 1, clipPath: c[0], transform: 'translateX(-4%)' }, { opacity: 1, clipPath: c[1], transform: 'none' }], 1080, 420, E.io];
        case 'ahogadas': c = abre(n); return [[{ opacity: 1, clipPath: c[0], transform: 'translateX(-3%)' }, { opacity: 1, clipPath: c[1], transform: 'none' }], 1260, 640, E.io];
        case 'factory': c = abre(n); return [[{ opacity: 1, clipPath: c[0] }, { opacity: 1, clipPath: c[1] }], 1740, 440, E.io];
        case 'chile': return [[{ opacity: 0, transform: 'rotate(-230deg) scale(0)' }, { opacity: 1, transform: 'none' }], 1980, 400, E.back];
        default: return [[{ opacity: 0, transform: 'rotate(16deg)' }, { opacity: 1, transform: 'none' }], 2080, 440, E.out];
      }
    }
    function arma() {
      anims = names.map(function (n) { var k = K(n); return P[n].el.animate(k[0], { delay: k[1], duration: k[2], easing: k[3], fill: 'both' }); });
    }
    function ciclo() {                                           /* after a build: leave, or take it apart and build again */
      w.setTimeout(function () {
        if (loaded) return sale();
        w.setTimeout(function () {
          if (loaded) return sale();
          anims.forEach(function (a) { a.playbackRate = -3.4; a.play(); });
          w.setTimeout(function () { anims.forEach(function (a) { a.playbackRate = 1; a.play(); }); ciclo(); }, LARGO / 3.4 + 160);
        }, 600);
      }, LARGO + 360);
    }
    function fin() {
      if (gone) return; gone = true;
      el.style.display = 'none'; root.classList.remove('con-carga', 'sin-scroll'); store.set('la-carga', '1');
    }
    function sale() {
      var dest = $('[data-logo-destino]') || $('[data-logo-cab]');
      var a = logo.getBoundingClientRect(), b = dest ? dest.getBoundingClientRect() : null;
      bar.animate([{ transform: 'scaleX(' + (bar._x || .85) + ')' }, { transform: 'scaleX(1)' }], { duration: 220, fill: 'forwards' });
      barra.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 180, duration: 260, fill: 'forwards' });
      var vuela = b && b.width > 8 && b.bottom > 0 && b.top < w.innerHeight;
      if (vuela) {
        var s = b.width / a.width, dx = (b.left + b.width / 2) - (a.left + a.width / 2), dy = (b.top + b.height / 2) - (a.top + a.height / 2);
        logo.animate([{ transform: 'none' }, { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')' }], { duration: 900, easing: E.expo, fill: 'forwards' });
      } else logo.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.12)' }], { duration: 500, easing: E.out, fill: 'forwards' });
      el.animate([{ backgroundColor: 'rgba(12,6,5,1)' }, { backgroundColor: 'rgba(12,6,5,0)' }], { delay: 420, duration: 620, easing: 'ease-out', fill: 'forwards' });
      w.setTimeout(function () { done(true); }, 480);
      w.setTimeout(function () { if (dest) dest.classList.add('puesto'); root.classList.add('logo-puesto'); fin(); }, 1050);
    }
    /* start once the nine pieces are in (or give up after a moment and just open the page) */
    var left = names.length, started = false;
    function go() {
      if (started) return; started = true;
      var bx = bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(.85)' }], { duration: 3000, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
      bar._x = .85; void bx;
      arma(); ciclo();
    }
    names.forEach(function (n) {
      var im = P[n].el;
      function ok() { if (--left <= 0) go(); }
      if (im.complete && im.naturalWidth) ok(); else { im.addEventListener('load', ok); im.addEventListener('error', function () { im.style.display = 'none'; ok(); }); }
    });
    w.setTimeout(function () { if (!started) { fin(); done(false); } }, 3500);
    return true;
  }

  /* ---- page change: three leaning panels sweep across */
  function telon() {
    if (root.classList.contains('entra')) {
      store.del('la-telon');
      w.requestAnimationFrame(function () { w.requestAnimationFrame(function () {
        root.classList.add('fin'); entra(false);
        w.setTimeout(function () { root.classList.remove('entra', 'fin'); }, 900);
      }); });
      return true;
    }
    return false;
  }
  d.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var href = a.getAttribute('href');
    if (a.target === '_blank' || a.hasAttribute('download') || /^(#|tel:|mailto:|sms:|https?:|\/\/)/i.test(href)) return;
    var url; try { url = new URL(a.href, w.location.href); } catch (err) { return; }
    if (url.pathname === w.location.pathname && url.search === w.location.search) return; /* same page: let it scroll */
    if (reduce) return;
    e.preventDefault();
    store.set('la-telon', '1');
    root.classList.add('sale');
    w.setTimeout(function () { w.location.href = a.href; }, 560);
  });
  w.addEventListener('pageshow', function (e) { if (e.persisted) root.classList.remove('sale', 'entra', 'fin'); });

  /* ---- flames around the pointer: a small window of fire that travels with the mouse (mouse only) */
  function llama() {
    if (!fine || reduce || !LA.Fuego) return;
    var cv = d.createElement('canvas'); cv.className = 'llama'; cv.setAttribute('aria-hidden', 'true');
    d.body.appendChild(cv);
    var g = null;
    try { g = new LA.Fuego(cv, { cells: 72, iter: 10, burn: 0, maxPx: 450, edge: .2, cool: 3.1, keepH: .935, keepV: .968, buoy: 320, curl: 30, grain: 5.2, white: 1.15, gain: 1.14, flow: 1.9 }); } catch (e) { g = null; }
    if (!g || !g.ok) { if (cv.parentNode) cv.parentNode.removeChild(cv); return; }
    fuegos.push(g); LA.llama = g;
    var S = 300, AX = .5, AY = .4;                  /* the pointer sits at 50% across, 40% up the window */
    var mx = -1, my = -1, wx = 0, wy = 0, on = false, dentro = false, quiet = 0, k = 1, slow = 0, n = 0;
    function pos() { cv.style.transform = 'translate3d(' + (wx - S * AX).toFixed(1) + 'px,' + (wy - S * (1 - AY)).toFixed(1) + 'px,0)'; }
    d.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      mx = e.clientX; my = e.clientY; dentro = true;
      var t = e.target;
      k = t && t.closest && t.closest('input,textarea,select,[data-sin-llama]') ? .35 : 1;      /* gentler over form fields */
      if (!on) { on = true; wx = mx; wy = my; pos(); cv.classList.add('viva'); g.start(); }
    }, { passive: true });
    d.addEventListener('pointerleave', function () { dentro = false; });
    root.addEventListener('mouseleave', function () { dentro = false; });
    d.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'touch' && on) g.splat(AX + .02, AY - .02, 0, 300, 3.2, .003); }, { passive: true });
    g.onframe = function (dt) {
      var dx = mx - wx, dy = my - wy;
      wx = mx; wy = my; pos();
      g.shift = [dx / S, -dy / S];                    /* the fire stays where it was on the page; the window moves */
      var sp = Math.sqrt(dx * dx + dy * dy) / dt, heat = dentro ? (31 + Math.min(sp, 1800) * .058) * k : 0;
      if (heat) {                                   /* the fuel sits under the chile's body, so the flames rise around it */
        g.splat(AX + .03, AY - .075, dx / dt * .16, -dy / dt * .16 + 120, heat * .8 * dt, .0016);
        g.splat(AX - .012, AY - .05, 0, 90, heat * .55 * dt, .0008);
        g.splat(AX + .075, AY - .05, 0, 90, heat * .55 * dt, .0008);
      }
      quiet = dentro ? 0 : quiet + dt;
      if (quiet > 1.6) { cv.classList.remove('viva'); g.stop(); on = false; }
      /* a slow machine gives the fire up: the page matters more */
      if (n < 240) { n++; if (dt > .03) slow++; if (n === 240 && slow > 150) { g.stop(); cv.parentNode.removeChild(cv); LA.llama = null; } }
    };
  }

  /* ---- a fire along the bottom of a page's first screen (menu cover, order page). It answers the pointer,
     surges once when the page comes in, and only burns while it is on screen. */
  LA.hoguera = function (cv, caja, fuerza) {
    if (!cv || !caja || reduce || !LA.Fuego) return null;
    var chico = w.innerWidth < 760 || !fine, g = null;
    try { g = new LA.Fuego(cv, { cells: chico ? 80 : 104, iter: chico ? 8 : 10, burn: 0, burnHigh: .06, burnLift: 215, cool: .36, grain: 5.6, white: .9, flow: 1.25, embers: chico ? 40 : 90, maxPx: chico ? 700 : 1100 }); } catch (e) { g = null; }
    if (!g || !g.ok) return null;
    fuegos.push(g);
    var o = g.o, B = fuerza || 1.7, T0 = -1, visible = true, entro = false, px = 0, py = 0, lx = -1, ly = -1, dentro = false, n = 0, slow = 0;
    caja.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect(); px = (e.clientX - r.left) / r.width; py = 1 - (e.clientY - r.top) / r.height; dentro = true;
    }, { passive: true });
    caja.addEventListener('pointerleave', function () { dentro = false; lx = -1; });
    g.onframe = function (dt, t) {
      var e = T0 < 0 ? 99 : t - T0, env = e < 2.4 ? 1 - e / 2.4 : 0;
      o.burn = B * (1 + .12 * Math.sin(t * .9) + .06 * Math.sin(t * 2.3 + 1)) + 1.5 * env * env;
      if (dentro && lx > -1) {
        var dx = px - lx, dy = py - ly, vx = dx / dt * g.sw * 1.3, vy = dy / dt * g.sh * 1.3, m = Math.sqrt(vx * vx + vy * vy);
        if (m > 900) { vx *= 900 / m; vy *= 900 / m; m = 900; }
        if (m > 6) g.splat(px, py, vx, vy, Math.min(m, 620) * .008 * dt, .0022);
        if (g.em) { g.em.px = px; g.em.py = py; g.em.pvx = LA.clamp(dx / dt, -3, 3); g.em.pvy = LA.clamp(dy / dt, -3, 3); }
      } else if (g.em) g.em.px = -9;
      lx = dentro ? px : -1; ly = py;
      if (n < 200) { n++; if (dt > .03) slow++; if (n === 200 && slow > 130) { o.iter = 6; o.embers = 0; } }   /* an old machine gets a lighter fire */
    };
    LA.alEntrar(function () { entro = true; cv.classList.add('viva'); g.resize(); T0 = g.time; if (visible) g.start(); });
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (!entro) return;
      if (visible && !d.hidden) g.start(); else g.stop();
    }).observe(caja);
    var rt = 0;
    w.addEventListener('resize', function () { w.clearTimeout(rt); rt = w.setTimeout(function () { g.resize(); }, 160); });
    return g;
  };

  /* ---- start */
  var conCarga = carga(entra);
  var conTelon = !conCarga && telon();
  d.addEventListener('DOMContentLoaded', function () { if (!conCarga && !conTelon) entra(false); llama(); });
})();
