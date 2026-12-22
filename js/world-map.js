/* ==================================================================
   WORLD MAP — used by alumni.html and by the editor
   const map = WorldMap(box, { onDot(person, button), onPick(lat, lng), onMove() });
   map.setPoints([{ lat, lng, label, ... }]);
   ================================================================== */
window.WorldMap = function(box, opt = {}){
  const M = window.WORLD_MAP, R = M.w / (2 * Math.PI), rad = Math.PI / 180, MAX = 24, GAP = opt.gap || 11;
  const project = (lat, lng) => [(+lng + 180) / 360 * M.w, -R * 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * Math.max(-85, Math.min(85, +lat)) * rad)) - M.y0];
  const unproject = (x, y) => [(Math.atan(Math.exp(-(y + M.y0) / (R * 1.25))) - Math.PI / 4) / .4 / rad, x / M.w * 360 - 180];

  const clip = 'wm' + Math.random().toString(36).slice(2, 8);
  box.classList.add('wm');
  box.innerHTML = `<svg aria-hidden="true"><defs><clipPath id="${clip}"><rect width="${M.w}" height="${M.h}"/></clipPath></defs><g clip-path="url(#${clip})"><path class="wm-land" d="${M.land}"/><path class="wm-borders" d="${M.borders}"/></g></svg>
    <div class="wm-dots"></div>
    <div class="wm-zoom"><button type="button" aria-label="Zoom in">+</button><button type="button" aria-label="Zoom out">−</button></div>`;
  const g = box.querySelector('g'), layer = box.querySelector('.wm-dots'), [zin, zout] = box.querySelectorAll('.wm-zoom button');
  let pts = [], z = 1, cx = M.w / 2, cy = M.h / 2, W = 1, H = 1, base = 1;

  /* Dots that would land on each other are nudged apart, so everyone stays reachable. */
  function spread(P){
    P.forEach((p, i) => { p.x = p.ox + Math.cos(i * 2.4) * .01 * (i + 1); p.y = p.oy + Math.sin(i * 2.4) * .01 * (i + 1); });
    for(let n = 0; n < 200; n++){
      let moved = false;
      for(let i = 0; i < P.length; i++) for(let j = i + 1; j < P.length; j++){
        const a = P[i], b = P[j]; let dx = b.x - a.x; if(dx > GAP || dx < -GAP) continue;
        let dy = b.y - a.y; const d = Math.hypot(dx, dy) || .001;
        if(d >= GAP - .3) continue;
        const k = (GAP - d) / d / 2; dx *= k; dy *= k;
        a.x -= dx; a.y -= dy; b.x += dx; b.y += dy; moved = true;
      }
      if(!moved) break;
    }
  }
  function draw(){
    const s = base * z, vw = W / s, vh = H / s;
    cx = vw >= M.w ? M.w / 2 : Math.max(vw / 2, Math.min(M.w - vw / 2, cx));
    cy = vh >= M.h ? M.h / 2 : Math.max(vh / 2, Math.min(M.h - vh / 2, cy));
    const tx = W / 2 - cx * s, ty = H / 2 - cy * s;
    g.setAttribute('transform', `translate(${tx} ${ty}) scale(${s})`);
    pts.forEach(p => { p.ox = p.mx * s + tx; p.oy = p.my * s + ty; });
    spread(pts);
    pts.forEach(p => { p.el.style.transform = `translate(${p.x}px,${p.y}px)`; p.el.style.visibility = (p.x < 0 || p.y < 0 || p.x > W || p.y > H) ? 'hidden' : ''; });
    box.classList.toggle('zoomed', z > 1.01);
    zout.disabled = z <= 1.01; zin.disabled = z >= MAX - .01;
    if(opt.onMove) opt.onMove();
  }
  function size(){ W = box.clientWidth || 1; H = box.clientHeight || 1; base = Math.min(W / M.w, H / M.h); draw(); }
  /* zoom about a point on screen, so what is under the pointer stays there */
  function zoomAt(f, px = W / 2, py = H / 2){
    const s0 = base * z, n = Math.max(1, Math.min(MAX, z * f)), s1 = base * n;
    cx += (px - W / 2) * (1 / s0 - 1 / s1); cy += (py - H / 2) * (1 / s0 - 1 / s1); z = n; draw();
  }
  zin.onclick = () => zoomAt(1.8); zout.onclick = () => zoomAt(1 / 1.8);
  box.addEventListener('wheel', e => { if(!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = box.getBoundingClientRect(); zoomAt(Math.exp(-e.deltaY * .01), e.clientX - r.left, e.clientY - r.top); }, { passive:false });

  /* drag, pinch and click */
  const down = new Map(); let travel = 0, pinch = 0;
  box.addEventListener('pointerdown', e => { if(e.target.closest('button,a,.wm-skip')) return; if(!down.size) travel = 0; down.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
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
      /* a finger rarely lands exactly on a small dot: take the nearest one */
      const px = e.clientX - r.left, py = e.clientY - r.top;
      const hit = opt.onDot && pts.map(p => [Math.hypot(p.x - px, p.y - py), p.el]).sort((m, n) => m[0] - n[0])[0];
      if(hit && hit[0] < 20){ hit[1].click(); return; }
      const [lat, lng] = unproject(cx + (e.clientX - r.left - W / 2) / s, cy + (e.clientY - r.top - H / 2) / s);
      if(opt.onPick) opt.onPick(Math.round(lat * 100) / 100, Math.round(lng * 100) / 100);
    }
  };
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  new ResizeObserver(size).observe(box);

  function setPoints(list){
    layer.innerHTML = '';
    pts = list.filter(p => isFinite(p.lat) && isFinite(p.lng)).map(p => {
      const [mx, my] = project(p.lat, p.lng), el = document.createElement('button');
      el.type = 'button'; el.className = 'wm-dot'; el.setAttribute('aria-label', p.label || 'Location');
      layer.append(el); if(opt.onDot) opt.onDot(p, el);
      return { mx, my, el };
    });
    size();
  }
  function focus(lat, lng, zoom){ [cx, cy] = project(lat, lng); z = zoom; draw(); }
  size();
  return { setPoints, focus };
};
