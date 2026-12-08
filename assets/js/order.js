/* Las Ahogadas · the order page
   first screen: live fire, and the torta's plate that leans towards the pointer and turns with the scroll;
   the turntable: one dish at a time, picked by its little plate, the arrows, the keyboard or a swipe. It moves
   on by itself (the bar under the little plate is its clock) until somebody picks a dish. */
(function () {
  'use strict';
  var w = window, d = document, LA = w.LA;
  if (!LA) return;
  var $ = LA.$, $$ = LA.$$, reduce = LA.reduce, fine = LA.fine;

  /* ---- first screen */
  var hero = $('[data-oh]');
  if (hero) {
    if (LA.hoguera) LA.hero = { fuego: LA.hoguera($('[data-hoguera]', hero), hero, 2.5) };
    var plato = $('[data-oh-plato]', hero);
    if (plato && !reduce) {
      LA.onScroll(function (y) {
        if (y > hero.offsetHeight) return;
        plato.style.setProperty('--giro', (y * .045).toFixed(2) + 'deg');
      });
      if (fine) {
        hero.addEventListener('pointermove', function (e) {
          var r = hero.getBoundingClientRect();
          plato.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
          plato.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
        }, { passive: true });
        hero.addEventListener('pointerleave', function () { plato.style.setProperty('--mx', 0); plato.style.setProperty('--my', 0); });
      }
    }
  }

  /* ---- the turntable */
  $$('[data-pk]').forEach(function (pk) {
    var tabs = $$('[data-pk-b]', pk), pans = $$('[data-pk-p]', pk), riel = $('[data-pk-riel]', pk);
    var esc = $('[data-pk-escena]', pk), nEl = $('[data-pk-n]', pk), n = tabs.length;
    if (n < 2 || pans.length !== n) return;
    var cur = 0, tSale = 0, tHover = 0, dentro = false, foco = false, visible = false;

    function marca(i) {
      tabs.forEach(function (b, j) {
        b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1;
      });
      if (nEl) nEl.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
    }
    function pon(i, dir) {
      i = (i % n + n) % n;
      if (i === cur) return;
      pk.style.setProperty('--dir', dir || (i > cur ? 1 : -1));
      var old = pans[cur], neu = pans[i];
      pans.forEach(function (p) { p.classList.remove('sale'); });
      old.classList.remove('on'); old.classList.add('sale'); old.setAttribute('inert', '');
      neu.classList.add('on'); neu.removeAttribute('inert');
      w.clearTimeout(tSale); tSale = w.setTimeout(function () { old.classList.remove('sale'); }, 720);
      cur = i; marca(i);
      if (riel.scrollWidth > riel.clientWidth + 4) {           /* on a phone the row scrolls: keep the chosen plate in sight */
        var b = tabs[i];
        riel.scrollTo({ left: b.offsetLeft - (riel.clientWidth - b.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    function manual() { pk.classList.remove('pk--auto'); }     /* somebody chose: it stops moving on by itself */
    function pausa() { pk.classList.toggle('pk--pausa', dentro || foco || !visible || d.hidden); }

    /* today's special first */
    var hoy = -1;
    tabs.forEach(function (b, j) { if (hoy < 0 && b.classList.contains('hoy')) hoy = j; });
    pans.forEach(function (p, j) { if (j) p.setAttribute('inert', ''); });
    if (hoy > 0) {
      pans[0].classList.remove('on'); pans[0].setAttribute('inert', '');
      pans[hoy].classList.add('on'); pans[hoy].removeAttribute('inert');
      cur = hoy; marca(hoy);
    }

    tabs.forEach(function (b, j) {
      b.addEventListener('click', function () { manual(); pon(j); });
      b.addEventListener('keydown', function (e) {
        var k = e.key, to = -1, dir = 0;
        if (k === 'ArrowRight' || k === 'ArrowDown') { to = cur + 1; dir = 1; }
        else if (k === 'ArrowLeft' || k === 'ArrowUp') { to = cur - 1; dir = -1; }
        else if (k === 'Home') to = 0; else if (k === 'End') to = n - 1; else return;
        e.preventDefault(); manual(); pon(to, dir); tabs[cur].focus();
      });
      if (fine) {                                              /* resting the pointer on a little plate brings it up */
        b.addEventListener('pointerenter', function () { w.clearTimeout(tHover); tHover = w.setTimeout(function () { pon(j); }, 170); });
        b.addEventListener('pointerleave', function () { w.clearTimeout(tHover); });
      }
    });
    var ant = $('[data-pk-ant]', pk), sig = $('[data-pk-sig]', pk);
    if (ant) ant.addEventListener('click', function () { manual(); pon(cur - 1, -1); });
    if (sig) sig.addEventListener('click', function () { manual(); pon(cur + 1, 1); });

    /* its own clock: when the bar under the chosen plate is full, the next one comes */
    riel.addEventListener('animationend', function (e) {
      if (e.animationName === 'pkBarra' && pk.classList.contains('pk--auto')) pon(cur + 1, 1);
    });
    pk.addEventListener('pointerenter', function () { dentro = true; pausa(); });
    pk.addEventListener('pointerleave', function () { dentro = false; pausa(); });
    pk.addEventListener('focusin', function () { foco = true; pausa(); });
    pk.addEventListener('focusout', function () { foco = false; pausa(); });
    d.addEventListener('visibilitychange', pausa);
    if ('IntersectionObserver' in w) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && !pk.classList.contains('pk--visto')) { pk.classList.add('pk--visto'); if (!reduce) pk.classList.add('pk--auto'); }
        pausa();
      }, { threshold: .35 }).observe(esc);
    } else { visible = true; pk.classList.add('pk--visto'); }
    pausa();

    /* a swipe across the plate */
    var t0 = null;
    esc.addEventListener('touchstart', function (e) { var t = e.touches[0]; t0 = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }, { passive: true });
    esc.addEventListener('touchend', function (e) {
      if (!t0) return;
      var t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y; t0 = null;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      manual(); if (dx < 0) pon(cur + 1, 1); else pon(cur - 1, -1);
    }, { passive: true });

    /* the plate leans towards the pointer */
    if (fine && !reduce) {
      esc.addEventListener('pointermove', function (e) {
        var r = esc.getBoundingClientRect();
        esc.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3));
        esc.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3));
      }, { passive: true });
      esc.addEventListener('pointerleave', function () { esc.style.setProperty('--mx', 0); esc.style.setProperty('--my', 0); });
    }
  });
})();
