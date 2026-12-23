/* ==================================================================
   WORLD MAP — used by alumni.html and by the editor
   const map = WorldMap(box, { onPin(pin), onGroups(), onPick(lat, lng), onMove() });
   map.setPoints([{ lat, lng, label, ... }]);
   Pins that would sit on top of each other become one pin with a number.
   pin.people lists who is in it, and changes as the map is zoomed.
   ================================================================== */
window.WorldMap = function(box, opt = {}){
  const M = window.WORLD_MAP, R = M.w / (2 * Math.PI), rad = Math.PI / 180, MAX = 24, NEAR = 32, CITY = 5, METRO = M.w / 360 * 1.2;   // METRO: places this close (about 80 miles) count as one city
  const project = (lat, lng) => [(+lng + 180) / 360 * M.w, -R * 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * Math.max(-85, Math.min(85, +lat)) * rad)) - M.y0];
  const unproject = (x, y) => [(Math.atan(Math.exp(-(y + M.y0) / (R * 1.25))) - Math.PI / 4) / .4 / rad, x / M.w * 360 - 180];

  const clip = 'wm' + Math.random().toString(36).slice(2, 8);
  box.classList.add('wm');
  box.innerHTML = `<svg aria-hidden="true"><defs><clipPath id="${clip}"><rect width="${M.w}" height="${M.h}"/></clipPath></defs><g clip-path="url(#${clip})"><path class="wm-land" d="${M.land}"/><path class="wm-borders" d="${M.borders}"/></g></svg>
    <div class="wm-dots"></div>
    <div class="wm-zoom"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button></div>`;
  const g = box.querySelector('g'), layer = box.querySelector('.wm-dots'), [zin, zout] = box.querySelectorAll('.wm-zoom button');
  let spots = [], grouped = 0, flight = 0, z = 1, cx = M.w / 2, cy = M.h / 2, W = 1, H = 1, base = 1;

  /* One spot per place. The busiest places keep their pin and take in every place closer than NEAR pixels. */
  function group(s){
    if(s === grouped) return; grouped = s;
    const kept = [];
    for(const a of spots){
      const home = kept.find(b => Math.hypot(a.mx - b.mx, a.my - b.my) * s < NEAR);
      if(home) home.now.push(...a.people); else { a.now = [...a.people]; kept.push(a); }
      a.kept = !home;
    }
    for(const a of spots){
      const el = a.el; el.hidden = !a.kept; if(!a.kept){ el.people = []; continue; }
      const n = a.now.length; el.people = a.now;
      el.classList.toggle('many', n > 1); el.firstChild.innerHTML = n > 1 ? `<b>${n}</b>` : '';
      el.setAttribute('aria-label', n > 1 ? `${n} people ${new Set(a.now.map(p => p.place)).size > 1 ? 'near' : 'in'} ${a.people[0].place || 'this place'}` : a.now[0].label || 'Location');
    }
    if(opt.onGroups) opt.onGroups();
  }
  function draw(){
    const s = base * z, vw = W / s, vh = H / s;
    cx = vw >= M.w ? M.w / 2 : Math.max(vw / 2, Math.min(M.w - vw / 2, cx));
    cy = vh >= M.h ? M.h / 2 : Math.max(vh / 2, Math.min(M.h - vh / 2, cy));
    const tx = W / 2 - cx * s, ty = H / 2 - cy * s;
    g.setAttribute('transform', `translate(${tx} ${ty}) scale(${s})`);
    group(s);
    spots.forEach(p => { p.x = p.mx * s + tx; p.y = p.my * s + ty; p.el.style.transform = `translate(${p.x}px,${p.y}px)`; p.el.style.visibility = (!p.kept || p.x < 0 || p.y < 0 || p.x > W || p.y > H + 30) ? 'hidden' : ''; });
    box.classList.toggle('zoomed', z > 1.01);
    zout.disabled = z <= 1.01; zin.disabled = z >= MAX - .01;
    if(opt.onMove) opt.onMove();
  }
  function size(){ W = box.clientWidth || 1; H = box.clientHeight || 1; base = Math.min(W / M.w, H / M.h); draw(); }
  /* glide to a place; low: how far down the box it ends up, which leaves room for a card above it */
  function stop(){ cancelAnimationFrame(flight); flight = 0; }
  function fly(mx, my, to, low, done){
    stop(); to = Math.max(1, Math.min(MAX, to));
    const z0 = z, x0 = cx, y0 = cy, ty = my - (low - .5) * H / (base * to), t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 600;
    const step = t => {
      const u = Math.max(0, Math.min(1, (t - t0) / ms)), k = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
      z = z0 * (to / z0) ** k;
      const m = Math.abs(to - z0) < .01 ? k : (1 / z0 - 1 / z) / (1 / z0 - 1 / to);          // keeps the target steady while zooming
      cx = x0 + (mx - x0) * m; cy = y0 + (ty - y0) * m; if(u === 1){ z = to; cx = mx; cy = ty; }
      flight = u < 1 ? requestAnimationFrame(step) : 0; draw();
      if(u === 1 && done) done();
    };
    flight = requestAnimationFrame(step);
  }
  /* zoom about a point on screen, so what is under the pointer stays there */
  function zoomAt(f, px = W / 2, py = H / 2){
    stop();
    const s0 = base * z, n = Math.max(1, Math.min(MAX, z * f)), s1 = base * n;
    cx += (px - W / 2) * (1 / s0 - 1 / s1); cy += (py - H / 2) * (1 / s0 - 1 / s1); z = n; draw();
  }
  zin.onclick = () => zoomAt(1.8); zout.onclick = () => zoomAt(1 / 1.8);
  box.addEventListener('wheel', e => { if(!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = box.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * .01), e.clientX - r.left, e.clientY - r.top); }, { passive:false });

  /* drag, pinch and click */
  const down = new Map(); let travel = 0, pinch = 0;
  box.addEventListener('pointerdown', e => { if(e.target.closest('button,a,.wm-skip')) return; stop(); if(!down.size) travel = 0; down.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
  window.addEventListener('pointermove', e => {
    const p = down.get(e.pointerId); if(!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; down.set(e.pointerId, [e.clientX, e.clientY]);
    travel += Math.abs(dx) + Math.abs(dy);
    if(down.size === 1){ if(z > 1.01){ cx -= dx / (base * z); cy -= dy / (base * z); draw(); } return; }
    const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = box.getBoundingClientRect();
    if(pinch) zoomAt(d / pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top);
    pinch = d;
  });
  const up = e => {
    if(!down.delete(e.pointerId)) return; pinch = 0;
    if(e.type === 'pointerup' && !down.size && travel < 6){
      const r = box.getBoundingClientRect(), s = base * z;
      /* a finger rarely lands exactly on a small pin: take the nearest one */
      const px = e.clientX - r.left, py = e.clientY - r.top;
      const hit = opt.onPin && spots.filter(p => p.kept).map(p => [Math.hypot(p.x - px, p.y - 14 - py), p.el]).sort((m, n) => m[0] - n[0])[0];
      if(hit && hit[0] < 26){ hit[1].click(); return; }
      const [lat, lng] = unproject(cx + (e.clientX - r.left - W / 2) / s, cy + (e.clientY - r.top - H / 2) / s);
      if(opt.onPick) opt.onPick(Math.round(lat * 100) / 100, Math.round(lng * 100) / 100);
    }
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  new ResizeObserver(size).observe(box);
  box.addEventListener('scroll', () => { box.scrollLeft = box.scrollTop = 0; });   // off-screen pins must never scroll the map inside its box

  function setPoints(list){
    stop(); layer.innerHTML = ''; grouped = 0;
    const at = new Map();
    list.filter(p => p.lat != null && p.lng != null && isFinite(p.lat) && isFinite(p.lng)).forEach(p => {
      const key = (+p.lat).toFixed(2) + ',' + (+p.lng).toFixed(2);
      if(!at.has(key)){ const [mx, my] = project(p.lat, p.lng); at.set(key, { mx, my, people:[] }); }
      at.get(key).people.push(p);
    });
    spots = [...at.values()].sort((a, b) => b.people.length - a.people.length);
    spots.forEach(a => {
      const el = a.el = document.createElement('button');
      el.type = 'button'; el.className = 'wm-pin'; el.innerHTML = '<span></span>'; el.people = [];
      layer.append(el); if(opt.onPin) opt.onPin(el);
    });
    size();
  }
  const pinOf = p => (spots.find(a => a.kept && a.now.includes(p)) || {}).el;
  /* zoom in on the people of one pin: on their city, or far enough to tell their cities apart */
  function enter(people, done){
    const q = people.map(p => project(p.lat, p.lng)), xs = q.map(a => a[0]), ys = q.map(a => a[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const span = Math.hypot(x1 - x0, y1 - y0);
    if(span < METRO) fly((x0 + x1) / 2, (y0 + y1) / 2, Math.min(Math.max(z, CITY), NEAR * .9 / Math.max(span * base, .001)), innerWidth <= 640 ? .4 : .74, done);
    else fly((x0 + x1) / 2, (y0 + y1) / 2, Math.min(12, W * .6 / Math.max(x1 - x0, .01) / base, H * .55 / Math.max(y1 - y0, .01) / base), .55, done);
  }
  function focus(lat, lng, zoom){ stop(); [cx, cy] = project(lat, lng); z = zoom; draw(); }
  size();
  return { setPoints, focus, enter, pinOf, flying: () => !!flight };
};
