// Weltkarte auf Canvas: zoomen, verschieben, antippen, einfärben
(() => {
  const D = window.DATA;
  const shapes = D.countries.map(c => ({c, path: c.d ? new Path2D(c.d) : null}));
  const other = new Path2D(D.other), sphere = new Path2D(D.sphere);

  window.WorldMap = class {
    constructor(el, {onTap} = {}) {
      this.el = el; this.onTap = onTap;
      this.cv = document.createElement('canvas'); el.appendChild(this.cv);
      this.ctx = this.cv.getContext('2d');
      this.fill = {}; this.since = {}; this.label = null; this.pulse = null; this.ripples = [];
      this.pts = new Map(); this.k = 1; this.x = 0; this.y = 0; this.view = 'world';
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
      this.bind(); this.resize();
    }
    destroy() { this.dead = true; this.ro.disconnect(); cancelAnimationFrame(this.raf); }
    resize() {
      const r = this.el.getBoundingClientRect(); if (!r.width || !r.height) return;
      const dpr = Math.min(devicePixelRatio || 1, 2.5);
      const first = !this.w;
      const center = first ? null : [(this.w/2 - this.x)/this.k, (this.h/2 - this.y)/this.k];
      this.w = r.width; this.h = r.height; this.dpr = dpr;
      this.cv.width = r.width*dpr; this.cv.height = r.height*dpr;
      if (first) this.show(this.view, false);
      else { this.x = this.w/2 - center[0]*this.k; this.y = this.h/2 - center[1]*this.k; this.clamp(); }
      this.draw();
    }
    fit([x0,y0,x1,y1], pad = 8) {
      const k = Math.min((this.w-pad*2)/(x1-x0), (this.h-pad*2)/(y1-y0));
      return {k, x: this.w/2 - k*(x0+x1)/2, y: this.h/2 - k*(y0+y1)/2};
    }
    show(view, animate = true) {
      this.view = view; if (!this.w) return;
      this.move(this.fit(D.views[view]), animate);
    }
    focus(c, animate = true) {
      let [x0,y0,x1,y1] = c.b;
      const cx = c.p[0], cy = c.p[1];
      const half = Math.min(Math.max((x1-x0), (y1-y0), 90), 500)*0.9;
      this.move(this.fit([cx-half, cy-half*0.75, cx+half, cy+half*0.75]), animate);
    }
    move(to, animate) {
      cancelAnimationFrame(this.anim);
      if (!animate) { Object.assign(this, to); this.draw(); return; }
      const from = {k:this.k, x:this.x, y:this.y}, t0 = performance.now();
      // Mittelpunkt und Zoom getrennt überblenden, damit es ruhig wirkt
      const c0 = [(this.w/2-from.x)/from.k, (this.h/2-from.y)/from.k], c1 = [(this.w/2-to.x)/to.k, (this.h/2-to.y)/to.k];
      const step = now => {
        const t = Math.min((now-t0)/650, 1), e = t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
        this.k = from.k*Math.pow(to.k/from.k, e);
        this.x = this.w/2 - this.k*(c0[0]+(c1[0]-c0[0])*e);
        this.y = this.h/2 - this.k*(c0[1]+(c1[1]-c0[1])*e);
        this.draw(); if (t<1 && !this.dead) this.anim = requestAnimationFrame(step);
      };
      this.anim = requestAnimationFrame(step);
    }
    clamp() {
      const min = this.w/D.W*0.9;
      this.k = Math.max(min, Math.min(this.k, 60));
      const cx = Math.max(0, Math.min(D.W, (this.w/2-this.x)/this.k)), cy = Math.max(0, Math.min(D.H, (this.h/2-this.y)/this.k));
      this.x = this.w/2 - cx*this.k; this.y = this.h/2 - cy*this.k;
    }
    zoom(f, px = this.w/2, py = this.h/2) {
      cancelAnimationFrame(this.anim);
      const k0 = this.k; this.k = Math.max(this.w/D.W*0.9, Math.min(this.k*f, 60));
      this.x = px - (px-this.x)*this.k/k0; this.y = py - (py-this.y)*this.k/k0;
      this.clamp(); this.draw();
    }
    // colors: {code: 'good'|'bad'|'mark'|'l1'..'l3'}
    set(code, color) {
      if (color) { this.fill[code] = color; this.since[code] = performance.now(); }
      else delete this.fill[code];
      this.draw();
    }
    ripple(x, y, color) { this.ripples.push({x, y, color, t: performance.now()}); this.draw(); }
    rippleAt(c, color) { this.ripple(c.p[0], c.p[1], color); }
    draw() { if (!this.raf) this.raf = requestAnimationFrame(t => { this.raf = 0; this.render(t); }); }
    isSmall(c) { return Math.sqrt(c.area)*this.k < 7; }
    render(now) {
      if (this.dead || !this.w) return;
      const g = this.ctx, d = this.dpr, k = this.k;
      const css = getComputedStyle(this.el), col = n => css.getPropertyValue('--map-'+n).trim();
      const C = {sea:col('sea'), land:col('land'), line:col('line'), good:col('good'), bad:col('bad'), mark:col('mark'), other:col('other'), l1:col('l1'), l2:col('l2'), l3:col('l3')};
      let busy = false;
      g.setTransform(d,0,0,d,0,0); g.clearRect(0,0,this.w,this.h);
      g.setTransform(d*k,0,0,d*k,d*this.x,d*this.y);
      g.fillStyle = C.sea; g.fill(sphere);
      g.lineJoin = 'round'; g.lineWidth = 0.7/k; g.strokeStyle = C.line;
      g.fillStyle = C.other; g.fill(other); g.stroke(other);
      const paint = c => {
        const f = this.fill[c.code]; if (!f) return [C.land, 1];
        const t = Math.min((now - this.since[c.code])/450, 1); if (t<1) busy = true;
        return [C[f], t];
      };
      for (const {c, path} of shapes) {
        if (!path) continue;
        const [color, t] = paint(c);
        g.fillStyle = C.land; g.fill(path);
        if (color !== C.land) { g.globalAlpha = t; g.fillStyle = color; g.fill(path); g.globalAlpha = 1; }
        g.stroke(path);
      }
      const pulse = this.pulse && shapes.find(s => s.c.code === this.pulse);
      if (pulse) {
        busy = true; const a = (Math.sin(now/220)+1)/2;
        if (pulse.path) {
          g.globalAlpha = .55 + .45*a; g.fillStyle = C.mark; g.fill(pulse.path); g.globalAlpha = 1;
          g.lineWidth = 2/k; g.strokeStyle = C.mark; g.stroke(pulse.path);
        }
      }
      g.setTransform(d,0,0,d,0,0);
      // Punkte für winzige Länder
      for (const {c} of shapes) {
        if (!this.isSmall(c)) continue;
        const x = c.p[0]*k+this.x, y = c.p[1]*k+this.y;
        if (x<-10 || y<-10 || x>this.w+10 || y>this.h+10) continue;
        const [color] = paint(c), marked = !!this.fill[c.code];
        g.beginPath(); g.arc(x, y, marked ? 4.5 : this.k < this.w/D.W*2 ? 1.8 : 3, 0, 7);
        g.fillStyle = color; g.fill(); g.lineWidth = 1; g.strokeStyle = C.line; g.stroke();
      }
      if (pulse && Math.sqrt(pulse.c.area)*k < 40) {
        const x = pulse.c.p[0]*k+this.x, y = pulse.c.p[1]*k+this.y, t = (now%1200)/1200;
        g.beginPath(); g.arc(x, y, 8+t*24, 0, 7); g.strokeStyle = C.mark; g.lineWidth = 3*(1-t)+.5; g.stroke();
      }
      this.ripples = this.ripples.filter(r => now - r.t < 900);
      for (const r of this.ripples) {
        busy = true; const t = Math.max(0,(now-r.t)/900);
        for (const off of [0,.25]) {
          const u = t-off; if (u<0) continue;
          g.beginPath(); g.arc(r.x*k+this.x, r.y*k+this.y, 4+u*46, 0, 7);
          g.globalAlpha = Math.max(0,1-u); g.strokeStyle = C[r.color]; g.lineWidth = 2.5; g.stroke(); g.globalAlpha = 1;
        }
      }
      if (this.label) {
        const {c, text} = this.label, x = c.p[0]*k+this.x, y = c.p[1]*k+this.y - 14;
        g.font = '600 13px system-ui, sans-serif';
        const w = g.measureText(text).width + 16, bx = Math.max(4, Math.min(this.w-w-4, x-w/2)), by = Math.max(4, y-22);
        g.fillStyle = 'rgba(8,15,30,.9)'; g.beginPath(); g.roundRect(bx, by, w, 24, 8); g.fill();
        g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(text, bx+8, by+12.5);
      }
      if (busy) this.draw();
    }
    // Welches Land liegt unter dem Finger? target wird bei winzigen Ländern bevorzugt
    hit(sx, sy, target) {
      const dist = c => Math.hypot(c.p[0]*this.k+this.x-sx, c.p[1]*this.k+this.y-sy);
      const inside = (path, x, y) => this.ctx.isPointInPath(path, (x-this.x)/this.k*1, (y-this.y)/this.k*1);
      this.ctx.setTransform(1,0,0,1,0,0);
      const at = (x,y) => shapes.find(s => s.path && inside(s.path, x, y))?.c;
      if (target) {
        if (this.isSmall(target) && dist(target) < 24) return target;
        // kleine Länder: knapp daneben zählt auch
        if (Math.sqrt(target.area)*this.k < 40) {
          const s = shapes.find(s => s.c === target);
          if (s.path) for (let a=0;a<8;a++) if (inside(s.path, sx+9*Math.cos(a*Math.PI/4), sy+9*Math.sin(a*Math.PI/4))) return target;
        }
      }
      const small = shapes.map(s=>s.c).filter(c => this.isSmall(c)).sort((a,b)=>dist(a)-dist(b))[0];
      if (small && dist(small) < 9) return small;
      return at(sx,sy) || (small && dist(small) < 22 ? small : null);
    }
    bind() {
      const cv = this.cv, pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX-r.left, e.clientY-r.top]; };
      let moved = 0, start = null, multi = false;
      cv.addEventListener('pointerdown', e => {
        cancelAnimationFrame(this.anim);
        try { cv.setPointerCapture(e.pointerId); } catch {}
        this.pts.set(e.pointerId, pos(e));
        if (this.pts.size === 1) { moved = 0; multi = false; start = pos(e); } else multi = true;
      });
      cv.addEventListener('pointermove', e => {
        const old = this.pts.get(e.pointerId); if (!old) return;
        const p = pos(e);
        if (this.pts.size === 1) {
          moved = Math.max(moved, Math.hypot(p[0]-start[0], p[1]-start[1]));
          if (moved > 8) { this.x += p[0]-old[0]; this.y += p[1]-old[1]; this.clamp(); this.draw(); }
          this.pts.set(e.pointerId, p);
        } else {
          const two = () => [...this.pts.values()].slice(0,2);
          const [a,b] = two(); this.pts.set(e.pointerId, p); const [c,d] = two();
          const m0 = [(a[0]+b[0])/2,(a[1]+b[1])/2], m1 = [(c[0]+d[0])/2,(c[1]+d[1])/2];
          this.x += m1[0]-m0[0]; this.y += m1[1]-m0[1];
          this.zoom(Math.hypot(c[0]-d[0],c[1]-d[1]) / (Math.hypot(a[0]-b[0],a[1]-b[1]) || 1), ...m1);
        }
      });
      const up = e => {
        if (!this.pts.delete(e.pointerId)) return;
        if (e.type === 'pointerup' && !this.pts.size && !multi && moved <= 8) this.onTap?.(...pos(e));
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY*0.0015), ...pos(e)); }, {passive:false});
    }
  };
})();
