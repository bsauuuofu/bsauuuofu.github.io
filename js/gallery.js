/* The gallery: albums come from Firebase, photos from Google Drive. Both are edited in admin.html. */
const stack = document.getElementById('stack');
const rail  = document.getElementById('rail');
let GALLERY  = [];          // the albums on show
let panels   = [];
let railDots = [];
let slideNow = 0;

const escHTML = SITE.esc;

/* --- slideshow: arrows, dots, swipe and the keyboard change slides; scrolling never does --- */
function goTo(n){
  if(!panels.length) return;
  slideNow = (n + panels.length) % panels.length;               // wraps round at either end
  const vpW = viewport.clientWidth, w = panels[0].offsetWidth;
  const gap = parseFloat(getComputedStyle(stack).columnGap) || 0;
  stack.style.transform = `translateX(${(vpW - w) / 2 - slideNow * (w + gap)}px)`;
  const prog = document.getElementById('slProg');
  if(prog) prog.style.width = ((slideNow + 1) / panels.length * 100) + '%';
  panels.forEach((p, k) => {
    p.classList.toggle('on', k === slideNow);
    p.setAttribute('aria-hidden', String(k !== slideNow));
    p.querySelectorAll('button').forEach(b => b.tabIndex = k === slideNow ? 0 : -1);
  });
  railDots.forEach((d, k) => d.dataset.on = (k === slideNow) ? 'true' : 'false');
  document.getElementById('slCount').innerHTML = `<b>${String(slideNow + 1).padStart(2,'0')}</b> / ${String(panels.length).padStart(2,'0')}`;
}
document.getElementById('slPrev').addEventListener('click', () => goTo(slideNow - 1));
document.getElementById('slNext').addEventListener('click', () => goTo(slideNow + 1));

window.addEventListener('resize', () => goTo(slideNow), { passive:true });

/* tapping the faded event on either side brings it to the middle */
stack.addEventListener('click', e => {
  const panel = e.target.closest('.slide');
  if(panel && !panel.classList.contains('on')){ e.preventDefault(); e.stopPropagation(); goTo(panels.indexOf(panel)); }
}, true);

/* swipe on phones */
let slideX = null;
const viewport = document.querySelector('.sl-viewport');
viewport.addEventListener('touchstart', e => slideX = e.changedTouches[0].clientX, { passive:true });
viewport.addEventListener('touchend', e => {
  if(slideX === null) return;
  const dx = e.changedTouches[0].clientX - slideX;
  if(Math.abs(dx) > 50) goTo(slideNow + (dx < 0 ? 1 : -1));
  slideX = null;
}, { passive:true });

/* left / right arrow keys while the slideshow is on screen */
let sliderInView = false;
new IntersectionObserver(es => es.forEach(e => sliderInView = e.intersectionRatio > 0.5), { threshold:[0, .5, 1] })
  .observe(document.getElementById('slider'));
document.addEventListener('keydown', e => {
  if(!sliderInView || document.getElementById('lightbox').classList.contains('open')) return;
  if(/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if(e.key === 'ArrowRight') goTo(slideNow + 1);
  if(e.key === 'ArrowLeft')  goTo(slideNow - 1);
});

/* --- draw one slide per album --- */
function buildGallery(list){
  GALLERY = list;
  stack.innerHTML = '';
  rail.innerHTML  = '';
  const showArrows = list.length > 1;
  document.getElementById('slPrev').style.display = showArrows ? '' : 'none';
  document.getElementById('slNext').style.display = showArrows ? '' : 'none';

  if(!list.length){
    stack.innerHTML = `<div class="slide on"><article class="stack-card" style="padding:70px 30px;text-align:center">
        <p class="sc-no">Coming soon</p><h3 class="display" style="font-size:2.2rem;color:var(--green-900)">The first albums are on their way</h3></article></div>`;
    panels = []; railDots = [];
    document.getElementById('slCount').textContent = '';
    return;
  }

  list.forEach((album, i) => {
    const panel = document.createElement('div');
    panel.className = 'slide' + (i === 0 ? ' on' : '');
    panel.setAttribute('aria-roledescription', 'slide');
    panel.setAttribute('aria-label', `${i + 1} of ${list.length}: ${album.title}`);
    panel.innerHTML = `
      <article class="stack-card">
        <div class="sc-grid">
          <div class="stack-media" onclick="openLightbox(${i},${album.coverIndex || 0})">
            <img class="js-cover" ${SITE.srcAttr(album.coverGuess || '', 1600)} alt="${escHTML(album.title)}" loading="${i < 2 ? 'eager' : 'lazy'}" decoding="async">
            <span class="shade"></span>
            ${album.season ? `<span class="sc-season">${escHTML(album.season)}</span>` : ''}
            <span class="sc-expand"><i class="fas fa-expand"></i></span>
          </div>
          <div class="sc-body">
            <p class="sc-no">Album ${String(i + 1).padStart(2, '0')}</p>
            <h3 class="display">${escHTML(album.title)}</h3>
            <p>${escHTML(album.blurb)}</p>
            <div class="js-thumbs sc-thumbs"></div>
            <button onclick="openLightbox(${i},0)" class="btn btn-red btn-sm">
              <i class="far fa-images"></i> <span class="js-count">View photos</span>
            </button>
          </div>
        </div>
      </article>`;
    stack.appendChild(panel);

    const dot = document.createElement('button');
    dot.className = 'rail-dot';
    dot.setAttribute('aria-label', album.title);
    dot.addEventListener('click', () => goTo(i));
    rail.appendChild(dot);
  });

  panels   = Array.from(stack.children);
  railDots = Array.from(rail.children);
  goTo(0);

  /* count and thumbnails */
  list.forEach((album, i) => {
    const panel = panels[i];
    const imgs  = album.images || [];
    if(!imgs.length){
      panel.querySelector('.js-count').textContent = 'Photos coming soon';
      return;
    }
    panel.querySelector('.js-count').textContent = imgs.length === 1 ? 'View the photo' : `View all ${imgs.length} photos`;
    const ci = Math.min(album.coverIndex || 0, imgs.length - 1);
    /* preview grid: the next six photos after the cover */
    const others = imgs.map((src, k) => [src, k]).filter(([, k]) => k !== ci).slice(0, 6);
    panel.querySelector('.js-thumbs').innerHTML = others.map(([src, k]) => `
      <button class="album-thumb" onclick="openLightbox(${i}, ${k})" aria-label="Open photo ${k + 1}">
        <img ${SITE.srcAttr(src, 320)} alt="" loading="lazy" decoding="async">
      </button>`).join('');
  });
}

/* --- load the albums --- */
SITE.load('gallery').then(data => {
  buildGallery(((data || {}).albums || []).filter(a => a && !a.hidden).map(a => {
    const photos = (a.photos || []).filter(p => p && p.src);
    const ci = Math.max(0, Math.min(a.cover || 0, photos.length - 1));
    return { title:a.title || '', season:a.season || '', blurb:a.blurb || '', images:photos.map(p => p.src), captions:photos.map(p => p.caption || ''),
             coverIndex:ci, coverGuess:photos[ci] ? photos[ci].src : '' };
  }));
}).catch(() => { stack.innerHTML = '<p class="quiet">The albums could not be loaded. Please refresh the page.</p>'; });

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

