/* Las Ahogadas · home
   hero (live fire that answers the pointer, the logo that scorches under it and is born from the flames),
   the five pinned steps, the endless rail of dishes, the weekday specials, the look around the restaurant. */
(function () {
  'use strict';
  var w = window, d = document, root = d.documentElement, LA = w.LA;
  if (!LA) return;
  var $ = LA.$, $$ = LA.$$, reduce = LA.reduce, fine = LA.fine, clamp = LA.clamp;
  var mm = function (q) { return !!(w.matchMedia && w.matchMedia(q).matches); };
  var ease = function (t) { return t * t * (3 - 2 * t); };

  /* =====================================================================================================
     1. HERO · the fire
     ===================================================================================================== */
  var hero = $('[data-hero]'), fuego = null, brasa = null;

  function heroFuego() {
    var cv = $('[data-fuego]', hero);
    if (!cv || reduce || !LA.Fuego) return null;
    var chico = w.innerWidth < 760 || !fine, g = null;
    try {
      g = new LA.Fuego(cv, chico
        ? { cells: 96, iter: 10, burn: 0, burnHigh: .07, burnLift: 230, cool: .36, grain: 5.8, white: .95, flow: 1.3, embers: 70, maxPx: 760 }
        : { cells: 128, iter: 14, burn: 0, burnHigh: .06, burnLift: 220, cool: .34, grain: 5.4, white: .95, flow: 1.25, embers: 140, maxPx: 1280 });
    } catch (e) { g = null; }
    if (!g || !g.ok) return null;
    LA.fuegos.push(g);
    var o = g.o, BASE = chico ? 2.4 : 2.7, SURGE = 1.8, T0 = -1, visible = true, entro = false;
    var px = 0, py = 0, lx = -1, ly = -1, dentro = false, n = 0, slow = 0;

    hero.addEventListener('pointermove', function (e) {
      var r = cv.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width; py = 1 - (e.clientY - r.top) / r.height; dentro = true;
    }, { passive: true });
    hero.addEventListener('pointerleave', function () { dentro = false; lx = -1; });
    hero.addEventListener('pointerdown', function (e) {              /* a tap or click stokes the fire where it lands */
      var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
      g.splat(x, y, 0, 260, 1.5, .0026);
      for (var i = 0; i < 6; i++) { var a = i / 6 * 6.283; g.splat(x + Math.cos(a) * .012, y + Math.sin(a) * .012, Math.cos(a) * 260, Math.sin(a) * 260 + 120, 0, .0016); }
    }, { passive: true });

    g.onframe = function (dt, t) {
      var e = T0 < 0 ? 99 : t - T0;
      var env = e < 3 ? ease(clamp(e / .3, 0, 1)) * (1 - ease(clamp((e - .5) / 1.5, 0, 1))) : 0;       /* the entrance: a surge */
      o.burn = BASE * (1 + .1 * Math.sin(t * .9) + .06 * Math.sin(t * 2.3 + 1)) + SURGE * env;
      o.burnHigh = (chico ? .07 : .06) + .035 * env;
      o.burnLift = (chico ? 230 : 220) + 150 * env;
      if (dentro && lx > -1) {
        var dx = px - lx, dy = py - ly;
        var vx = dx / dt * g.sw * 1.3, vy = dy / dt * g.sh * 1.3, m = Math.sqrt(vx * vx + vy * vy);
        if (m > 900) { vx *= 900 / m; vy *= 900 / m; m = 900; }
        if (m > 6) g.splat(px, py, vx, vy, Math.min(m, 620) * .011 * dt, .0024);                       /* the pointer drags the flames and leaves a lick of fire */
        g.em.px = px; g.em.py = py; g.em.pvx = clamp(dx / dt, -3, 3); g.em.pvy = clamp(dy / dt, -3, 3);
        if (brasa && brasa.br[2] > 0) g.splat(px, py + .012, 0, 150, .55 * dt, .0015);                 /* the logo is being scorched: a lick of fire rises behind it */
      } else if (g.em) g.em.px = -9;
      lx = dentro ? px : -1; ly = py;
      if (n < 200) { n++; if (dt > .03) slow++; if (n === 200 && slow > 130) { o.iter = 6; o.embers = 0; } }   /* an old machine gets a lighter fire */
    };
    g.entra = function () {
      if (entro) return; entro = true;
      cv.classList.add('viva'); g.resize();
      T0 = g.time;
      for (var i = 0; i < 11; i++) g.splat((i + .2 + Math.random() * .6) / 11, .03, (Math.random() - .5) * 90, 380 + Math.random() * 260, 1.1, .004);
      if (visible) g.start();
    };
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (!entro) return;
      if (visible && !d.hidden) g.start(); else g.stop();
    }).observe(hero);
    var rt = 0;
    w.addEventListener('resize', function () { w.clearTimeout(rt); rt = w.setTimeout(function () { g.resize(); }, 160); });
    return g;
  }

  /* =====================================================================================================
     2. HERO · the logo scorches where the pointer rests, and heals. On arrival it comes out of the fire.
     A small heat/char field (GPU) under the pointer drives how the real logo file is drawn: shimmer,
     browning, char with a glowing rim, embers in the cracks. The logo itself is never redrawn or altered.
     ===================================================================================================== */
  function Brasa(box) {
    var F = LA.Fuego, self = this;
    this.ok = false;
    if (!F || !F.ctx || reduce) return;
    var cv = d.createElement('canvas'); cv.setAttribute('aria-hidden', 'true');
    var c = null; try { c = F.ctx(cv); } catch (e) { c = null; }
    if (!c) return;
    var gl = this.gl = c.gl;
    this.c = c; this.cv = cv; this.box = box;
    var VS = 'precision highp float;attribute vec2 aP;varying vec2 vUv;void main(){vUv=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}';
    var HD = 'precision highp float;precision highp sampler2D;varying vec2 vUv;' + F.NOISE;
    var SIM = HD + 'uniform sampler2D uS;uniform vec2 px,br0;uniform vec3 br;uniform float dt,asp,rev,revOn,time;' +
      'void main(){vec2 up=vec2(0.,px.y);vec4 s0=texture2D(uS,vUv);' +
      // heat stays close to where it was laid (a slow lick upwards), spreads a little and dies quickly
      'float c0=texture2D(uS,vUv-up*.2).r,l=texture2D(uS,vUv-vec2(px.x,0.)).r,r=texture2D(uS,vUv+vec2(px.x,0.)).r,t=texture2D(uS,vUv+up).r,b=texture2D(uS,vUv-up*1.2).r;' +
      'float h=mix(c0,(l+r+t+b)*.25,.2)*exp(-dt*(revOn>0.?1.15:2.3));' +
      // the pointer: heat along the stretch it travelled since the last frame, a little uneven
      'vec2 sc=vec2(asp,1.),pa=(vUv-br0)*sc,ba=(br.xy-br0)*sc;float hs=clamp(dot(pa,ba)/max(dot(ba,ba),.000001),0.,1.);vec2 dv=pa-ba*hs;' +
      'h+=br.z*exp(-dot(dv,dv)/.0012)*dt*(.8+.4*vn(vUv*vec2(57.,46.)+time*.9));' +
      'float ed=(vUv.y-.5)*1.32+.5+(fbm(vec2(vUv.x*asp*6.6,2.))-.5)*.22;float dd=(ed-rev)/.05;h+=revOn*exp(-dd*dd)*dt*5.;' +
      // a quick pass only makes the artwork glow; a slower one leaves a singed line, resting leaves a scorch mark; all of it heals in a few seconds.
      // b: the embers, which stay warm longer than the flame
      'h=min(h,1.5);float ch=s0.g+max(0.,h-.45)*dt*5.*(1.-revOn)-dt*.25*(1.-smoothstep(.15,.5,h));' +
      'gl_FragColor=vec4(h,clamp(ch,0.,.9),max(s0.b*exp(-dt*.9),min(h,1.)*(1.-revOn)),1.);}';
    var SHOW = HD + 'uniform sampler2D uS,uL;uniform float time,rev,revOn,fl,k,asp;' +
      'vec3 ramp(float t){vec3 c=mix(vec3(.42,.02,0.),vec3(.93,.15,.02),smoothstep(0.,.28,t));c=mix(c,vec3(1.,.50,.06),smoothstep(.22,.55,t));' +
      'c=mix(c,vec3(1.,.82,.30),smoothstep(.5,.8,t));return mix(c,vec3(1.,.97,.86),smoothstep(.78,1.,t));}' +
      'vec4 logo(vec2 u){vec2 i=step(vec2(0.),u)*step(u,vec2(1.));return texture2D(uL,vec2(u.x,1.-u.y))*i.x*i.y;}' +
      'void main(){vec2 uv=(vUv-.5)*k+.5;vec4 s=texture2D(uS,vUv);float heat=s.r,ch=s.g;vec2 q=vec2(uv.x*asp,uv.y);' +
      // the burning front of the entrance (rev climbs from below the logo to above it)
      'float rag=fbm(q*5.3+vec2(0.,2.));float ed=uv.y+(rag-.5)*.22+(vn(vec2(q.x*15.,time*1.6))-.5)*.045;' +
      'float shown=mix(1.,1.-smoothstep(rev-.012,rev+.012,ed),revOn);' +
      'float hot=revOn*shown*(1.-smoothstep(.02,.36,rev-ed));' +
      // heat shimmer
      'float w1=vn(q*10.+vec2(0.,-time*1.7)),w2=vn(q*10.+vec2(31.7,-time*1.3));' +
      'vec2 ud=uv+(vec2(w1,w2)-.5)*.014*clamp(smoothstep(.05,.9,heat)+hot*.6+fl*.5,0.,1.);' +
      'vec4 L=logo(ud);float a=L.a;vec3 base=L.rgb/max(a,.001);float lum=dot(base,vec3(.3,.59,.11));' +
      // scorch: the artwork browns, then chars behind a ragged burning edge; embers glow in the char while it is hot
      'float n=fbm(q*17.+vec2(3.,1.)),n2=fbm(q*54.+vec2(7.,5.));float fld=ch*1.25+((n-.5)*.5+(n2-.5)*.15)*smoothstep(0.,.1,ch);' +
      'float cr=smoothstep(.40,.53,fld),singe=smoothstep(.08,.42,fld)*(1.-cr),rimw=smoothstep(.30,.45,fld)*(1.-smoothstep(.45,.72,fld));' +
      'float alive=smoothstep(.05,.55,max(heat,s.b*.6)),fk=.7+.3*vn(q*44.+vec2(0.,time*3.4));' +
      'base=mix(base,base*vec3(.56,.33,.19)+vec3(.045,.016,0.),singe*.9);' +
      'vec3 ash=mix(mix(vec3(.05,.032,.026),vec3(.21,.18,.16),smoothstep(.56,.82,n2)*.55),vec3(lum*.3+.02,lum*.22,lum*.17),.42);' +
      'float emb=smoothstep(.57,.84,fbm(q*31.+vec2(time*.05,0.)))*(.55+.45*sin(time*5.+n*23.));' +
      'ash+=ramp(.3+.55*alive)*emb*alive*1.35;' +
      'base=mix(base,ash,cr*.9);' +
      'base+=mix(vec3(1.,.36,.04),vec3(1.,.88,.42),smoothstep(.25,1.,alive)*fk)*rimw*alive*1.6*fk;' +
      'base+=vec3(1.,.33,.04)*smoothstep(.12,.45,fld)*(1.-cr)*alive*.4;' +
      // incandescent: under the pointer, just behind the front of the entrance, and for a moment when the logo lands
      'float mol=smoothstep(.16,1.05,heat)*(1.-revOn);' +
      'float inc=clamp(hot+fl*fl*.9+mol*.92,0.,1.);vec3 molten=mix(vec3(.95,.2,.02),vec3(1.,.9,.55),smoothstep(.08,.85,lum))*(1.05+.5*inc);' +
      'base=mix(base,molten,inc*.86);' +
      'a*=shown;vec3 col=base*a;' +
      // light and flames outside the artwork: around hot places and along the front
      'float near=0.;for(int i=0;i<8;i++){float an=float(i)*.7854;near+=logo(uv+vec2(cos(an)/asp,sin(an))*.045).a;}near=smoothstep(0.,.42,near*.125);' +
      'float fr=revOn*smoothstep(rev-.16,rev-.01,ed)*(1.-smoothstep(rev+.0,rev+.13,ed+(fbm(q*7.+vec2(0.,-time*2.6))-.5)*.2));' +
      'vec2 bd=smoothstep(vec2(0.),vec2(.11),vUv)*smoothstep(vec2(0.),vec2(.11),1.-vUv);float lim=bd.x*bd.y*(.14+.86*near);' +
      'float halo=(heat*.5+fl*.2)*lim;vec3 hc=vec3(1.,.4,.06)*halo*(1.-a*.7)+ramp(clamp(fr*1.2,0.,1.))*fr*near*(1.-a*.55);' +
      'gl_FragColor=vec4(col+hc,clamp(a+(halo*.5+fr*near*.8)*(1.-a),0.,1.));}';
    function prog(fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
        var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('brasa: ' + gl.getShaderInfoLog(sh));
        gl.attachShader(p, sh);
      });
      gl.bindAttribLocation(p, 0, 'aP'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('brasa: ' + gl.getProgramInfoLog(p));
      var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
      return { p: p, u: u };
    }
    function fbo(wd, hg) {
      var t = gl.createTexture(), f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, c.internal, wd, hg, 0, gl.RGBA, c.type, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, wd, hg); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t: t, f: f, w: wd, h: hg };
    }
    try { this.pSim = prog(SIM); this.pShow = prog(SHOW); } catch (e) { return; }
    var SW = 208, SH = 169;                         /* the heat field: small, the detail comes from the drawing pass */
    this.a = fbo(SW, SH); this.b = fbo(SW, SH);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.K = 1.32; this.ASP = 1280 / 1039;
    this.time = 0; this.rev = 2; this.revT = 0; this.revOn = 0; this.fl = 0; this.br = [0, 0, 0]; this.bp = [-9, -9]; this.calor = 0; this.raf = 0; this.last = 0; this.cw = 600; this.chh = 487;
    this.lista = false; this.pend = null; this.lost = false;
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; self.fuera(); });

    function quad() { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    this.sim = function (dt) {
      var u = this.pSim.u; gl.useProgram(this.pSim.p); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.b.f); gl.viewport(0, 0, SW, SH);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.a.t); gl.uniform1i(u.uS, 0);
      if (this.bp[0] < -1 || !this.br[2]) { this.bp[0] = this.br[0]; this.bp[1] = this.br[1]; }
      /* a moving pointer spreads its heat over more ground: up to three times the heat keeps the singed line even (beyond that it thins out) */
      var ddx = (this.br[0] - this.bp[0]) * this.cw, ddy = (this.br[1] - this.bp[1]) * this.chh, vel = Math.sqrt(ddx * ddx + ddy * ddy) / dt;
      gl.uniform2f(u.px, 1 / SW, 1 / SH); gl.uniform3f(u.br, this.br[0], this.br[1], this.br[2] * clamp(vel / 240, 1, 3)); gl.uniform2f(u.br0, this.bp[0], this.bp[1]);
      this.bp[0] = this.br[0]; this.bp[1] = this.br[1];
      gl.uniform1f(u.dt, dt); gl.uniform1f(u.asp, this.ASP); gl.uniform1f(u.rev, this.rev); gl.uniform1f(u.revOn, this.revOn); gl.uniform1f(u.time, this.time);
      quad(); var t = this.a; this.a = this.b; this.b = t;
    };
    this.pinta = function () {
      var u = this.pShow.u; gl.useProgram(this.pShow.p); gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.a.t); gl.uniform1i(u.uS, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uL, 1);
      gl.uniform1f(u.time, this.time); gl.uniform1f(u.rev, this.rev); gl.uniform1f(u.revOn, this.revOn); gl.uniform1f(u.fl, this.fl);
      gl.uniform1f(u.k, this.K); gl.uniform1f(u.asp, this.ASP);
      quad();
    };
    this.mide = function () {
      var r = box.getBoundingClientRect(), dpr = Math.min(w.devicePixelRatio || 1, 2);
      var W = Math.round(Math.min(1500, r.width * this.K * dpr)), H = Math.round(W / this.ASP);
      if (W < 8) return false;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      this.cw = r.width * this.K; this.chh = this.cw / this.ASP;      /* size on the page, for the pointer's speed */
      return true;
    };
    this.fuera = function () {                       /* give the plain picture back */
      w.cancelAnimationFrame(this.raf); this.raf = 0; this.ok = false;
      box.classList.remove('con-brasa'); if (cv.parentNode) cv.parentNode.removeChild(cv);
    };
    this.avanza = function (dt) {
      this.time += dt;
      if (this.revOn) { this.revT += dt; var p = clamp(this.revT / 1.75, 0, 1); this.rev = -.36 + (1 - Math.pow(1 - p, 2.2)) * 1.9; if (p >= 1 && this.revT > 2.4) this.revOn = 0; }
      if (this.fl > 0) this.fl = Math.max(0, this.fl - dt / 1.5);
      if (this.br[2] > 0) this.calor = 7.5; else this.calor = Math.max(0, this.calor - dt);
      this.sim(dt); this.pinta();
    };
    this.frame = function (now) {
      self.raf = 0; if (!self.ok) return;
      var dt = Math.min(.033, Math.max(.008, (now - self.last) / 1000 || .016)); self.last = now;
      self.avanza(dt);
      if (self.calor > 0 || self.revOn || self.fl > 0) self.raf = w.requestAnimationFrame(self.frame);
    };
    this.anda = function () { if (this.ok && this.lista && !this.raf) { this.last = performance.now(); this.raf = w.requestAnimationFrame(this.frame); } };
    this.intro = function () {
      if (!this.lista) { this.pend = 'intro'; return; }
      this.rev = -.36; this.revT = 0; this.revOn = 1; this.calor = 3; this.anda();
    };
    this.flash = function () {
      if (!this.lista) { this.pend = 'flash'; return; }
      this.revOn = 0; this.rev = 2; this.fl = 1; this.calor = 2; this.anda();
    };

    /* the logo file as a texture */
    var ancho = box.getBoundingClientRect().width * Math.min(w.devicePixelRatio || 1, 2);
    var src = box.getAttribute(ancho > 700 ? 'data-src-l' : 'data-src-s'), img = new Image();
    box.classList.add('con-brasa'); box.appendChild(cv);
    this.ok = true;
    var rinde = w.setTimeout(function () { if (!self.lista) self.fuera(); }, 6000);
    img.onload = function () {
      w.clearTimeout(rinde);
      if (!self.ok) return;
      try {
        self.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, self.tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        var mip = !!(w.WebGL2RenderingContext && gl instanceof w.WebGL2RenderingContext);
        if (mip) gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (gl.getError() !== gl.NO_ERROR) throw new Error('tex');
      } catch (e) { self.fuera(); return; }           /* a page opened straight from a folder may not read the file into the GPU */
      self.lista = true;
      if (!self.mide()) { self.fuera(); return; }
      if (self.pend === 'intro') self.intro(); else if (self.pend === 'flash') self.flash(); else { self.rev = 2; self.revOn = 0; self.sim(.016); self.pinta(); }
      self.pend = null;
    };
    img.onerror = function () { w.clearTimeout(rinde); self.fuera(); };
    img.src = src;

    function punto(e) {
      var r = cv.getBoundingClientRect();
      self.br[0] = (e.clientX - r.left) / r.width; self.br[1] = 1 - (e.clientY - r.top) / r.height;
    }
    box.addEventListener('pointermove', function (e) { if (!self.lista || self.revOn) return; punto(e); if (!self.br[2]) self.bp[0] = -9; self.br[2] = e.pointerType === 'touch' ? 8.5 : 7; self.anda(); }, { passive: true });
    box.addEventListener('pointerdown', function (e) { if (!self.lista || self.revOn) return; punto(e); if (!self.br[2]) self.bp[0] = -9; self.br[2] = 11; self.anda(); }, { passive: true });
    var suelta = function () { self.br[2] = 0; self.bp[0] = -9; };
    box.addEventListener('pointerleave', suelta); box.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') suelta(); }); box.addEventListener('pointercancel', suelta);
    var rt = 0;
    w.addEventListener('resize', function () { w.clearTimeout(rt); rt = w.setTimeout(function () { if (self.ok && self.lista && self.mide() && !self.raf) self.pinta(); }, 180); });
  }

  if (hero) {
    fuego = heroFuego();
    var lb = $('[data-brasa]', hero);
    if (lb) { var b = new Brasa(lb); if (b.ok) brasa = b; }
    LA.hero = { fuego: fuego, brasa: brasa };
    LA.alEntrar(function (conCarga) {
      if (fuego) fuego.entra();
      if (brasa) { if (conCarga) w.setTimeout(function () { brasa.flash(); }, 520); else brasa.intro(); }
    });
    /* the hero sinks a little and dims as the page leaves it */
    var hin = $('.hero__in', hero), hh = 0;
    if (hin && !reduce) {
      var mideH = function () { hh = hero.offsetHeight; }; mideH(); w.addEventListener('resize', mideH);
      LA.onScroll(function (y) {
        if (y > hh + 40) return;
        hin.style.transform = y > 0 ? 'translate3d(0,' + (y * .2).toFixed(1) + 'px,0)' : '';
        hin.style.opacity = y > 0 ? clamp(1 - y / (hh * .78), 0, 1).toFixed(3) : '';
      });
    }
  }

  /* =====================================================================================================
     3. ASÍ SE AHOGA UNA TORTA · five steps pinned to the screen; the scroll wipes one picture over the next
     ===================================================================================================== */
  $$('[data-ana]').forEach(function (A) {
    if (reduce) return;
    var capas = $$('[data-capa]', A), pasos = $$('[data-paso]', A), barras = $$('.ana__barra i', A), num = $('[data-ana-num]', A),
        esc = $('[data-ana-escena]', A), decos = $$('.ana__d', A), N = capas.length, cur = -1, lastP = -1;
    var vids = capas.map(function (c) { return $('video', c); });
    if (!N) return;
    /* The films. Each lies over its still, which is also its first frame: it fades in once it really plays, fades out half a
       second before its end and starts again under the still, so the loop is a dissolve and never a cut. Only the film of
       the step on stage plays; one that is out of sight goes back to its start, so every arrival shows the step from the
       beginning. A visitor who saves data keeps the stills, and the button on the stage stops and starts the films. */
    var pausa = $('[data-ana-pausa]', A), quieto = false, red = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (red && red.saveData) vids = vids.map(function () { return null; });
    function toca(v) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
    vids.forEach(function (v) {
      if (!v) return;
      var fin = 0;
      v.addEventListener('playing', function () {
        v.classList.add('va'); w.clearTimeout(fin);
        if (isFinite(v.duration)) fin = w.setTimeout(function () { v.classList.remove('va'); }, Math.max(0, (v.duration - v.currentTime - .5) * 1000));
      });
      v.addEventListener('pause', function () { w.clearTimeout(fin); });
      v.addEventListener('ended', function () { v.currentTime = 0; if (!quieto) toca(v); });
    });
    if (pausa) {
      if (!vids.some(Boolean)) pausa.hidden = true;
      pausa.addEventListener('click', function () {
        quieto = !quieto; pausa.setAttribute('aria-pressed', quieto ? 'true' : 'false');
        var v = vids[cur];
        if (v) { if (quieto) v.pause(); else toca(v); }
      });
    }
    LA.onScroll(function () {
      var r = A.getBoundingClientRect(), vh = w.innerHeight;
      if (r.bottom < -vh * .5 || r.top > vh * 1.5) { if (cur > -2) { vids.forEach(function (v) { if (v) v.pause(); }); cur = -2; } return; }
      var P = clamp(-r.top / Math.max(1, r.height - vh), 0, 1) * N, i, v;
      if (Math.abs(P - lastP) < .0004 && cur > -1) return;
      lastP = P;
      for (i = 0; i < N; i++) {
        capas[i].style.setProperty('--r', i ? ease(clamp((P - i + .3) / .3, 0, 1)).toFixed(4) : '1');
        capas[i].style.setProperty('--k', clamp((P - i + .3) / 1.3, 0, 1).toFixed(4));
        if (barras[i]) barras[i].style.setProperty('--f', clamp(P - i, 0, 1).toFixed(3));
        v = vids[i];   /* not yet wiped in, or fully covered by the next one: back to the start */
        if (v && (P < i - .3 || (i < N - 1 && P >= i + 1)) && (v.currentTime > 0 || !v.paused)) { v.pause(); v.classList.remove('va'); v.currentTime = 0; }
      }
      var c = Math.min(N - 1, Math.floor(P + .15));
      if (c !== cur) {
        pasos.forEach(function (p, j) { p.classList.toggle('activo', j === c); p.classList.toggle('pasado', j < c); });
        if (num) num.textContent = '0' + (c + 1);
        if (esc && cur > -1) { esc.classList.remove('cambio'); void esc.offsetWidth; esc.classList.add('cambio'); }
        vids.forEach(function (v, j) { if (!v) return; if (j === c) { if (!quieto) toca(v); } else v.pause(); });
        cur = c;
      }
      if (num) num.style.setProperty('--nx', (-P * 44).toFixed(1));
      if (esc) esc.style.setProperty('--ey', ((P / N - .5) * -28).toFixed(1));
      for (i = 0; i < decos.length; i++) decos[i].style.setProperty('--p', (P / N).toFixed(4));
    });
  });

  /* =====================================================================================================
     4. ¿QUÉ SE TE ANTOJA? · an endless rail. It drifts by itself, follows a drag or a sideways scroll,
     and the dish under the pointer opens while the others close ranks.
     Every card is placed by this script: the cards that leave on one side are dealt again on the other,
     so the rail never ends in either direction and a card can open without the loop showing a seam.
     ===================================================================================================== */
  $$('[data-riel]').forEach(function (R) {
    var pista = $('[data-riel-pista]', R), base = $$('[data-tira]', pista), n = base.length;
    if (!n || reduce || !('IntersectionObserver' in w)) return;
    var GAP = 12, M = 90, els = base.slice(), W = [], X = [], logico = [], PW = [], PX = [];
    var probe = d.createElement('i'); probe.style.cssText = 'position:absolute;left:0;top:0;height:0;visibility:hidden;pointer-events:none'; R.appendChild(probe);
    var wn = 0, wc = 0, wo = 0, vw = 0, N = 0, compacta = false;
    function ancho(v) { probe.style.width = 'var(' + v + ')'; return probe.getBoundingClientRect().width; }
    function clona() {
      base.forEach(function (b) {
        var k = b.cloneNode(true); k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; k.classList.remove('abierta');
        pista.appendChild(k); els.push(k);
      });
    }
    function mide() {
      wn = ancho('--wn'); wc = ancho('--wc'); wo = ancho('--wo'); vw = R.clientWidth;
      compacta = wo > wn + 2;
      var need = Math.ceil((vw + 2 * M) / (Math.min(wn, wc) + GAP)) + 3;
      while (els.length < need || els.length < n * 2) clona();
      N = els.length;
      for (var i = 0; i < N; i++) { if (W[i] === undefined) { W[i] = wn; X[i] = 0; logico[i] = i; PW[i] = -1; PX[i] = 1e9; } }
    }
    var pad = parseFloat(w.getComputedStyle(pista).paddingLeft) || 0;
    R.classList.add('vivo');
    mide();
    els.forEach(function (e) { e.setAttribute('draggable', 'false'); $$('img', e).forEach(function (im) { im.setAttribute('draggable', 'false'); }); });
    function el(k) { return ((k % N) + N) % N; }

    var ak = 0, ap = pad, open = null, hov = null, hf = 0, mx = 0, foco = null, v = 0, quiet = 0, drag = null, movido = false, posa = null;
    var vis = false, raf = 0, last = 0, lejos = 0;
    function frame(now) {
      raf = 0; if (!vis) return;
      var dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now;
      var i, t, e, quiere = drag ? null : (hov !== null ? hov : foco);
      if (quiere !== open) {
        if (open !== null) els[el(open)].classList.remove('abierta');
        open = quiere;
        if (open !== null) els[el(open)].classList.add('abierta');
        R.classList.toggle('activo', open !== null && compacta);
      }
      var a = 1 - Math.exp(-dt * 8.5), oe = open === null ? -1 : el(open), firme = true;
      for (i = 0; i < N; i++) {
        t = oe < 0 || !compacta ? wn : (i === oe ? wo : wc);
        if (W[i] !== t) { W[i] += (t - W[i]) * a; if (Math.abs(t - W[i]) < .4) W[i] = t; else firme = false; }
      }
      if (drag) { /* the pointer moves the anchor */ }
      else if (hov !== null) { ap = mx - hf * W[el(ak)]; v = 0; }
      else if (foco !== null) { ap += ((vw - W[el(ak)]) / 2 - ap) * (1 - Math.exp(-dt * 7)); v = 0; }
      else if (posa !== null) {                       /* after a swipe on a phone the nearest dish comes to rest in the middle */
        var falta = (vw - wn) / 2 - (ap + (posa - ak) * (wn + GAP));
        ap += falta * (1 - Math.exp(-dt * 7)); v = 0;
        if (Math.abs(falta) < .6) { posa = null; quiet = 4.5; }
      }
      else {
        quiet = Math.max(0, quiet - dt);
        var tv = quiet > 0 ? 0 : -(38 + Math.min(700, Math.abs(LA.vel())) * .3);
        v += (tv - v) * (1 - Math.exp(-dt * 3)); ap += v * dt;
      }
      /* the anchor stays on screen (any card can be the anchor: the loop has no first one) */
      if (hov === null && foco === null && (firme || ap + W[el(ak)] < -M || ap > vw + M)) {
        while (ap + W[el(ak)] + GAP < 0) { ap += W[el(ak)] + GAP; ak++; }
        while (ap > 0) { ak--; ap -= W[el(ak)] + GAP; }
      }
      var k = ak, p = ap;
      while (p > -M) { k--; p -= W[el(k)] + GAP; }
      for (i = 0; i < N; i++) {
        e = el(k + i); logico[e] = k + i; X[e] = p;
        if (W[e] !== PW[e]) { els[e].style.width = W[e].toFixed(1) + 'px'; PW[e] = W[e]; }
        if (Math.abs(p - PX[e]) > .04) { els[e].style.transform = 'translate3d(' + p.toFixed(2) + 'px,0,0) skewX(-12deg)'; PX[e] = p; }
        p += W[e] + GAP;
      }
      raf = w.requestAnimationFrame(frame);
    }
    function anda() { if (vis && !raf) { last = performance.now(); raf = w.requestAnimationFrame(frame); } }
    new IntersectionObserver(function (es) { vis = es[0].isIntersecting; anda(); }, { rootMargin: '160px 0px' }).observe(R);

    function bajo(e) {                                /* which card is under the pointer */
      var t = e.target && e.target.closest ? e.target.closest('.tira') : null;
      return t ? els.indexOf(t) : -1;
    }
    R.addEventListener('pointermove', function (e) {
      var r = R.getBoundingClientRect(); mx = e.clientX - r.left;
      if (drag || !compacta || e.pointerType === 'touch' || performance.now() < lejos) return;
      var i = bajo(e);
      if (i < 0) return;
      if (logico[i] !== hov) { hov = logico[i]; ak = hov; ap = X[i]; }
      hf = clamp((mx - X[i]) / W[i], 0, 1);
    }, { passive: true });
    R.addEventListener('pointerleave', function () { if (hov !== null) { hov = null; quiet = .7; } });
    R.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button) return;
      drag = null; movido = false;
      R._d = { x: e.clientX, lx: e.clientX, lt: performance.now(), id: e.pointerId, v: 0, on: false };
    });
    w.addEventListener('pointermove', function (e) {
      var g = R._d; if (!g || e.pointerId !== g.id) return;
      if (!g.on) {
        if (Math.abs(e.clientX - g.x) < 7) return;
        g.on = true; drag = g; hov = null; posa = null; R.classList.add('arrastra');
        try { R.setPointerCapture(g.id); } catch (err) {}
      }
      var now = performance.now(), dx = e.clientX - g.lx, dtm = Math.max(1, now - g.lt);
      ap += dx; g.v = g.v * .55 + (dx / dtm * 1000) * .45; g.lx = e.clientX; g.lt = now;
    }, { passive: true });
    function suelta(e) {
      var g = R._d; if (!g || (e && e.pointerId !== g.id)) return;
      R._d = null;
      if (g.on) {
        movido = true; drag = null; R.classList.remove('arrastra');
        v = performance.now() - g.lt > 90 ? 0 : clamp(g.v, -3400, 3400); quiet = 0; lejos = performance.now() + 260;
        if (!compacta) { posa = ak + Math.round((vw / 2 - wn / 2 - ap - clamp(v * .2, -(wn + GAP), wn + GAP)) / (wn + GAP)); v = 0; }
        w.setTimeout(function () { movido = false; }, 60);
      }
    }
    w.addEventListener('pointerup', suelta); w.addEventListener('pointercancel', suelta);
    R.addEventListener('click', function (e) { if (movido) { e.preventDefault(); e.stopPropagation(); movido = false; } }, true);
    R.addEventListener('dragstart', function (e) { e.preventDefault(); });
    R.addEventListener('wheel', function (e) {       /* a sideways scroll (trackpad, shift + wheel) moves the rail */
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.2) return;
      e.preventDefault(); hov = null; posa = null; ap -= e.deltaX; v = 0; quiet = 1.1; lejos = performance.now() + 220;
    }, { passive: false });
    base.forEach(function (b, i) {
      b.addEventListener('focus', function () {
        var kb = true; try { kb = b.matches(':focus-visible'); } catch (err) {}
        if (!kb) return;
        hov = null; foco = logico[i]; ak = foco; ap = X[i];
      });
      b.addEventListener('blur', function () { if (foco !== null) { foco = null; quiet = .7; } });
    });
    var rt = 0;
    w.addEventListener('resize', function () { w.clearTimeout(rt); rt = w.setTimeout(function () { mide(); anda(); }, 140); });
  });

  /* =====================================================================================================
     5. CADA DÍA TIENE SU ANTOJO · the week as tabs. Today comes first, the days take turns by themselves
     until someone picks one, the pictures lean toward the pointer, a swipe changes the day.
     ===================================================================================================== */
  $$('[data-semana]').forEach(function (S) {
    var tabs = $$('.semana__dia', S), pans = $$('.dia', S), cont = $('.semana__dias', S), box = $('.semana__paneles', S), n = tabs.length;
    if (!n || n !== pans.length) return;
    var sec = S.closest('.semana') || S, cur = -1, auto = !reduce, DUR = 5600, t0 = 0, vis = false, sobre = false, raf = 0, prevT = 0;
    sec.classList.add('lista');
    function sel(i, mueve) {
      i = (i + n) % n; if (i === cur) return;
      var antes = cur; cur = i;
      tabs.forEach(function (t, j) {
        var on = j === i; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; t.style.setProperty('--t', on && !auto ? 1 : 0);
        pans[j].classList.toggle('activa', on); pans[j].classList.toggle('antes', j === antes);
      });
      if (antes > -1) w.setTimeout(function () { if (antes !== cur) pans[antes].classList.remove('antes'); }, 900);
      if (mueve) tabs[i].focus();
      if (cont && cont.scrollWidth > cont.clientWidth + 4) {
        var l = tabs[i].offsetLeft - (cont.clientWidth - tabs[i].offsetWidth) / 2;
        try { cont.scrollTo({ left: l, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { cont.scrollLeft = l; }
      }
      t0 = performance.now();
    }
    function para() { if (!auto) return; auto = false; tabs.forEach(function (t, j) { t.style.setProperty('--t', j === cur ? 1 : 0); }); }
    var hoy = 0; tabs.forEach(function (t, j) { if (t.classList.contains('hoy')) hoy = j; });
    sel(hoy);
    tabs.forEach(function (t, j) {
      t.addEventListener('click', function () { para(); sel(j); });
      t.addEventListener('keydown', function (e) {
        var k = e.key, to = k === 'ArrowRight' || k === 'ArrowDown' ? cur + 1 : k === 'ArrowLeft' || k === 'ArrowUp' ? cur - 1 : k === 'Home' ? 0 : k === 'End' ? n - 1 : null;
        if (to === null) return;
        e.preventDefault(); para(); sel(to, true);
      });
    });
    /* the days take turns while nobody has chosen */
    function tick(now) {
      raf = 0; if (!auto || !vis) return;
      var dt = now - prevT; prevT = now;
      if (sobre || d.hidden) t0 += dt;                 /* waits while the pointer is on the section */
      var p = clamp((now - t0) / DUR, 0, 1);
      tabs[cur].style.setProperty('--t', p.toFixed(3));
      if (p >= 1) sel(cur + 1);
      raf = w.requestAnimationFrame(tick);
    }
    if (auto && 'IntersectionObserver' in w) {
      new IntersectionObserver(function (es) {
        vis = es[0].isIntersecting;
        if (vis && auto && !raf) { prevT = performance.now(); t0 = prevT - (parseFloat(tabs[cur].style.getPropertyValue('--t')) || 0) * DUR; raf = w.requestAnimationFrame(tick); }
      }, { threshold: .35 }).observe(S);
      S.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') sobre = true; });
      S.addEventListener('pointerleave', function () { sobre = false; });
      S.addEventListener('focusin', function () { sobre = true; });
      S.addEventListener('focusout', function () { sobre = false; });
    } else auto = false, tabs[cur].style.setProperty('--t', 1);
    if (box) {
      if (fine && !reduce) {
        box.addEventListener('pointermove', function (e) {
          var f = $('.dia.activa .dia__f1', box); if (!f) return;
          var r = f.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width - .5, -.7, .7), y = clamp((e.clientY - r.top) / r.height - .5, -.7, .7);
          f.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg'); f.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
        }, { passive: true });
        box.addEventListener('pointerleave', function () { $$('.dia__f1', box).forEach(function (f) { f.style.setProperty('--rx', '0deg'); f.style.setProperty('--ry', '0deg'); }); });
      }
      var sx = 0, sy = 0, sid = -1;
      box.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') { sx = e.clientX; sy = e.clientY; sid = e.pointerId; } }, { passive: true });
      box.addEventListener('pointerup', function (e) {
        if (e.pointerId !== sid) return; sid = -1;
        var dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.4) { para(); sel(cur + (dx < 0 ? 1 : -1)); }
      }, { passive: true });
    }
  });

  /* =====================================================================================================
     6. AQUÍ CABE TODO JALISCO · look around the restaurant. A picture of the whole room (360°) drawn on
     the GPU as seen from one spot; drag to turn, two spots to stand on. Without WebGL (or opened straight
     from a folder) the same picture slides sideways instead.
     ===================================================================================================== */
  $$('[data-pano]').forEach(function (P) {
    var cv = $('canvas', P), btns = $$('[data-pano-v]', P), max = $('[data-pano-max]', P), sec = P.closest('section') || P;
    if (!cv || !btns.length) return;
    var gl = null, prog = null, U = {}, texA = null, texB = null, mixk = 0, mixT = 0, lista = false, plano = false;
    var yaw = 0, pitch = 0, vy = 0, vp = 0, tocado = 0, vis = false, raf = 0, last = 0, drag = null, cur = -1, cargando = -1, W = 0, H = 0, sucio = true;
    var GRADO = Math.PI / 180, PMAX = 62 * GRADO, movil = !fine || w.innerWidth < 760, meta = null, zoom = 1, zobj = 1, fijo = false;
    function mira(lado) {                             /* turn, by itself, to where that club's colours hang, and step closer */
      if (cur < 0) return;
      var a = (btns[cur].getAttribute('data-mira-' + lado) || '').split(',').map(parseFloat); if (isNaN(a[0])) return;
      var dif = a[0] * GRADO - yaw; dif = Math.atan2(Math.sin(dif), Math.cos(dif));
      meta = { y: yaw + dif, p: (a[1] || 0) * GRADO }; zobj = a[2] || 1; fijo = true; vy = vp = 0; toca();
      if (reduce) { yaw = meta.y; pitch = meta.p; zoom = zobj; meta = null; sucio = true; }
      anda();
    }
    function libre() { zobj = 1; fijo = false; }      /* the visitor takes over: step back, and the room may drift again */
    P._mira = mira;
    P._suelta = function () { libre(); meta = null; toca(); anda(); };
    function elige(b) {                               /* the widest picture this machine can take */
      var lim = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096, mem = navigator.deviceMemory || 8, ws = [];
      for (var i = 0; i < b.attributes.length; i++) { var m = /^data-w(\d+)$/.exec(b.attributes[i].name); if (m) ws.push(+m[1]); }
      ws.sort(function (a, c) { return a - c; });
      var tope = plano ? 4096 : (movil || mem < 8 ? 4096 : 8192), best = ws[0];
      ws.forEach(function (x) { if (x <= lim && x <= tope) best = x; });
      return b.getAttribute('data-w' + best);
    }
    function inicia() {
      try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }) || cv.getContext('webgl', { alpha: false, antialias: false }); } catch (e) { gl = null; }
      if (!gl) return false;
      var VS = 'attribute vec2 aP;varying vec2 vP;void main(){vP=aP;gl_Position=vec4(aP,0.,1.);}';
      var FS = 'precision highp float;varying vec2 vP;uniform sampler2D uA,uB;uniform float mixk,yaw,pitch,th,asp;' +
        'vec3 look(vec2 p){vec3 q=normalize(vec3(p.x*th*asp,p.y*th,-1.));float cp=cos(pitch),sp=sin(pitch),cy=cos(yaw),sy=sin(yaw);' +
        'q=vec3(q.x,q.y*cp-q.z*sp,q.y*sp+q.z*cp);return vec3(q.x*cy-q.z*sy,q.y,q.x*sy+q.z*cy);}' +
        'void main(){vec3 q=look(vP);vec2 uv=vec2(atan(q.x,-q.z)*.15915494+.5,acos(clamp(q.y,-1.,1.))*.31830989);' +
        'vec3 a=texture2D(uA,uv).rgb;vec3 c=mixk>0.?mix(a,texture2D(uB,uv).rgb,mixk):a;' +
        'float vg=1.-dot(vP,vP)*.16;gl_FragColor=vec4(c*vg,1.);}';
      try {
        prog = gl.createProgram();
        [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (s) {
          var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
          gl.attachShader(prog, sh);
        });
        gl.bindAttribLocation(prog, 0, 'aP'); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
      } catch (e) { gl = null; return false; }
      ['uA', 'uB', 'mixk', 'yaw', 'pitch', 'th', 'asp'].forEach(function (k) { U[k] = gl.getUniformLocation(prog, k); });
      var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lista = false; });
      return true;
    }
    function textura(img) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (gl.getError() !== gl.NO_ERROR) throw new Error('tex');
      return t;
    }
    function aPlano(src) {                           /* no GPU for this: the picture slides sideways */
      plano = true; P.classList.add('pano--plano', 'lista');
      cv.style.display = 'none';
      var f = $('.pano__plano', P); if (!f) { f = d.createElement('div'); f.className = 'pano__plano'; P.insertBefore(f, cv); }
      f.style.backgroundImage = 'url("' + src + '")';
      P._f = f; sucio = true; anda();
    }
    function carga(i) {
      if (i === cur || i === cargando) return;
      cargando = i; P.classList.add('cargando');
      btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      var src = elige(btns[i]), img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        if (cargando !== i) return;
        P.classList.remove('cargando'); cargando = -1;
        if (plano) { cur = i; aPlano(src); return; }
        var t = null; try { t = textura(img); } catch (e) { t = null; }
        if (!t) { cur = i; aPlano(src); return; }
        if (cur < 0) { texA = t; lista = true; P.classList.add('lista'); }
        else { if (texB) gl.deleteTexture(texB); texB = t; mixk = .0001; mixT = performance.now(); }
        cur = i; yaw = parseFloat(btns[i].getAttribute('data-yaw') || '0') * GRADO; pitch = 0; vy = vp = 0; meta = null; zoom = zobj = 1; fijo = false; sucio = true; anda();
        var ld = sec.getAttribute('data-lado'); if (ld) w.setTimeout(function () { if (cur === i) mira(ld); }, 800);
      };
      img.onerror = function () { P.classList.remove('cargando'); cargando = -1; };
      img.src = src;
    }
    function mide() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(w.devicePixelRatio || 1, 2);
      W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr));
      if (!plano && (cv.width !== W || cv.height !== H)) { cv.width = W; cv.height = H; }
      sucio = true;
    }
    function frame(now) {
      raf = 0; if (!vis) return;
      var dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
      var quieto = now - tocado > 4200 && !drag;
      if (!drag) {
        yaw += vy * dt; pitch += vp * dt; vy *= Math.pow(.05, dt); vp *= Math.pow(.05, dt);
        if (meta) {
          var km = 1 - Math.exp(-dt * 3.2); yaw += (meta.y - yaw) * km; pitch += (meta.p - pitch) * km;
          if (Math.abs(meta.y - yaw) < .003) meta = null;
        } else if (quieto && !reduce && !fijo) { yaw += .045 * dt; pitch += (0 - pitch) * (1 - Math.exp(-dt * .6)); }
      } else meta = null;
      pitch = clamp(pitch, -PMAX, PMAX);
      var dz = zobj - zoom; zoom = Math.abs(dz) < .002 ? zobj : zoom + dz * (1 - Math.exp(-dt * 2.4));
      var mueve = drag || meta || zoom !== zobj || Math.abs(vy) > .0005 || Math.abs(vp) > .0005 || (quieto && !reduce && !fijo) || mixk > 0 || sucio;
      if (plano) {
        if (P._f) P._f.style.backgroundPositionX = (-(yaw / (2 * Math.PI)) * 100 * 3).toFixed(2) + '%';
      } else if (lista) {
        if (mixk > 0) { mixk = clamp((now - mixT) / 700, .0001, 1); if (mixk >= 1) { gl.deleteTexture(texA); texA = texB; texB = null; mixk = 0; } }
        var asp = W / H, th = Math.min(Math.tan(41 * GRADO), Math.tan(40 * GRADO) / asp * 1.0 + (asp < 1 ? .25 : 0));
        gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(prog);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.uniform1i(U.uA, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB || texA); gl.uniform1i(U.uB, 1);
        gl.uniform1f(U.mixk, mixk); gl.uniform1f(U.yaw, yaw); gl.uniform1f(U.pitch, pitch); gl.uniform1f(U.th, th * zoom); gl.uniform1f(U.asp, asp);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      sucio = false;
      if (mueve) raf = w.requestAnimationFrame(frame);
    }
    function anda() { if (vis && !raf) { last = performance.now(); raf = w.requestAnimationFrame(frame); } }
    function toca() { tocado = performance.now(); P.classList.add('tocado'); }

    var empezo = false;
    function empieza() {
      if (empezo) return; empezo = true;
      if (!inicia()) plano = true;
      mide(); carga(0);
    }
    if ('IntersectionObserver' in w) {
      new IntersectionObserver(function (es) { if (es[0].isIntersecting) empieza(); }, { rootMargin: '900px 0px' }).observe(P);
      new IntersectionObserver(function (es) { vis = es[0].isIntersecting; anda(); }, { rootMargin: '80px 0px' }).observe(P);
    } else { vis = true; empieza(); }

    btns.forEach(function (b, i) { b.addEventListener('click', function () { toca(); carga(i); }); });
    P.addEventListener('pointerdown', function (e) {
      if ((e.pointerType === 'mouse' && e.button) || (e.target.closest && e.target.closest('button,a'))) return;
      drag = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, on: false }; vy = vp = 0;
    });
    w.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var r = cv.getBoundingClientRect(), k = (plano ? 1.6 : 1.9) / Math.max(200, r.height);
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now(), dtm = Math.max(1, now - drag.t) / 1000;
      if (!drag.on) { if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return; drag.on = true; libre(); P.classList.add('arrastra'); try { P.setPointerCapture(drag.id); } catch (err) {} }
      k *= zoom;                                      /* closer in, the same drag turns the room less */
      yaw -= dx * k; pitch += dy * k * (e.pointerType === 'touch' && !P.classList.contains('pano--max') ? 0 : 1);
      vy = vy * .5 - dx * k / dtm * .5; vp = vp * .5 + dy * k / dtm * .5 * (e.pointerType === 'touch' && !P.classList.contains('pano--max') ? 0 : 1);
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now; toca(); sucio = true; anda();
    }, { passive: true });
    function suelta(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      if (performance.now() - drag.t > 90) vy = vp = 0;
      drag = null; P.classList.remove('arrastra'); toca(); anda();
    }
    w.addEventListener('pointerup', suelta); w.addEventListener('pointercancel', suelta);
    P.addEventListener('keydown', function (e) {
      if (e.target !== P && e.target !== cv) { if (e.key === 'Escape' && P.classList.contains('pano--max')) cierra(); return; }
      var k = e.key, s = 9 * GRADO;
      if (k === 'ArrowLeft') yaw -= s; else if (k === 'ArrowRight') yaw += s; else if (k === 'ArrowUp') pitch += s * .6; else if (k === 'ArrowDown') pitch -= s * .6;
      else if (k === 'Escape' && P.classList.contains('pano--max')) { cierra(); return; } else return;
      e.preventDefault(); libre(); meta = null; toca(); sucio = true; anda();
    });
    function abre() { P.classList.add('pano--max'); sec.classList.add('con-max'); root.classList.add('sin-scroll'); if (max) { max.setAttribute('aria-pressed', 'true'); max.setAttribute('aria-label', max.getAttribute('data-exit')); } w.setTimeout(function () { mide(); anda(); }, 30); }
    function cierra() { P.classList.remove('pano--max'); sec.classList.remove('con-max'); root.classList.remove('sin-scroll'); if (max) { max.setAttribute('aria-pressed', 'false'); max.setAttribute('aria-label', max.getAttribute('data-full')); max.focus(); } w.setTimeout(function () { mide(); anda(); }, 30); }
    if (max) max.addEventListener('click', function () { toca(); if (P.classList.contains('pano--max')) cierra(); else abre(); });
    var rt = 0;
    w.addEventListener('resize', function () { w.clearTimeout(rt); rt = w.setTimeout(function () { if (empezo) { mide(); anda(); } }, 140); });
  });

  /* the two clubs beside the picture: picking one turns the room to its colours (a second press lets go) */
  $$('[data-clasico]').forEach(function (S) {
    var bs = $$('[data-lado]', S), dice = $('[data-clasico-dice]', S), P = $('[data-pano]', S);
    function pon(l) {
      if (S.getAttribute('data-lado') === l) l = '';
      if (l) S.setAttribute('data-lado', l); else S.removeAttribute('data-lado');
      bs.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lado') === l ? 'true' : 'false'); });
      if (dice) { dice.textContent = dice.getAttribute('data-' + (l || '0')); dice.classList.remove('cambia'); void dice.offsetWidth; dice.classList.add('cambia'); }
      if (l && P && P._mira) P._mira(l); else if (!l && P && P._suelta) P._suelta();
    }
    bs.forEach(function (b) { b.addEventListener('click', function () { pon(b.getAttribute('data-lado')); }); });
  });
})();
