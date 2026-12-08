/* Las Ahogadas · events page: the form writes a WhatsApp message (nothing is sent to any server) */
(function () {
  'use strict';
  var w = window, d = document, LA = w.LA || {}, $ = LA.$, cfg = LA.cfg || {}, T = cfg.t || {};
  if (!$) return;
  var form = $('[data-form]'); if (!form) return;
  var err = $('[data-error]', form);
  var today = new Date(); var dateEl = form.elements.date;
  if (dateEl) dateEl.min = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
  function val(n) { var el = form.elements[n]; return el ? el.value.trim() : ''; }
  function niceDate(s) {
    if (!s) return '';
    var p = s.split('-'); var dt = new Date(+p[0], +p[1] - 1, +p[2]);
    try { return dt.toLocaleDateString(cfg.lang === 'en' ? 'en-US' : 'es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return s; }
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = val('first'), details = val('date') || val('guests') || val('place') || val('msg');
    form.elements.first.classList.toggle('mal', !first);
    form.elements.msg.classList.toggle('mal', !details);
    if (!first || !details) { err.hidden = false; (first ? form.elements.msg : form.elements.first).focus(); return; }
    err.hidden = true;
    var lines = [T['ev.msg.intro'], ''];
    var add = function (k, v) { if (v) lines.push('• ' + T[k] + ': ' + v); };
    add('ev.msg.name', (first + ' ' + val('last')).trim());
    add('ev.msg.phone', val('phone')); add('ev.msg.email', val('email'));
    add('ev.msg.date', niceDate(val('date'))); add('ev.msg.guests', val('guests')); add('ev.msg.place', val('place'));
    add('ev.msg.msg', val('msg'));
    var url = 'https://wa.me/' + cfg.wa + '?text=' + encodeURIComponent(lines.join('\n'));
    var win = w.open(url, '_blank', 'noopener');
    if (!win) w.location.href = url;
  });
})();
