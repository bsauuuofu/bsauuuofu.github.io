/* ==================================================================
   THE GALLERY — a museum hall. Each event is one framed exhibit.
   Albums come from Firebase, photos from Google Drive; both are
   edited in admin.html.
     walk      arrows, arrow keys, drag, swipe, or the pictures below
     hover     moving across a frame flips through its photos
     click     opens the photo full screen
   ================================================================== */
const escHTML = SITE.esc;
const hall = document.getElementById('hall'), track = document.getElementById('track'), guide = document.getElementById('guide');
const prev = document.getElementById('goPrev'), next = document.getElementById('goNext');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let GALLERY = [], stops = [], now = 0;

const pad = n => String(n).padStart(2, '0');
const photosText = n => n ? `${n} photo${n === 1 ? '' : 's'}` : 'Photos coming soon';

const fact = (icon, name, text) => text ? `<li><i class="${icon}" aria-hidden="true"></i><span class="sr">${name}: </span><span>${escHTML(text)}</span></li>` : '';

/* the other photos of the event, small; the last one says how many more there are */
const ROOM = matchMedia('(max-width:760px)').matches ? 5 : 8;
function thumbs(a){
  const rest = a.images.map((src, k) => [src, k]).filter(([, k]) => k !== a.coverIndex), extra = rest.length - ROOM;
  return !rest.length ? (a.images.length ? '' : '<p class="soon">Photos coming soon</p>') : `<div class="minis">${rest.slice(0, ROOM).map(([src, k], n) =>
    `<button type="button" class="mini" data-k="${k}" aria-label="Open photo ${k + 1} of ${a.images.length}"><img ${SITE.srcAttr(src, 240)} alt="" loading="lazy" decoding="async" draggable="false">${extra > 0 && n === ROOM - 1 ? `<span>+${extra + 1}</span>` : ''}</button>`).join('')}</div>`;
}

function buildHall(list){
  GALLERY = list;
  const total = list.reduce((n, a) => n + a.images.length, 0);
  document.getElementById('introCount').textContent = list.length
    ? `${list.length} event${list.length === 1 ? '' : 's'} and ${total} photos are on the wall.` : 'The first event will hang here soon.';
  list.forEach((a, i) => {
    const ex = document.createElement('section');
    ex.className = 'ex'; ex.setAttribute('aria-label', `${i + 1} of ${list.length}: ${a.title}`);
    ex.innerHTML = `
      <div class="hang">
        <span class="beam" aria-hidden="true"></span><span class="lamp" aria-hidden="true"></span>
        <button class="frame-btn" type="button" aria-label="Open ${escHTML(a.title)}, ${photosText(a.images.length)}">
          <img class="art-img" ${a.coverGuess ? SITE.srcAttr(a.coverGuess, 1000) : ''} alt="${escHTML(a.title)}" draggable="false" loading="${i < 3 ? 'eager' : 'lazy'}" decoding="async">
          ${a.images.length > 1 ? `<span class="ticks" aria-hidden="true">${a.images.map((_, k) => `<i${k === a.coverIndex ? ' class="on"' : ''}></i>`).join('')}</span>` : ''}
        </button>
      </div>
      <div class="label">
        <h2>${escHTML(a.title)}</h2>
        <div class="info${a.about ? ' two' : ''}">
          ${a.about ? `<div class="about"><p>${escHTML(a.about)}</p><button class="more" type="button" hidden>Read more</button></div>` : ''}
          <ul class="facts">${fact('far fa-calendar', 'Date', a.date)}${fact('far fa-clock', 'Time', a.time)}${fact('fas fa-location-dot', 'Venue', [a.venue, a.location].filter(Boolean).join('\n'))}</ul>
        </div>
        ${thumbs(a)}
      </div>`;
    track.append(ex);
    hangPicture(ex, a, i);

    const g = document.createElement('button');
    g.type = 'button'; g.className = 'g-stop';
    g.title = a.title;
    g.innerHTML = `<span class="g-pic">${a.coverGuess ? `<img ${SITE.srcAttr(a.coverGuess, 200)} alt="" loading="lazy" decoding="async">` : ''}</span><span class="g-name">${escHTML(a.title)}</span>`;
    g.addEventListener('click', () => { walkTo(i + 1); window.scrollTo({ top:0, behavior: calm ? 'auto' : 'smooth' }); });
    guide.append(g);
  });
  stops = [...track.children];
  document.getElementById('guideBox').hidden = !list.length;
  measure(); if(document.fonts) document.fonts.ready.then(measure);
  look();
}

