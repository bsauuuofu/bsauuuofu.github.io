/* ==================================================================
   SITE DATA — shared by every page
   SITE.load('gallery')   the text of one section, from Firebase
   Photos live in Google Drive and are written as "gd:<file id>".
   ================================================================== */
window.SITE = (() => {
  const cfg = window.FIREBASE_CONFIG || {};
  const db = String(cfg.databaseURL || '').trim().replace(/\/+$/, '');
  const ready = !!(db && String(cfg.apiKey || '').trim());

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

  /* Older events have "Date: / Venue: / Time:" lines typed into the description. Move them to their own fields. */
  function eventInfo(a){
    const f = { date:a.season || '', time:a.time || '', venue:a.venue || '', location:a.location || '' }, rest = [];
    String(a.blurb || '').split(/\r?\n/).forEach(line => {
      const m = line.match(/^[^\p{L}\p{N}]*(date|time|venue|location)\s*:\s*(.+)$/iu), k = m && m[1].toLowerCase();
      if(!m) return rest.push(line.trimEnd());
      const v = m[2].trim().replace(/[;,]+$/, '');
      if(!f[k]) f[k] = v;
      else if(k !== 'date' && f[k] !== v) rest.push(line.trimEnd());       // never drop something that says more
    });
    f.about = rest.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return f;
  }

  async function load(name){
    if(!ready) return null;
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 15000);
    try{
      const r = await fetch(`${db}/content/${name}.json`, { signal: stop.signal });
      if(!r.ok) throw new Error('Firebase answered ' + r.status);
      return await r.json();                  // null = nothing published yet
    }finally{ clearTimeout(timer); }
  }

  /* ---------- photos in Google Drive ---------- */
  const driveURL = String(cfg.driveScriptURL || '').trim();
  const driveReady = /^https:\/\/script\.google\.com\/.+\/exec$/.test(driveURL);
  const isDrive = src => /^gd:[\w-]+$/.test(src || '');
  const main  = (id, w) => `https://lh3.googleusercontent.com/d/${id}=w${w}`;
  const spare = (id, w) => `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`;     // second address for the same photo
  /* the src="..." part of an <img> written in a template; w = width wanted, in pixels */
  const srcAttr = (src, w = 1600) => isDrive(src)
    ? `referrerpolicy="no-referrer" data-gd="${src.slice(3)}" data-w="${w}" src="${main(src.slice(3), w)}"` : `src="${esc(src)}"`;
  /* if the first address fails, try the second before anyone hears about it */
  window.addEventListener('error', e => {
    const t = e.target;
    if(!(t instanceof HTMLImageElement) || !t.dataset.gd) return;
    const id = t.dataset.gd; delete t.dataset.gd;
    e.stopImmediatePropagation(); t.src = spare(id, t.dataset.w);
  }, true);
  /* put a photo into an existing <img>; ignores answers that arrive too late */
  function setImg(img, src, w = 1600){
    img._want = src;
    if(!isDrive(src)){ img.src = src; return; }
    const id = src.slice(3), test = new Image(); let second = false;
    test.referrerPolicy = img.referrerPolicy = 'no-referrer';
    test.onload = () => { if(img._want === src) img.src = test.src; };
    test.onerror = () => { if(!second){ second = true; test.src = spare(id, w); } else if(img._want === src) img.dispatchEvent(new Event('error')); };
    test.src = main(id, w);
  }

  return { eventInfo, ready, db, driveURL, driveReady, apiKey: String(cfg.apiKey || '').trim(), load, setImg, srcAttr, isDrive, esc, url, mail, initials };
})();
