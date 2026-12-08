/* Fuego: real-time fire drawn on the GPU.
   A small fluid simulation (velocity + heat on a coarse grid) is stepped every frame and drawn as flames:
   heat rises, cools and curls, and anything that moves through it (the pointer) drags it along.
   Used twice: the flames of the hero (a burner along the bottom edge) and the flames around the cursor
   (a small window that travels with the pointer). No library; WebGL 1 or 2 with half-float textures.
   If the browser cannot do it, LA.Fuego.ok is false and the pages fall back to plain embers. */
(function () {
  'use strict';
  var LA = window.LA = window.LA || {};

  var VERT = 'precision highp float;attribute vec2 aP;varying vec2 vUv,vL,vR,vT,vB;uniform vec2 px;' +
    'void main(){vUv=aP*.5+.5;vL=vUv-vec2(px.x,0.);vR=vUv+vec2(px.x,0.);vT=vUv+vec2(0.,px.y);vB=vUv-vec2(0.,px.y);gl_Position=vec4(aP,0.,1.);}';
  var HEAD = 'precision highp float;precision highp sampler2D;varying vec2 vUv,vL,vR,vT,vB;';
  var NOISE = 'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}' +
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,3.7);a*=.5;}return s;}';
  var FRAG = {
    // move a field along the velocity field; `shift` slides the whole window (cursor flames), heat also cools
    advect: HEAD + 'uniform sampler2D uV,uS;uniform vec2 px,shift;uniform float dt,keep,cool;' +
      'void main(){vec2 c=vUv+shift;c-=dt*texture2D(uV,c).xy*px;vec2 in_=step(vec2(0.),c)*step(c,vec2(1.));' +
      'vec4 r=texture2D(uS,c)*in_.x*in_.y*keep;r.x=cool>0.?clamp(r.x-cool*dt,0.,30.):r.x;gl_FragColor=clamp(r,-2000.,2000.);}',
    curl: HEAD + 'uniform sampler2D uV;void main(){float L=texture2D(uV,vL).y,R=texture2D(uV,vR).y,T=texture2D(uV,vT).x,B=texture2D(uV,vB).x;gl_FragColor=vec4(.5*(R-L-T+B),0.,0.,1.);}',
    // swirl (vorticity confinement) + lift from heat + a little side wind
    force: HEAD + 'uniform sampler2D uV,uC,uH;uniform float dt,curl,buoy,wind,time;' +
      'void main(){float L=texture2D(uC,vL).x,R=texture2D(uC,vR).x,T=texture2D(uC,vT).x,B=texture2D(uC,vB).x,C=texture2D(uC,vUv).x;' +
      'vec2 f=.5*vec2(abs(T)-abs(B),abs(R)-abs(L));f/=length(f)+.0001;f*=curl*C;f.y*=-1.;' +
      'vec2 v=texture2D(uV,vUv).xy+f*dt;float h=texture2D(uH,vUv).x;v.y+=buoy*h*dt;v.x+=wind*h*dt*sin(time*.7+vUv.y*9.);' +
      'gl_FragColor=vec4(clamp(v,-900.,900.),0.,1.);}',
    div: HEAD + 'uniform sampler2D uV;void main(){float L=texture2D(uV,vL).x,R=texture2D(uV,vR).x,T=texture2D(uV,vT).y,B=texture2D(uV,vB).y;gl_FragColor=vec4(.5*(R-L+T-B),0.,0.,1.);}',
    fade: HEAD + 'uniform sampler2D uS;uniform float k;void main(){gl_FragColor=k*texture2D(uS,vUv);}',
    pres: HEAD + 'uniform sampler2D uP,uD;void main(){float L=texture2D(uP,vL).x,R=texture2D(uP,vR).x,T=texture2D(uP,vT).x,B=texture2D(uP,vB).x;gl_FragColor=vec4((L+R+B+T-texture2D(uD,vUv).x)*.25,0.,0.,1.);}',
    grad: HEAD + 'uniform sampler2D uP,uV;void main(){float L=texture2D(uP,vL).x,R=texture2D(uP,vR).x,T=texture2D(uP,vT).x,B=texture2D(uP,vB).x;gl_FragColor=vec4(texture2D(uV,vUv).xy-vec2(R-L,T-B),0.,1.);}',
    splat: HEAD + 'uniform sampler2D uS;uniform vec3 add;uniform vec2 at;uniform float rad,asp;' +
      'void main(){vec2 p=vUv-at;p.x*=asp;gl_FragColor=vec4(texture2D(uS,vUv).xyz+add*exp(-dot(p,p)/rad),1.);}',
    // the burner: a ragged line of fuel along the bottom edge (hero), `amt` raises it for the entrance
    burn: HEAD + NOISE + 'uniform sampler2D uS;uniform float dt,amt,high,time,asp;uniform vec3 mode;' +
      'void main(){vec4 s=texture2D(uS,vUv);float x=vUv.x*asp;float n=fbm(vec2(x*3.2,time*.9))*.75+vn(vec2(x*9.,time*2.3))*.45;' +
      'float band=1.-smoothstep(0.,high*(.55+.9*n),vUv.y);' +
      'gl_FragColor=vec4(s.xy+mode.xy*band*amt*dt*(.4+n),s.z,1.)+vec4(mode.z*band*amt*dt*(.35+1.1*n),0.,0.,0.);}',
    // flames from heat: fine flowing noise breaks the coarse field into tongues, then a fire colour ramp
    show: HEAD + NOISE + 'uniform sampler2D uH;uniform float time,asp,grain,gain,flow,heat,edge;' +
      'vec3 ramp(float t){vec3 c=mix(vec3(.42,.02,0.),vec3(.93,.15,.02),smoothstep(0.,.28,t));c=mix(c,vec3(1.,.50,.06),smoothstep(.22,.55,t));' +
      'c=mix(c,vec3(1.,.82,.30),smoothstep(.5,.8,t));return mix(c,vec3(1.,.97,.86),smoothstep(.78,1.,t));}' +
      'void main(){float h=clamp(texture2D(uH,vUv).x,0.,40.)*gain;vec2 q=vec2(vUv.x*asp,vUv.y)*grain;' +
      'float n=fbm(q+vec2(0.,-time*flow))*.62+fbm(q*2.7+vec2(3.1,-time*flow*1.9))*.38;' +
      'float f=h*(.42+1.25*n);float a=smoothstep(.06,.30,f);float t=1.-exp(-f*heat);' +
      'vec3 c=ramp(t)*(.9+.35*t);float halo=smoothstep(0.,.5,h)*.16*(1.-a);' +
      'vec2 m=min(vUv,1.-vUv);float e=edge>0.?smoothstep(0.,edge,m.x)*smoothstep(0.,edge,m.y):1.;' +   // a window of fire never shows its frame
      'gl_FragColor=vec4(c*a+vec3(.9,.22,.03)*halo,a*.93+halo*.35)*e;}',
    dot: 'precision mediump float;varying float vA;varying float vK;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);float a=1.-smoothstep(0.,.5,d);a*=a;' +
      'vec3 c=mix(vec3(1.,.36,.05),vec3(1.,.9,.6),vK);gl_FragColor=vec4(c*a*vA,0.);}'
  };
  var DOTV = 'attribute vec4 aD;varying float vA;varying float vK;uniform float dpr;void main(){gl_Position=vec4(aD.xy*2.-1.,0.,1.);gl_PointSize=aD.z*dpr;vA=aD.w;vK=clamp(aD.w*1.4-.3,0.,1.);}';

  function ctx(canvas) {
    var o = { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' };
    var gl = null, v2 = false;
    try { gl = canvas.getContext('webgl2', o); v2 = !!gl; if (!gl) gl = canvas.getContext('webgl', o) || canvas.getContext('experimental-webgl', o); } catch (e) { gl = null; }
    if (!gl) return null;
    var type, internal, filter = gl.LINEAR;
    if (v2) {
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
      type = gl.HALF_FLOAT; internal = gl.RGBA16F;
    } else {
      var hf = gl.getExtension('OES_texture_half_float');
      if (!hf || !gl.getExtension('OES_texture_half_float_linear')) return null;
      gl.getExtension('EXT_color_buffer_half_float');
      type = hf.HALF_FLOAT_OES; internal = gl.RGBA;
    }
    var t = gl.createTexture(), fb = gl.createFramebuffer();   // can we draw into such a texture at all?
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, 4, 4, 0, gl.RGBA, type, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    var okFb = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t);
    return okFb ? { gl: gl, type: type, internal: internal, filter: filter } : null;
  }

  function Fuego(canvas, opt) {
    var c = ctx(canvas);
    this.ok = !!c;
    if (!c) return;
    var gl = this.gl = c.gl, self = this;
    this.c = c; this.canvas = canvas;
    this.o = {
      cells: 128,        // grid cells along the short side (velocity); heat has twice as many
      iter: 14,          // pressure iterations
      keepV: .985, keepH: .992, cool: .34,   // how fast motion and heat die
      curl: 26, buoy: 520, wind: 0,
      burn: 0, burnHigh: .06, burnLift: 220, // the burner (hero)
      grain: 5.2, gain: 1, flow: 1.25, white: .42,   // look of the flames (white: how soon the core turns white)
      edge: 0,           // fade towards the frame of the canvas, as a share of its size (cursor flames)
      maxPx: 1280,       // backing store limit of the canvas (longest side)
      embers: 0
    };
    for (var k in opt) this.o[k] = opt[k];
    this.time = 0; this.shift = [0, 0]; this.running = false; this.last = 0; this.queue = [];
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.quad = buf;
    this.p = {};
    Object.keys(FRAG).forEach(function (n) { if (n !== 'dot') self.p[n] = self.prog(VERT, FRAG[n]); });
    if (this.o.embers) { this.p.dot = this.prog(DOTV, FRAG.dot); this.initEmbers(this.o.embers); }
    this.lost = false;
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); self.lost = true; self.stop(); });
    this.resize();
  }
  Fuego.prototype.prog = function (vs, fs) {
    var gl = this.gl, p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(sh));
      gl.attachShader(p, sh);
    });
    gl.bindAttribLocation(p, 0, vs === VERT ? 'aP' : 'aD');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('program: ' + gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
    return { p: p, u: u };
  };
  Fuego.prototype.fbo = function (w, h) {
    var gl = this.gl, c = this.c, t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, c.filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, c.filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, c.internal, w, h, 0, gl.RGBA, c.type, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    return { t: t, f: f, w: w, h: h };
  };
  Fuego.prototype.pair = function (w, h) {
    var a = this.fbo(w, h), b = this.fbo(w, h);
    return { r: a, w: b, swap: function () { var t = this.r; this.r = this.w; this.w = t; } };
  };
  Fuego.prototype.resize = function () {
    if (!this.ok) return;
    var cv = this.canvas, o = this.o, cw = cv.clientWidth || 300, ch = cv.clientHeight || 150;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5), k = Math.min(1, o.maxPx / (Math.max(cw, ch) * dpr));
    var W = Math.max(2, Math.round(cw * dpr * k)), H = Math.max(2, Math.round(ch * dpr * k));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    this.dpr = W / cw;
    var asp = cw / ch, sw, sh;
    if (asp >= 1) { sh = o.cells; sw = Math.round(o.cells * asp); } else { sw = o.cells; sh = Math.round(o.cells / asp); }
    if (this.vel && this.vel.r.w === sw && this.vel.r.h === sh) return;
    this.asp = asp; this.sw = sw; this.sh = sh;
    this.vel = this.pair(sw, sh); this.pre = this.pair(sw, sh);
    this.dv = this.fbo(sw, sh); this.cu = this.fbo(sw, sh);
    this.heat = this.pair(sw * 2, sh * 2);
  };
  Fuego.prototype.use = function (n, target) {
    var gl = this.gl, pr = this.p[n];
    gl.useProgram(pr.p);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    if (target) { gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.viewport(0, 0, target.w, target.h); }
    else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); }
    this.unit = 0;
    return pr.u;
  };
  Fuego.prototype.tex = function (loc, fb) {
    var gl = this.gl; gl.activeTexture(gl.TEXTURE0 + this.unit); gl.bindTexture(gl.TEXTURE_2D, fb.t); gl.uniform1i(loc, this.unit++);
  };
  Fuego.prototype.draw = function () { this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4); };
  /* heat and push at a point; x, y in 0..1 from the bottom left; vx, vy in grid cells per second */
  Fuego.prototype.splat = function (x, y, vx, vy, heat, rad) { this.queue.push([x, y, vx, vy, heat, rad || .0006]); };
  Fuego.prototype.step = function (dt) {
    var gl = this.gl, o = this.o, u, i, vpx = [1 / this.sw, 1 / this.sh], hpx = [1 / this.heat.r.w, 1 / this.heat.r.h];
    gl.disable(gl.BLEND);
    var sh = this.shift; this.shift = [0, 0];
    // 1 move the velocity along itself, then the heat along the velocity
    u = this.use('advect', this.vel.w); gl.uniform2fv(u.px, vpx); gl.uniform2fv(u.shift, sh); gl.uniform1f(u.dt, dt);
    gl.uniform1f(u.keep, Math.pow(o.keepV, dt * 60)); gl.uniform1f(u.cool, 0); this.tex(u.uV, this.vel.r); this.tex(u.uS, this.vel.r); this.draw(); this.vel.swap();
    u = this.use('advect', this.heat.w); gl.uniform2fv(u.px, vpx); gl.uniform2fv(u.shift, sh); gl.uniform1f(u.dt, dt);
    gl.uniform1f(u.keep, Math.pow(o.keepH, dt * 60)); gl.uniform1f(u.cool, o.cool); this.tex(u.uV, this.vel.r); this.tex(u.uS, this.heat.r); this.draw(); this.heat.swap();
    // 2 sources: the burner and whatever was queued (pointer, bursts)
    if (o.burn > 0) {
      u = this.use('burn', this.heat.w); gl.uniform1f(u.dt, dt); gl.uniform1f(u.amt, o.burn); gl.uniform1f(u.high, o.burnHigh); gl.uniform1f(u.time, this.time);
      gl.uniform1f(u.asp, this.asp); gl.uniform3f(u.mode, 0, 0, 1); this.tex(u.uS, this.heat.r); this.draw(); this.heat.swap();
      u = this.use('burn', this.vel.w); gl.uniform1f(u.dt, dt); gl.uniform1f(u.amt, o.burn); gl.uniform1f(u.high, o.burnHigh); gl.uniform1f(u.time, this.time);
      gl.uniform1f(u.asp, this.asp); gl.uniform3f(u.mode, 0, o.burnLift, 0); this.tex(u.uS, this.vel.r); this.draw(); this.vel.swap();
    }
    for (i = 0; i < this.queue.length; i++) {
      var q = this.queue[i];
      if (q[2] || q[3]) { u = this.use('splat', this.vel.w); gl.uniform3f(u.add, q[2], q[3], 0); gl.uniform2f(u.at, q[0], q[1]); gl.uniform1f(u.rad, q[5]); gl.uniform1f(u.asp, this.asp); this.tex(u.uS, this.vel.r); this.draw(); this.vel.swap(); }
      if (q[4]) { u = this.use('splat', this.heat.w); gl.uniform3f(u.add, q[4], 0, 0); gl.uniform2f(u.at, q[0], q[1]); gl.uniform1f(u.rad, q[5]); gl.uniform1f(u.asp, this.asp); this.tex(u.uS, this.heat.r); this.draw(); this.heat.swap(); }
    }
    this.queue.length = 0;
    // 3 swirl + lift
    u = this.use('curl', this.cu); gl.uniform2fv(u.px, vpx); this.tex(u.uV, this.vel.r); this.draw();
    u = this.use('force', this.vel.w); gl.uniform2fv(u.px, vpx); gl.uniform1f(u.dt, dt); gl.uniform1f(u.curl, o.curl); gl.uniform1f(u.buoy, o.buoy);
    gl.uniform1f(u.wind, o.wind); gl.uniform1f(u.time, this.time); this.tex(u.uV, this.vel.r); this.tex(u.uC, this.cu); this.tex(u.uH, this.heat.r); this.draw(); this.vel.swap();
    // 4 keep the flow free of sources and sinks (pressure projection)
    u = this.use('div', this.dv); gl.uniform2fv(u.px, vpx); this.tex(u.uV, this.vel.r); this.draw();
    u = this.use('fade', this.pre.w); gl.uniform1f(u.k, .8); this.tex(u.uS, this.pre.r); this.draw(); this.pre.swap();
    for (i = 0; i < o.iter; i++) { u = this.use('pres', this.pre.w); gl.uniform2fv(u.px, vpx); this.tex(u.uP, this.pre.r); this.tex(u.uD, this.dv); this.draw(); this.pre.swap(); }
    u = this.use('grad', this.vel.w); gl.uniform2fv(u.px, vpx); this.tex(u.uP, this.pre.r); this.tex(u.uV, this.vel.r); this.draw(); this.vel.swap();
    void hpx;
  };
  Fuego.prototype.render = function () {
    var gl = this.gl, o = this.o, u = this.use('show', null);
    gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.px, 1 / this.heat.r.w, 1 / this.heat.r.h); gl.uniform1f(u.time, this.time); gl.uniform1f(u.asp, this.asp);
    gl.uniform1f(u.grain, o.grain); gl.uniform1f(u.gain, o.gain); gl.uniform1f(u.flow, o.flow); gl.uniform1f(u.heat, o.white); gl.uniform1f(u.edge, o.edge); this.tex(u.uH, this.heat.r); this.draw();
    if (this.em) this.drawEmbers();
  };
  /* embers: light sparks carried up, pushed by the pointer; x,y 0..1 from the bottom left */
  Fuego.prototype.initEmbers = function (n) {
    this.em = { n: n, d: new Float32Array(n * 4), s: new Float32Array(n * 6), buf: this.gl.createBuffer(), px: -9, py: -9, pvx: 0, pvy: 0 };
    for (var i = 0; i < n; i++) this.spawn(i, true);
  };
  Fuego.prototype.spawn = function (i, any) {
    var e = this.em, s = e.s, j = i * 6;
    s[j] = Math.random();                                   // x
    s[j + 1] = any ? Math.random() : -.02;                  // y
    s[j + 2] = (Math.random() - .5) * .02;                  // vx
    s[j + 3] = .035 + Math.random() * .11;                  // vy
    s[j + 4] = any ? Math.random() : 1;                     // life 1..0
    s[j + 5] = 1.2 + Math.random() * Math.random() * 5.5;   // size
  };
  Fuego.prototype.drawEmbers = function () {
    var gl = this.gl, e = this.em, s = e.s, d = e.d, dt = this.dt || .016, t = this.time, i, j, k, dx, dy, r2, f;
    for (i = 0; i < e.n; i++) {
      j = i * 6; k = i * 4;
      s[j + 2] += (Math.sin(t * 1.3 + i * 12.9) * .012 + Math.sin(t * .37 + i) * .006) * dt;
      dx = s[j] - e.px; dy = (s[j + 1] - e.py) / this.asp; r2 = dx * dx * this.asp * this.asp + dy * dy * this.asp * this.asp;
      if (r2 < .03) { f = (1 - r2 / .03) * dt; s[j + 2] += (dx * 3.2 + e.pvx * .6) * f; s[j + 3] += (dy * 3.2 + e.pvy * .6) * f; }
      s[j + 2] *= Math.pow(.985, dt * 60); s[j + 3] += (.06 - s[j + 3]) * .012;
      s[j] += s[j + 2] * dt; s[j + 1] += s[j + 3] * dt * (.6 + this.o.burn * .25);
      s[j + 4] -= dt * (.085 + (i % 7) * .012);
      if (s[j + 4] <= 0 || s[j + 1] > 1.05 || s[j] < -.05 || s[j] > 1.05) this.spawn(i, false);
      d[k] = s[j]; d[k + 1] = s[j + 1]; d[k + 2] = s[j + 5] * (.5 + .5 * s[j + 4]);
      d[k + 3] = Math.min(1, s[j + 4] * 1.6) * (.55 + .45 * Math.sin(t * 9 + i * 3.1)) * Math.min(1, s[j + 1] * 12 + .2);
    }
    e.pvx *= .9; e.pvy *= .9;
    gl.useProgram(this.p.dot.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, e.buf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.uniform1f(this.p.dot.u.dpr, this.dpr);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, e.n);
    gl.disable(gl.BLEND);
  };
  /* one drawn frame. The simulation only behaves with small steps (a 1/30 s step lets the flames run away),
     so a slow frame is split in two steps of at most 1/60 s; a very slow machine just gets a slower fire. */
  Fuego.prototype.tick = function (real) {
    real = Math.min(.05, Math.max(.002, real || .016));
    var n = real > .021 ? 2 : 1, h = Math.min(real / n, 1 / 60), dt = h * n;
    this.time += dt; this.dt = dt;
    if (this.onframe) this.onframe(dt, this.time);
    for (var i = 0; i < n; i++) this.step(h);
    this.render();
  };
  Fuego.prototype.frame = function (now) {
    if (!this.running) return;
    var real = (now - this.last) / 1000; this.last = now;
    this.tick(real);
    var self = this; this.raf = requestAnimationFrame(function (t) { self.frame(t); });
  };
  Fuego.prototype.start = function () {
    if (!this.ok || this.running || this.lost) return;
    this.running = true; this.last = performance.now();
    var self = this; this.raf = requestAnimationFrame(function (t) { self.frame(t); });
  };
  Fuego.prototype.stop = function () { this.running = false; cancelAnimationFrame(this.raf); };
  Fuego.prototype.clear = function () {
    if (!this.ok) return; var gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  };

  Fuego.ctx = ctx;       /* shared with the scorch on the logo (home.js) */
  Fuego.NOISE = NOISE;
  LA.Fuego = Fuego;
})();