/* one frame: takes the shape of its cover, and flips through the album under the mouse */
function hangPicture(ex, a, i){
  const btn = ex.querySelector('.frame-btn'), img = ex.querySelector('.art-img'), hang = ex.querySelector('.hang'), ticks = [...ex.querySelectorAll('.ticks i')];
  let shown = a.coverIndex, ready = null;
  /* the frame always takes the exact shape of the picture inside it */
  const shape = el => { if(el.naturalWidth) ex.style.setProperty('--r', (el.naturalWidth / el.naturalHeight).toFixed(4)); };
  if(img.complete) shape(img); img.addEventListener('load', () => { if(shown === a.coverIndex) shape(img); });
  const about = ex.querySelector('.about'), more = ex.querySelector('.more');
  if(more){
    const p = about.querySelector('p');
    new ResizeObserver(() => { if(!about.classList.contains('open')) { const h = p.scrollHeight <= p.clientHeight + 2; if(h !== more.hidden){ more.hidden = h; requestAnimationFrame(measure); } } }).observe(p);
    more.addEventListener('click', () => { if(!moved) more.textContent = about.classList.toggle('open') ? 'Show less' : 'Read more'; });
  }

  /* the other photos are only fetched when someone shows interest */
  const load = () => ready || (ready = a.images.map((src, k) => {
    if(k === a.coverIndex) return img;
    const el = new Image(); el.alt = ''; el.className = 'art-img'; el.draggable = false; el.hidden = true;
    el.onload = () => { el.dataset.ok = '1'; if(k === shown) flip(k, true); };
    SITE.setImg(el, src, 1000); btn.prepend(el); return el;
  }));
  function flip(k, force){
    if(k === shown && !force) return;
    shown = k; ticks.forEach((t, n) => t.classList.toggle('on', n === k));
    if(ready[k] !== img && !ready[k].dataset.ok) return;            // still loading: keep the current one up
    ready.forEach((el, n) => el.hidden = n !== k); shape(ready[k]);
  }
  if(a.images.length > 1){
    /* the frame changes shape while flipping, so the mouse is measured against the frame as it was on arrival */
    let r = null;
    btn.addEventListener('pointerenter', e => { if(e.pointerType === 'mouse' && !r && ex.classList.contains('lit')){ r = btn.getBoundingClientRect(); hang.classList.add('live'); load(); } });
    hang.addEventListener('pointermove', e => {
      if(e.pointerType !== 'mouse' || dragging || !r) return;
      flip(Math.max(0, Math.min(a.images.length - 1, Math.floor((e.clientX - r.left) / r.width * a.images.length))));
    });
    hang.addEventListener('pointerleave', () => { r = null; hang.classList.remove('live'); if(ready) flip(a.coverIndex, true); });
  }
  const open = () => { if(a.images.length) openLightbox(i, shown); };
  /* a dimmed picture steps forward first; the one in front opens */
  hang.addEventListener('click', e => {
    if(moved || (!btn.contains(e.target) && !hang.classList.contains('live'))) return;
    if(ex.classList.contains('lit')) open(); else walkTo(i + 1);
  });
  btn.addEventListener('focus', () => { if(btn.matches(':focus-visible')) walkTo(i + 1); });
/* small photos: pointing shows one in the frame, clicking opens it full screen */
  ex.querySelectorAll('.mini').forEach(m => {
    const k = +m.dataset.k;
    m.addEventListener('pointerenter', e => { if(e.pointerType === 'mouse' && ex.classList.contains('lit')){ load(); flip(k); } });
    m.addEventListener('pointerleave', () => { if(ready) flip(a.coverIndex, true); });
    m.addEventListener('focus', () => { if(m.matches(':focus-visible')) walkTo(i + 1); });
    m.addEventListener('click', () => { if(!moved) openLightbox(i, k); });
  });
}

