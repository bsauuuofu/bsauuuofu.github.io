/* ==================================================================
   ALUMNI: ADD OR EDIT AN ENTRY — used by alumni.html
   Open to every visitor, no sign-in. Entries are saved at once to
   alumni_self/<id> in Firebase. Before an entry is changed, its old
   version is copied to alumni_log, and database.rules.json refuses any
   change without that copy, so the committee can always undo one in
   admin.html -> Alumni. Only the committee can remove an entry.
   ================================================================== */
/* photos added on the page live in Firebase as small pictures: db:<id> */
SITE.alumPhoto = src => !src.startsWith('db:') ? Promise.resolve(src)
  : fetch(`${SITE.db}/alumni_photos/${encodeURIComponent(src.slice(3))}.json`).then(r => r.json()).then(d => /^data:image\/jpeg;base64,/.test(d || '') ? d : '').catch(() => '');
window.AlumniForm = function({ onSaved }){
  const e = SITE.esc, NOW = { '.sv':'timestamp' };
  let cities = null;
  const newId = () => 'v' + Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => (b % 36).toString(36)).join('');

  const box = document.createElement('dialog');
  box.className = 'af'; box.setAttribute('aria-labelledby', 'afTitle');
  document.body.append(box);
  box.addEventListener('click', ev => { if(ev.target === box) box.close(); });
  const $ = s => box.querySelector(s);

  async function send(patch){
    const r = await fetch(`${SITE.db}/.json`, { method:'PATCH', body:JSON.stringify(patch) });
    if(!r.ok) throw Object.assign(new Error('Firebase answered ' + r.status), { status:r.status });
  }

  function shell(title, inner){
    box.innerHTML = `<div class="af-in"><div class="af-top"><h2 id="afTitle">${title}</h2><button type="button" class="af-x" aria-label="Close"><i class="fas fa-times"></i></button></div>${inner}</div>`;
    $('.af-x').onclick = () => box.close();
    if(!box.open) box.showModal();
  }
  const say = (t, bad) => { const m = $('.af-msg'); if(m){ m.textContent = t; m.classList.toggle('bad', !!bad); } };

  /* ---------- the form ---------- */
  const plain = t => t.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const country = (() => { let n; try{ n = new Intl.DisplayNames(['en'], { type:'region' }); }catch(x){} return c => { try{ return n.of(c); }catch(x){ return c; } }; })();
  async function findCity(q){
    cities = cities || fetch('cities.json').then(r => r.json());
    const all = await cities, a = [], b = []; q = plain(q.split(',')[0].trim());
    for(const c of all){ const n = plain(c[0]); if(n.startsWith(q)) a.push(c); else if(b.length < 7 && n.includes(' ' + q)) b.push(c); if(a.length >= 7) break; }
    return a.concat(b).slice(0, 7).map(c => ({ label:[c[0], c[1], c[2] === 'US' ? 'USA' : country(c[2])].filter(Boolean).join(', '), lat:c[3], lng:c[4] }));
  }
  /* centre square, 240 px */
  function shrink(file){
    return new Promise((ok, no) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => {
        const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 240;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 240);
        g.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2.4, s, s, 0, 0, 240, 240);
        URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .82));
      };
      im.onerror = () => { URL.revokeObjectURL(u); no(new Error('That picture could not be opened. Try a JPG or PNG.')); };
      im.src = u;
    });
  }

  function form(p){
    const editing = !!p.id;
    let spot = p.lat != null ? { label:p.place || '', lat:p.lat, lng:p.lng } : null, photo;       // photo: undefined = unchanged, '' = removed
    shell(editing ? `Edit ${e(p.name)}` : 'Add yourself to the map', `
      <form novalidate>
        <div class="af-pic"><span class="face" id="afFace"></span>
          <span><button type="button" class="af-btn" id="afPick">${p.photo ? 'Change photo' : 'Add a photo'}</button> <button type="button" class="af-link" id="afNoPic">Use initials</button></span>
          <input type="file" accept="image/*" id="afFile" hidden></div>
        <label>Name<input id="afName" maxlength="80" autocomplete="off" required></label>
        <label>Current profession<input id="afJob" maxlength="120" placeholder="e.g. Process engineer at Intel"></label>
        <label class="af-city">City<input id="afCity" maxlength="120" autocomplete="off" placeholder="Start typing, then pick from the list" required><ul hidden></ul></label>
        <label>LinkedIn<input id="afLi" maxlength="200" inputmode="url" placeholder="linkedin.com/in/…"></label>
        <label>About<textarea id="afAbout" maxlength="600" rows="3" placeholder="Degree and year, what you work on, how you can help students"></textarea></label>
        <label>Email (optional)<input id="afMail" type="email" maxlength="120" autocomplete="off"></label>
        <p class="af-note">This goes on the website right away. Anyone can see it, download it and edit it.</p>
        <p class="af-msg" role="status"></p>
        <div class="af-row"><button class="btn btn-red" id="afSave">${editing ? 'Save changes' : 'Add me to the map'}</button>
          <button type="button" class="af-link" id="afCancel">Cancel</button></div>
      </form>`);
    $('#afName').value = p.name || ''; $('#afJob').value = p.job || ''; $('#afCity').value = p.place || '';
    $('#afLi').value = p.linkedin || ''; $('#afAbout').value = p.about || ''; $('#afMail').value = p.email || '';

    const face = src => { $('#afFace').innerHTML = `<span>${e(SITE.initials($('#afName').value))}</span>`; if(src){ const i = new Image(); i.alt = ''; i.onload = () => $('#afFace')?.append(i); i.src = src; } $('#afNoPic').hidden = !src; };
    face(''); if(p.photo){ if(SITE.isDrive(p.photo)){ const i = new Image(); i.alt = ''; $('#afFace').append(i); SITE.setImg(i, p.photo, 200); $('#afNoPic').hidden = false; } else SITE.alumPhoto(p.photo).then(src => { if(photo === undefined && src && box.open) face(src); }); }
    $('#afName').addEventListener('input', () => { const s = $('#afFace span'); if(s) s.textContent = SITE.initials($('#afName').value); });
    $('#afPick').onclick = () => $('#afFile').click();
    $('#afFile').onchange = async ev => { try{ if(ev.target.files[0]) face(photo = await shrink(ev.target.files[0])); }catch(err){ say(err.message, true); } ev.target.value = ''; };
    $('#afNoPic').onclick = () => { photo = ''; face(''); };

    const list = $('.af-city ul'), city = $('#afCity'); let ask = 0;
    city.addEventListener('input', async () => {
      spot = null; const n = ++ask, q = city.value.trim(); if(q.length < 2){ list.hidden = true; return; }
      let hits = []; try{ hits = await findCity(q); }catch(x){}
      if(n !== ask) return;
      list.innerHTML = hits.map((h, i) => `<li><button type="button" data-i="${i}">${e(h.label)}</button></li>`).join('') || '<li class="none">Not in the list. Pick the nearest larger city.</li>';
      list.hidden = false;
      list.querySelectorAll('button').forEach(b => b.onclick = ev => { ev.preventDefault(); spot = hits[b.dataset.i]; city.value = spot.label; list.hidden = true; });
    });

    $('form').addEventListener('submit', async ev => {
      ev.preventDefault();
      const v = id => $(id).value.trim(), li = v('#afLi') ? SITE.url(v('#afLi')) : '';
      if(v('#afName').length < 2){ say('Please enter your name.', true); return $('#afName').focus(); }
      if(!spot){ say('Please pick your city from the list, so we know where to put your dot.', true); return city.focus(); }
      if(v('#afLi') && !/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/./i.test(li.replace(/^http:/i, 'https:'))){ say('That does not look like a LinkedIn link.', true); return $('#afLi').focus(); }
      const mail = v('#afMail'); if(mail && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(mail)){ say('That email address does not look right.', true); return $('#afMail').focus(); }
      const id = p.id || newId(), entry = { name:v('#afName'), place:spot.label.slice(0, 120), lat:spot.lat, lng:spot.lng, updated:NOW, rev:newId() }, patch = {};
      if(v('#afJob')) entry.job = v('#afJob'); if(v('#afAbout')) entry.about = v('#afAbout'); if(mail) entry.email = mail;
      if(li) entry.linkedin = li.replace(/^http:/i, 'https:').replace(/^(https:\/\/[^/]+)/i, x => x.toLowerCase());
      if(p.made) entry.made = true;                                   // replaces an entry the committee made
      if(photo){ const f = newId(); patch['alumni_photos/' + f] = photo; entry.photo = 'db:' + f; }
      else if(photo === undefined && p.photo) entry.photo = p.photo;
      $('#afSave').disabled = true; say('Saving…');
      try{
        const r = await fetch(`${SITE.db}/alumni_self/${id}.json`, { cache:'no-store' }); if(!r.ok) throw new Error('read');
        const old = await r.json();
        if(old && old.rev !== p.rev){ say('Someone else changed this entry while you were typing. Close this, refresh the page and try again.', true); $('#afSave').disabled = false; return; }
        if(old) patch[`alumni_log/${id}/${old.rev}`] = old;
        patch['alumni_self/' + id] = entry;
        await send(patch);
        box.close(); onSaved({ id, first:!editing });
      }catch(err){
        say(err.status === 401 ? 'Adding and editing is turned off right now. Please write to bsauu.uofu@gmail.com.' : 'Not saved. Check your connection and try again.', true); $('#afSave').disabled = false;
      }
    });
    $('#afCancel').onclick = () => box.close();
  }

  return { open: p => form(p || {}) };
};
