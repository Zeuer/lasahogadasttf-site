/* Las Ahogadas · the magazine menu
   cover (live fire, a masthead and a picture that drift apart with the scroll), the category bar (marks the
   spread being read, fills like a reading bar, steps aside for the header), search, print. */
(function () {
  'use strict';
  var w = window, d = document, root = d.documentElement, LA = w.LA;
  if (!LA) return;
  var $ = LA.$, $$ = LA.$$, reduce = LA.reduce;

  /* ---- cover */
  var portada = $('[data-portada]');
  if (portada) {
    if (LA.hoguera) LA.hero = { fuego: LA.hoguera($('[data-hoguera]', portada), portada, 2.2) };
    var foto = $('.portada__foto', portada), letras = $('.portada__letras', portada);
    if (!reduce && foto && letras) LA.onScroll(function (y) {
      if (y > portada.offsetHeight) return;
      foto.style.translate = '0 ' + (y * .09).toFixed(1) + 'px';
      letras.style.translate = '0 ' + (y * -.05).toFixed(1) + 'px';
    });
  }

  /* ---- category bar */
  var rev = $('[data-menu]'), barra = $('[data-chips]'), riel = $('[data-chips-riel]'), cab = $('[data-cab]');
  var cats = $$('[data-cat]'), chips = $$('[data-chip]'), actual = '';
  if (barra) root.style.scrollPaddingTop = (barra.offsetHeight + 4) + 'px';
  function marca(id) {
    if (id === actual) return; actual = id;
    chips.forEach(function (c) {
      var is = c.getAttribute('data-chip') === id;
      c.classList.toggle('on', is);
      if (is) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
      if (is && riel) riel.scrollTo({ left: c.offsetLeft - riel.clientWidth / 2 + c.offsetWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
    });
  }
  if (rev && barra) LA.onScroll(function () {
    root.classList.toggle('cab-vis', !!cab && !cab.classList.contains('oculta'));
    var lim = barra.getBoundingClientRect().bottom + w.innerHeight * .3, id = '', i, r;
    for (i = 0; i < cats.length; i++) { if (cats[i].hidden) continue; r = cats[i].getBoundingClientRect(); if (r.top < lim) id = cats[i].id; }
    marca(id);
    r = rev.getBoundingClientRect();
    barra.style.setProperty('--av', LA.clamp(-r.top / Math.max(1, r.height - w.innerHeight), 0, 1).toFixed(4));
  });

  /* ---- search: every word must be in the dish or in the name of its category */
  var input = $('[data-busca]'), none = $('[data-none]');
  var norm = function (s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  function alInicio() {                        /* the list shrinks while you type: bring its start back under the bar */
    if (!rev) return;
    var y = Math.max(0, Math.round(rev.getBoundingClientRect().top + w.pageYOffset));
    if (Math.abs(w.pageYOffset - y) < 3) return;
    var was = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto'; w.scrollTo(0, y); root.style.scrollBehavior = was;
  }
  if (input && rev) {
    var rows = $$('.it[data-q]', rev).map(function (el) { return { el: el, q: norm(el.getAttribute('data-q')), cat: el.closest('[data-cat]') }; });
    var names = {}; cats.forEach(function (c) { names[c.id] = norm($('.pliego__t', c).textContent + ' ' + c.id); });
    var raf = 0;
    var filtra = function () {
      var words = norm(input.value).split(/\s+/).filter(Boolean), shown = {}, any = false;
      rows.forEach(function (r) {
        var hay = r.q + ' ' + names[r.cat.id], ok = words.every(function (x) { return hay.indexOf(x) > -1; });
        r.el.hidden = !ok; if (ok) shown[r.cat.id] = true;
      });
      cats.forEach(function (c) { c.hidden = !shown[c.id]; any = any || !!shown[c.id]; });
      $$('.grupo', rev).forEach(function (g) { g.hidden = !$('.it:not([hidden])', g); });
      $$('.its[data-rv]', rev).forEach(function (u) { u.classList.add('visto'); });
      chips.forEach(function (c) { c.hidden = !shown[c.getAttribute('data-chip')]; });
      rev.classList.toggle('filtra', !!words.length);
      if (none) none.hidden = any;
      if (barra) barra.classList.toggle('buscando', !!words.length || d.activeElement === input);
      if (words.length) { w.cancelAnimationFrame(raf); raf = w.requestAnimationFrame(alInicio); }
    };
    input.addEventListener('input', filtra);
    input.addEventListener('focus', function () { if (barra) barra.classList.add('buscando'); });
    input.addEventListener('blur', function () { if (barra && !input.value) barra.classList.remove('buscando'); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Escape') { input.value = ''; filtra(); input.blur(); } });
  }

  /* ---- print: every picture and every row is in place before the page goes to paper */
  $$('[data-print]').forEach(function (b) { b.addEventListener('click', function () { w.print(); }); });
  w.addEventListener('beforeprint', function () {
    $$('[data-rv]').forEach(function (el) { el.classList.add('visto'); });
    $$('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; });
  });
})();