/* ---------- walking ---------- */
const middle = el => el.offsetLeft + el.offsetWidth / 2 - hall.clientWidth / 2;
function walkTo(n){
  n = Math.max(0, Math.min(stops.length - 1, n));
  if(stops[n]) hall.scrollTo({ left:middle(stops[n]), behavior: calm ? 'auto' : 'smooth' });
}
/* light the exhibit nearest the middle; the wall drifts a little for depth */
function look(){
  if(!stops.length) return;
  const x = hall.scrollLeft; let best = 0, d = Infinity;
  stops.forEach((s, k) => { const m = Math.abs(middle(s) - x); if(m < d){ d = m; best = k; } });
  if(x < 4) best = 0;
  if(x > hall.scrollWidth - hall.clientWidth - 4) best = stops.length - 1;
  now = best;
  stops.forEach((s, k) => s.classList.toggle('lit', k === now || (now === 0 && k === 1)));
  hall.parentElement.style.setProperty('--x', -x + 'px');
  prev.disabled = now === 0; next.disabled = now === stops.length - 1;
  document.getElementById('where').textContent = now ? `${now} of ${stops.length - 1}` : 'Entrance';
  [...guide.children].forEach((g, k) => {
    const on = k === now - 1; if(on === g.classList.contains('on')) return;
    g.classList.toggle('on', on); if(on) g.setAttribute('aria-current', 'true'); else g.removeAttribute('aria-current');
    if(on) guide.scrollTo({ left:g.offsetLeft - guide.clientWidth / 2 + g.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' });
  });
}
/* every label gets the height of the tallest one, so all pictures hang on the same line */
function measure(){
  const m = hall.parentElement; m.style.setProperty('--lab', '0px');
  m.style.setProperty('--lab', Math.max(0, ...[...document.querySelectorAll('.label')].filter(l => !l.querySelector('.about.open')).map(l => l.offsetHeight)) + 'px');
}
let waiting = false;
hall.addEventListener('scroll', () => { if(!waiting){ waiting = true; requestAnimationFrame(() => { waiting = false; look(); }); } }, { passive:true });
new ResizeObserver(() => { measure(); const n = now; if(stops[n]) hall.scrollLeft = middle(stops[n]); look(); }).observe(hall);
prev.addEventListener('click', () => walkTo(now - 1));
next.addEventListener('click', () => walkTo(now + 1));
document.getElementById('enter').addEventListener('click', () => walkTo(1));
document.addEventListener('keydown', e => {
  if(document.getElementById('lightbox').classList.contains('show')){ if(/^Arrow/.test(e.key)) e.preventDefault(); return; }   // the wall stays put behind the viewer
  if(/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if(e.key === 'ArrowRight'){ e.preventDefault(); walkTo(now + 1); }
  if(e.key === 'ArrowLeft'){ e.preventDefault(); walkTo(now - 1); }
});

/* drag with the mouse; fingers use the browser's own scrolling */
let settle = 0, dragging = false, moved = false, startX = 0, startLeft = 0, startAt = 0;
hall.addEventListener('pointerdown', e => { moved = false; if(e.pointerType !== 'mouse' || e.button) return; dragging = null; startX = e.clientX; startLeft = hall.scrollLeft; startAt = now; });
window.addEventListener('pointermove', e => {
  if(dragging === false) return;
  const dx = e.clientX - startX;
  if(!dragging && Math.abs(dx) < 6) return;
  dragging = moved = true; hall.classList.add('drag', 'free'); clearTimeout(settle); hall.scrollLeft = startLeft - dx;
});
const drop = e => {
  if(dragging){ hall.classList.remove('drag'); settle = setTimeout(() => hall.classList.remove('free'), 1000); const dx = (e.clientX || startX) - startX; look();
    walkTo(startAt === now && Math.abs(dx) > 60 ? now + (dx < 0 ? 1 : -1) : now); }
  dragging = false;
};
window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop);

SITE.load('gallery').then(data => {
  buildHall(((data || {}).albums || []).filter(a => a && !a.hidden).map(a => {
    const photos = (a.photos || []).filter(p => p && p.src), ci = Math.max(0, Math.min(a.cover || 0, photos.length - 1));
    return { title:a.title || '', ...SITE.eventInfo(a), images:photos.map(p => p.src), captions:photos.map(p => p.caption || ''),
             coverIndex:ci, coverGuess:photos[ci] ? photos[ci].src : '' };
  }));
}).catch(() => { document.getElementById('introCount').textContent = 'The photos could not be loaded. Please refresh the page.'; });

/* --- full-screen album viewer --- */
const lb        = document.getElementById('lightbox');
const lbImg     = document.getElementById('lbImg');
const lbLoader  = document.getElementById('lbLoader');
const lbThumbs  = document.getElementById('lbThumbs');
let album = null, idx = 0;

function openLightbox(index, start){
  album = GALLERY[index];
  if(!album) return;
  if(!album.images || !album.images.length) return;
  idx = start || 0;

  document.getElementById('lbTitle').textContent = album.title;

  lbThumbs.innerHTML = '';
  album.images.forEach((src, i) => {
    const b = document.createElement('button');
    b.className = 'lb-thumb';
    b.dataset.on = 'false';
    b.setAttribute('aria-label', 'Photo ' + (i + 1));
    b.innerHTML = `<img ${SITE.srcAttr(src, 320)} alt="" loading="lazy" decoding="async">`;
    b.onclick = () => showImage(i);
    lbThumbs.appendChild(b);
  });

  lb.classList.add('show');
  requestAnimationFrame(() => {
    lb.classList.add('open');
    document.body.classList.add('locked');
    showImage(idx);
  });
}

function closeLightbox(){
  lb.classList.remove('open');
  document.body.classList.remove('locked');
  setTimeout(() => { lb.classList.remove('show'); SITE.setImg(lbImg, ''); }, 400);
}

function showImage(i){
  if(!album) return;
  idx = (i + album.images.length) % album.images.length;
  document.getElementById('lbCount').textContent = (idx + 1) + ' of ' + album.images.length;
  document.getElementById('lbCaption').textContent = (album.captions && album.captions[idx]) || '';

  lbLoader.classList.add('on');
  lbImg.classList.add('dim');
  lbImg.onload  = () => { lbLoader.classList.remove('on'); lbImg.classList.remove('dim'); };
  lbImg.onerror = () => { lbLoader.classList.remove('on'); lbImg.classList.remove('dim'); };
  SITE.setImg(lbImg, album.images[idx], 1600);
  lbImg.alt = album.title + ' — photo ' + (idx + 1);

  Array.from(lbThumbs.children).forEach((t, k) => {
    t.dataset.on = (k === idx) ? 'true' : 'false';
    if(k === idx) t.scrollIntoView({ behavior:'smooth', block:'nearest', inline:'center' });
  });
}

function nextImage(e){ if(e) e.stopPropagation(); showImage(idx + 1); }
function prevImage(e){ if(e) e.stopPropagation(); showImage(idx - 1); }

document.addEventListener('keydown', e => {
  if(!lb.classList.contains('open')) return;
  if(e.key === 'Escape')     closeLightbox();
  if(e.key === 'ArrowRight') nextImage();
  if(e.key === 'ArrowLeft')  prevImage();
});
lb.addEventListener('click', e => { if(e.target === lb || e.target.classList.contains('frame') || e.target.classList.contains('lb-stage')) closeLightbox(); });

/* swipe on touch */
let touchX = null;
lb.addEventListener('touchstart', e => touchX = e.changedTouches[0].clientX, { passive:true });
lb.addEventListener('touchend', e => {
  if(touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if(Math.abs(dx) > 60){ dx < 0 ? nextImage() : prevImage(); }
  touchX = null;
}, { passive:true });

