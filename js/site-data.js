/* ==================================================================
   SITE DATA — shared by every page
   SITE.load('gallery')   content from Firebase, or the .json file if
                          Firebase is not set up / cannot be reached
   Photos uploaded in the editor live in Firebase and are written as
   "db:<id>". Any <img data-db="<id>"> is filled in when it comes near
   the screen (add data-thumb for the small version).
   ================================================================== */
window.SITE = (() => {
  const cfg = window.FIREBASE_CONFIG || {};
  const db = String(cfg.databaseURL || '').trim().replace(/\/+$/, '');
  const ready = !!(db && String(cfg.apiKey || '').trim());
  const FILES = { gallery:'gallery.json', committee:'committee.json', contacts:'contacts.json', hall:'hall_of_fame.json', alumni:'alumni.json' };

  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const url = u => { u = String(u || '').trim(); if(!u) return ''; if(!/^https?:\/\//i.test(u)) u = 'https://' + u; return /^https?:\/\/[^\s"<>]+$/i.test(u) ? u : ''; };
  const mail = e => { e = String(e || '').trim(); return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e) ? e : ''; };
  /* "Md Alamgir Kabir" -> "AK" */
  function initials(name){
    const skip = /^(md\.?|mohd\.?|mohammad|mohammed|muhammad|mohamed|dr\.?|mr\.?|ms\.?|mrs\.?|prof\.?)$/i;
    let w = String(name || '').replace(/\(.*?\)/g, ' ').trim().split(/\s+/).filter(Boolean);
    const core = w.filter(x => !skip.test(x));
    if(core.length) w = core;
    if(!w.length) return '?';
    return (Array.from(w[0])[0] + (w.length > 1 ? Array.from(w[w.length - 1])[0] : '')).toUpperCase();
  }

  async function fromFile(name){
    const r = await fetch(FILES[name] + '?v=' + Date.now(), { cache:'no-store' });
    return r.ok ? r.json() : null;
  }
  async function load(name){
    if(ready){
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
      try{
        const r = await fetch(`${db}/content/${name}.json`, { signal: stop.signal });
        if(!r.ok) throw new Error('HTTP ' + r.status);
        const d = await r.json();
        if(d) return d;                       // null = nothing published yet
      }catch(e){ console.warn('Firebase could not be read, using ' + FILES[name], e); }
      finally{ clearTimeout(timer); }
    }
    return fromFile(name);
  }

  /* ---------- photos ---------- */
  const isDb = src => /^db:[\w-]+$/.test(src || '');
  const memory = new Map();
  /* a photo never changes once uploaded, so keep it in the browser and save on downloads */
  async function fetchPhoto(id, thumb){
    const address = `${db}/${thumb ? 'thumbs' : 'photos'}/${id}.json`;
    let store = null;
    try{ store = await caches.open('bsauu-photos'); const hit = await store.match(address); if(hit) return await hit.json(); }catch(e){}
    const r = await fetch(address);
    if(!r.ok) throw new Error('photo ' + r.status);
    const copy = r.clone(), data = await r.json();
    if(typeof data !== 'string' || !data.startsWith('data:image/')) throw new Error('photo missing');
    if(store) store.put(address, copy).catch(() => {});
    return data;
  }
  function photo(src, thumb){
    if(!isDb(src)) return Promise.resolve(src);
    const key = src + (thumb ? '#t' : '');
    if(!memory.has(key)){
      const p = fetchPhoto(src.slice(3), thumb);
      p.catch(() => memory.delete(key));
      memory.set(key, p);
    }
    return memory.get(key);
  }
  /* put a photo into an existing <img>; ignores answers that arrive too late */
  function setImg(img, src, thumb){
    img._want = src;
    if(!isDb(src)){ img.src = src; return; }
    photo(src, thumb).then(d => { if(img._want === src) img.src = d; },
                           () => { if(img._want === src) img.dispatchEvent(new Event('error')); });
  }
  /* the src="..." part of an <img> written in a template */
  const srcAttr = (src, thumb) => isDb(src) ? `data-db="${src.slice(3)}"${thumb ? ' data-thumb' : ''}` : `src="${esc(src)}"`;

  const near = new IntersectionObserver(es => es.forEach(e => {
    if(!e.isIntersecting) return;
    near.unobserve(e.target);
    setImg(e.target, 'db:' + e.target.dataset.db, e.target.hasAttribute('data-thumb'));
  }), { rootMargin:'300px' });
  const scan = n => { if(n.nodeType !== 1) return; if(n.matches('img[data-db]')) near.observe(n); n.querySelectorAll('img[data-db]').forEach(i => near.observe(i)); };
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(scan))).observe(document.documentElement, { childList:true, subtree:true });

  return { ready, db, apiKey: String(cfg.apiKey || '').trim(), load, fromFile, photo, setImg, srcAttr, isDb, esc, url, mail, initials };
})();
