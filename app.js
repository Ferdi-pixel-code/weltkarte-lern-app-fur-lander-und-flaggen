(() => {
  const D = window.DATA, I = window.ICONS, $ = (s, r=document) => r.querySelector(s);
  const app = $('#app');
  const REGIONS = [['world','Welt'],['eu','Europa'],['af','Afrika'],['as','Asien'],['na','Nordamerika'],['sa','Südamerika'],['oc','Ozeanien']];
  const MODES = {
    flags:  ['flag','Flaggen','Zu welchem Land gehört die Flagge?'],
    find:   ['pin','Wo liegt …?','Zeige das Land auf der Weltkarte'],
    shape:  ['shape','Welches Land?','Ein Land blinkt: wie heißt es?'],
    name:   ['list','Alle aufzählen','Schreib Länder, sie werden grün'],
    explore:['compass','Entdecken','Karte antippen und ansehen'],
    stats:  ['chart','Fortschritt','Was du schon kannst'],
    info:   ['book','Länder-Infos','Bilder, Menschen und Geschichte'],
  };
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const opt = Object.assign({region:'world', answer:'choice', len:10}, load('wk-opt', {}));
  let prog = load('wk-prog', {}); // {modus: {code: 0..3}}
  const best = load('wk-best', {});
  let map = null, cleanup = [];

  const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const flag = c => `flags/${c.code.toLowerCase()}.svg`;
  const pool = () => D.countries.filter(c => opt.region==='world' || c.regions.includes(opt.region));
  const regionName = () => REGIONS.find(r => r[0]===opt.region)[1];
  const shuffle = a => { for (let i=a.length-1;i>0;i--) { const j=Math.random()*(i+1)|0; [a[i],a[j]]=[a[j],a[i]]; } return a; };
  const later = (fn, ms) => { const t = setTimeout(fn, ms); cleanup.push(() => clearTimeout(t)); return t; };
  const buzz = p => navigator.vibrate?.(p);
  const level = (m,c) => prog[m]?.[c.code] ?? 0;
  const learn = (m,c,ok) => { (prog[m] ||= {})[c.code] = ok ? Math.min(3, level(m,c)+1) : Math.max(0, level(m,c)-1); save('wk-prog', prog); };

  // Schreibweisen vergleichen: Akzente, Umlaute, Leerzeichen und "St./Sankt/Saint" egal
  const norm = s => s.toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\b(sankt|saint|st)\b\.?/g,'st').replace(/[^a-z]/g,'').replace(/(.)und(?=.)/g,'$1und');
  const names = new Map(D.countries.map(c => [c.code, [c.name, ...c.alias].map(norm)]));
  const lev = (a,b) => {
    let row = [...Array(b.length+1).keys()];
    for (let i=1;i<=a.length;i++) { let prev = row[0]; row[0] = i;
      for (let j=1;j<=b.length;j++) { const t = row[j]; row[j] = Math.min(row[j]+1, row[j-1]+1, prev+(a[i-1]!==b[j-1])); prev = t; } }
    return row[b.length];
  };
  const matches = (input, list) => list.filter(c => names.get(c.code).includes(norm(input)));
  // Kleiner Tippfehler ist ok, aber nur wenn eindeutig und kein anderes Land exakt so heißt
  const fuzzy = (input, list) => {
    const n = norm(input); if (n.length < 5 || matches(input, D.countries).length) return [];
    const near = D.countries.filter(c => names.get(c.code).some(x => x.length>=5 && lev(x,n) <= (n.length>=10 ? 2 : 1)));
    return near.length === 1 && list.includes(near[0]) ? near : [];
  };

  function screen(html) {
    cleanup.forEach(f => f()); cleanup = []; map?.destroy(); map = null;
    app.innerHTML = `<div class="screen">${html}</div>`;
    return app.firstChild;
  }
  const header = (title, right='') => `<header><button class="icon-btn" data-home aria-label="Zurück">${I.back}</button><h2>${title}</h2><div class="right">${right}</div></header>`;
  const wireHome = el => el.querySelectorAll('[data-home]').forEach(b => b.onclick = home);
  function makeMap(el, o) {
    map = new WorldMap(el, o);
    el.insertAdjacentHTML('beforeend', `<div class="zoom"><button aria-label="Vergrößern">+</button><button aria-label="Verkleinern">−</button><button aria-label="Ganzer Ausschnitt">${I.world}</button></div>`);
    const [p,m,a] = el.querySelectorAll('.zoom button');
    p.onclick = () => map.zoom(1.8); m.onclick = () => map.zoom(1/1.8); a.onclick = () => map.show(opt.region);
    map.show(opt.region, false);
    return map;
  }
  function confetti() {
    const box = document.createElement('div'); box.className = 'confetti';
    for (let i=0;i<70;i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random()*100}%;background:${['#34d399','#60a5fa','#fbbf24','#f472b6','#a78bfa'][i%5]};animation-delay:${Math.random()*.5}s;animation-duration:${1.6+Math.random()*1.4}s;--dx:${(Math.random()-.5)*160}px`;
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3600);
  }

  function home() {
    const known = D.countries.filter(c => ['flags','find','shape','name'].some(m => level(m,c) >= 2)).length;
    const el = screen(`
      <div class="home">
        <div class="hero"><span class="logo">${I.logo}</span><div><h1>Weltkenner</h1><p>${known} von ${D.countries.length} Ländern sitzen schon</p></div></div>
        <div class="bar"><i style="width:${known/D.countries.length*100}%"></i></div>
        <div class="chips">${REGIONS.map(([k,n]) => `<button data-r="${k}" class="${k===opt.region?'on':''}">${n}</button>`).join('')}</div>
        <div class="cards">${Object.entries(MODES).map(([k,[ic,t,s]],i) => `<button class="card c-${k}" data-m="${k}" style="--i:${i}"><span>${I[ic]}</span><b>${t}</b><small>${s}</small></button>`).join('')}</div>
        <div class="settings">
          <div><span>Antworten</span><div class="seg" data-o="answer"><button data-v="choice">Auswählen</button><button data-v="type">Schreiben</button></div></div>
          <div><span>Fragen</span><div class="seg" data-o="len"><button data-v="10">10</button><button data-v="25">25</button><button data-v="999">Alle</button></div></div>
        </div>
      </div>`);
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { opt.region = b.dataset.r; save('wk-opt',opt); el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x===b)); });
    el.querySelectorAll('.seg').forEach(seg => seg.querySelectorAll('button').forEach(b => {
      const k = seg.dataset.o, mark = () => seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === String(opt[k])));
      b.onclick = () => { opt[k] = k==='len' ? +b.dataset.v : b.dataset.v; save('wk-opt',opt); mark(); }; mark();
    }));
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => ({flags:() => quiz('flags'), find:() => quiz('find'), shape:() => quiz('shape'), name:nameAll, explore, stats, info:infoList})[b.dataset.m]());
  }

  function quiz(mode, only) {
    // Unsichere Länder zuerst
    const all = only || pool().map(c => [level(mode,c) + Math.random()*1.6, c]).sort((a,b)=>a[0]-b[0]).slice(0, opt.len).map(x=>x[1]);
    const queue = shuffle([...all]), wrong = []; let i = 0, right = 0, streak = 0;
    const el = screen(`${header(MODES[mode][1], '<span class="streak"></span><span class="count"></span>')}
      <div class="bar thin"><i></i></div><div class="question"></div>
      ${mode==='flags' ? '' : '<div class="map"></div>'}<div class="answers"></div>`);
    wireHome(el);
    let answer = () => {};
    if (mode !== 'flags') makeMap($('.map',el), {onTap:(x,y) => answer(x,y)});
    const q = $('.question',el), a = $('.answers',el);

    function next() {
      if (i >= queue.length) return result();
      const c = queue[i]; let done = false;
      $('.count',el).textContent = `${i+1}/${queue.length}`;
      $('.bar i',el).style.width = `${i/queue.length*100}%`;
      a.innerHTML = '';
      if (map) { map.fill = {}; map.label = null; map.pulse = null; }
      const finish = (ok, note) => {
        done = true; learn(mode, c, ok);
        if (ok) { right++; streak++; buzz(30); } else { streak = 0; wrong.push(c); buzz([60,40,60]); }
        $('.streak',el).textContent = streak > 1 ? `${streak}× richtig` : '';
        q.insertAdjacentHTML('beforeend', `<div class="verdict ${ok?'good':'bad'}">${ok ? I.check : I.cross}<span>${note || (ok ? 'Richtig!' : `Das ist ${esc(c.name)}`)}</span></div>`);
        i++;
        if (ok) later(next, 1100);
        else { const b = document.createElement('button'); b.className = 'primary'; b.textContent = 'Weiter'; b.onclick = next; a.appendChild(b); }
      };

      if (mode === 'find') {
        q.innerHTML = `<div class="ask pop">Wo liegt <b>${esc(c.name)}</b>?</div><button class="link">Zeig es mir</button>`;
        map.show(opt.region);
        const reveal = () => { map.set(c.code, 'mark'); map.pulse = c.code; map.label = {c, text:c.name}; map.focus(c); };
        $('.link',q).onclick = () => { if (done) return; $('.link',q).remove(); reveal(); finish(false, `Hier liegt ${esc(c.name)}`); };
        answer = (x,y) => {
          if (done) return;
          const hit = map.hit(x,y,c); if (!hit) return;
          $('.link',q)?.remove();
          if (hit === c) { map.set(c.code,'good'); map.label = {c, text:c.name}; map.rippleAt(c,'good'); finish(true); }
          else { map.set(hit.code,'bad'); reveal(); finish(false, `Das war ${esc(hit.name)}`); }
        };
        return;
      }

      q.innerHTML = mode === 'flags'
        ? `<div class="flagbox pop"><img src="${flag(c)}" alt="Gesuchte Flagge"></div>`
        : '<div class="ask pop">Welches Land blinkt?</div>';
      if (mode === 'shape') { map.pulse = c.code; map.focus(c); }

      const solved = ok => {
        if (map) { map.pulse = null; map.set(c.code, ok?'good':'mark'); map.label = {c, text:c.name}; map.rippleAt(c, ok?'good':'mark'); }
        const cap = `<small>Hauptstadt: ${esc(c.capital)}</small>`;
        finish(ok, ok ? `${esc(c.name)}${cap}` : `Das ist ${esc(c.name)}${cap}`);
      };

      if (opt.answer === 'choice') {
        // Falsche Antworten aus derselben Gegend
        const others = shuffle(D.countries.filter(o => o!==c && o.regions[0]===c.regions[0])
          .sort((u,v) => Math.hypot(u.p[0]-c.p[0],u.p[1]-c.p[1]) - Math.hypot(v.p[0]-c.p[0],v.p[1]-c.p[1])).slice(0,9)).slice(0,3);
        a.innerHTML = `<div class="choices">${shuffle([c,...others]).map((o,n) => `<button data-c="${o.code}" style="--i:${n}">${esc(o.name)}</button>`).join('')}</div>`;
        a.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
          if (done) return;
          const ok = b.dataset.c === c.code;
          a.querySelector(`[data-c="${c.code}"]`).classList.add('good');
          if (!ok) b.classList.add('bad');
          solved(ok);
        });
      } else {
        a.innerHTML = `<form class="typing"><input placeholder="Name des Landes" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"><button class="primary">OK</button></form><button class="link">Weiß ich nicht</button>`;
        const input = $('input',a); input.focus();
        const give = ok => { if (done) return; input.blur(); a.innerHTML=''; solved(ok); };
        input.oninput = () => { const n = norm(input.value); if (names.get(c.code).includes(n) && !D.countries.some(o => o!==c && names.get(o.code).some(x => x.startsWith(n)))) give(true); };
        $('form',a).onsubmit = e => { e.preventDefault(); if (input.value.trim()) give(matches(input.value,[c]).length > 0 || fuzzy(input.value,[c]).length > 0); };
        $('.link',a).onclick = () => give(false);
      }
    }
    function result() {
      const pct = Math.round(right/queue.length*100);
      const el = screen(`${header('Ergebnis')}<div class="scroll result">
        <div class="trophy">${I.cup}</div><h1>${right} von ${queue.length}</h1><p>${pct===100?'Alles richtig. Stark!':pct>=70?'Sehr gut!':pct>=40?'Guter Anfang!':'Übung macht den Meister.'}</p>
        ${wrong.length ? `<h3>Nochmal anschauen</h3><ul class="list">${wrong.map(c => `<li><img src="${flag(c)}" alt=""><span>${esc(c.name)}<small>${esc(c.capital)}</small></span></li>`).join('')}</ul><button class="primary" id="redo">Fehler wiederholen</button>` : ''}
        <button class="${wrong.length?'secondary':'primary'}" id="again">Neue Runde</button></div>`);
      wireHome(el);
      if (pct >= 70) confetti();
      $('#again',el).onclick = () => quiz(mode);
      if (wrong.length) $('#redo',el).onclick = () => quiz(mode, wrong);
    }
    next();
  }

  function nameAll() {
    const list = pool(), key = opt.region, saved = load('wk-name-'+key, {found:[], time:0});
    const found = new Set(saved.found); let time = saved.time, over = false;
    const el = screen(`${header(regionName(), '<span class="clock"></span><span class="count"></span>')}
      <div class="bar thin"><i></i></div>
      <form class="typing top"><input placeholder="Land eintippen …" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false" enterkeyhint="send"></form>
      <div class="msg"></div><div class="map"></div>
      <div class="found"></div>
      <div class="actions"><button class="secondary" id="hint">${I.bulb}Tipp</button><button class="secondary" id="end">Auflösen</button><button class="secondary" id="reset">Neu starten</button></div>`);
    wireHome(el);
    makeMap($('.map',el), {onTap:(x,y) => { const c = map.hit(x,y); if (!c) return; map.label = found.has(c.code) || over ? {c,text:c.name} : {c,text:'?'}; map.draw(); }});
    const input = $('input',el), msg = $('.msg',el);
    let pause, hinted = null;
    const persist = () => save('wk-name-'+key, {found:[...found], time});
    const chip = c => $('.found',el).insertAdjacentHTML('afterbegin', `<span class="${found.has(c.code)?'':'bad'}"><img src="${flag(c)}" alt="">${esc(c.name)}</span>`);
    const count = () => {
      $('.count',el).textContent = `${found.size}/${list.length}`;
      $('.bar i',el).style.width = `${found.size/list.length*100}%`;
      $('.clock',el).textContent = `${time/60|0}:${String(time%60).padStart(2,'0')}`;
    };
    const say = (text, kind='') => { msg.textContent = text; msg.className = 'msg show '+kind; void msg.offsetWidth; msg.classList.add('pop'); };
    list.filter(c => found.has(c.code)).forEach(c => { map.set(c.code,'good'); chip(c); });
    count();
    const timer = setInterval(() => { if (!over && found.size && found.size < list.length && !document.hidden) { time++; count(); persist(); } }, 1000);
    cleanup.push(() => { clearInterval(timer); clearTimeout(pause); });

    function accept(c) {
      clearTimeout(pause); input.value = '';
      found.add(c.code); learn('name', c, true); persist();
      if (hinted === c) { hinted = null; map.pulse = null; }
      map.set(c.code,'good'); map.rippleAt(c,'good'); map.label = {c,text:c.name};
      // nur hinfahren, wenn das Land gerade nicht zu sehen ist
      const x = c.p[0]*map.k+map.x, y = c.p[1]*map.k+map.y;
      if (x<20 || y<20 || x>map.w-20 || y>map.h-20) map.focus(c);
      chip(c); count(); buzz(25); say(c.name, 'good');
      if (found.size === list.length) {
        const rec = !best[key] || time < best[key]; if (rec) { best[key] = time; save('wk-best', best); }
        input.blur(); confetti(); say(rec ? 'Alle gefunden. Neue Bestzeit!' : 'Alle gefunden!', 'good'); map.label = null; map.show(key);
      }
    }
    function tryInput(final) {
      clearTimeout(pause);
      const v = input.value, n = norm(v); if (over || !n) return;
      let hits = matches(v, list);
      if (!hits.length && final) hits = fuzzy(v, list);
      const open = hits.find(c => !found.has(c.code));
      if (open) {
        // "Niger" nicht sofort nehmen, wenn noch "Nigeria" werden kann
        const longer = !final && list.some(o => o!==open && !found.has(o.code) && names.get(o.code).some(x => x.startsWith(n)));
        if (longer) pause = setTimeout(() => tryInput(true), 1300); else accept(open);
        return;
      }
      if (!final) return;
      if (hits.length) { say(`${hits[0].name} hast du schon`); map.rippleAt(hits[0],'good'); }
      else if (matches(v, D.countries).length) say(`${matches(v, D.countries)[0].name} liegt nicht in ${regionName()}`, 'bad');
      else { say('Das kenne ich nicht', 'bad'); input.classList.remove('shake'); void input.offsetWidth; input.classList.add('shake'); return; }
      input.value = '';
    }
    input.oninput = () => tryInput(false);
    $('form',el).onsubmit = e => { e.preventDefault(); tryInput(true); };
    $('#hint',el).onclick = () => {
      if (over) return;
      const open = list.filter(c => !found.has(c.code)); if (!open.length) return;
      if (!open.includes(hinted)) hinted = open[Math.random()*open.length|0];
      map.pulse = hinted.code; map.label = null; map.focus(hinted);
      say(`Beginnt mit „${hinted.name.slice(0,2)}“, ${hinted.name.length} Zeichen`);
    };
    $('#end',el).onclick = () => {
      if (over || found.size === list.length) return;
      over = true; input.disabled = true; map.pulse = null; map.label = null;
      const missed = list.filter(c => !found.has(c.code));
      missed.forEach(c => { map.set(c.code,'bad'); chip(c); learn('name',c,false); });
      map.show(key); say(`${missed.length} fehlten (rot). Tippe sie auf der Karte an.`, 'bad');
    };
    let sure = false;
    $('#reset',el).onclick = e => {
      if (!sure && found.size && !over) { sure = true; e.target.textContent = 'Wirklich?'; later(() => { sure = false; e.target.textContent = 'Neu starten'; }, 2500); return; }
      save('wk-name-'+key, {found:[], time:0}); nameAll();
    };
  }

  function explore() {
    const el = screen(`${header('Entdecken')}<form class="typing top"><input placeholder="Land suchen …" autocomplete="off" autocorrect="off" spellcheck="false" list="all" enterkeyhint="search"><datalist id="all">${D.countries.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist></form><div class="map"></div><div class="info"><p>Tippe ein Land auf der Karte an.</p></div>`);
    wireHome(el);
    const pick = (c, fly) => {
      map.fill = {}; map.set(c.code,'mark'); map.label = {c,text:c.name}; map.rippleAt(c,'mark'); if (fly) map.focus(c);
      $('.info',el).innerHTML = `<div class="pop country"><img src="${flag(c)}" alt="Flagge ${esc(c.name)}"><div><b>${esc(c.name)}</b><span>Hauptstadt: ${esc(c.capital)}</span><span>${c.regions.map(r => REGIONS.find(x=>x[0]===r)[1]).join(' / ')}</span></div></div><button class="primary more">${I.book}Mehr über ${esc(c.name)}</button>`;
      $('.more',el).onclick = () => infoPage(c, explore);
    };
    makeMap($('.map',el), {onTap:(x,y) => { const c = map.hit(x,y); if (c) pick(c); }});
    const input = $('input',el);
    const search = () => { const c = matches(input.value, D.countries)[0]; if (c) { input.blur(); pick(c, true); } };
    input.onchange = search; $('form',el).onsubmit = e => { e.preventDefault(); search(); };
  }

  function stats() {
    const list = pool(), ms = [['flags','Flaggen'],['find','Lage'],['shape','Erkennen'],['name','Aufzählen']];
    const sum = c => ms.reduce((s,[m]) => s + (level(m,c)>0), 0);
    const el = screen(`${header('Fortschritt: '+regionName())}<div class="map small"></div>
      <div class="legend"><span><i class="l0"></i>neu</span><span><i class="l1"></i>angefangen</span><span><i class="l2"></i>gut</span><span><i class="l3"></i>sicher</span></div>
      <div class="scroll">
        ${ms.map(([m,n]) => { const k = list.filter(c => level(m,c)>0).length; return `<div class="row"><span>${n}</span><div class="bar"><i style="width:${k/list.length*100}%"></i></div><small>${k}/${list.length}</small></div>`; }).join('')}
        ${best[opt.region] ? `<p class="muted">Bestzeit „Alle aufzählen“: ${best[opt.region]/60|0}:${String(best[opt.region]%60).padStart(2,'0')}</p>` : ''}
        <ul class="list">${[...list].sort((a,b)=>a.name.localeCompare(b.name,'de')).map(c => `<li data-c="${c.code}"><img loading="lazy" src="${flag(c)}" alt=""><span>${esc(c.name)}<small>${esc(c.capital)}</small></span><em>${'<i class="on"></i>'.repeat(sum(c))}${'<i></i>'.repeat(4-sum(c))}</em></li>`).join('')}</ul>
        <button class="secondary" id="wipe">Fortschritt löschen</button>
      </div>`);
    wireHome(el);
    makeMap($('.map',el));
    el.querySelectorAll('li[data-c]').forEach(li => li.onclick = () => infoPage(D.countries.find(c => c.code===li.dataset.c), stats));
    list.forEach(c => { const s = sum(c); if (s) map.set(c.code, s>=3?'l3':s===2?'l2':'l1'); });
    let sure = false;
    $('#wipe',el).onclick = e => {
      if (!sure) { sure = true; e.target.textContent = 'Wirklich alles löschen? Nochmal tippen'; return; }
      prog = {}; save('wk-prog', prog); REGIONS.forEach(([k]) => { delete best[k]; try { localStorage.removeItem('wk-name-'+k); } catch {} }); save('wk-best', best); stats();
    };
  }

  let infoScroll = 0;
  function infoList() {
    const list = [...pool()].sort((a,b) => a.name.localeCompare(b.name,'de'));
    const el = screen(`${header('Infos: '+regionName())}<form class="typing top"><input placeholder="Land suchen …" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></form>
      <div class="scroll"><ul class="list tap">${list.map(c => `<li data-c="${c.code}"><img loading="lazy" src="${flag(c)}" alt=""><span>${esc(c.name)}<small>${esc(c.capital)}</small></span></li>`).join('')}</ul></div>`);
    wireHome(el);
    const input = $('input',el), box = $('.scroll',el), items = [...el.querySelectorAll('li')];
    box.scrollTop = infoScroll;
    input.oninput = () => { const n = norm(input.value); items.forEach(li => li.hidden = !names.get(li.dataset.c).some(x => x.includes(n))); };
    $('form',el).onsubmit = e => { e.preventDefault(); input.blur(); };
    items.forEach(li => li.onclick = () => { infoScroll = box.scrollTop; infoPage(D.countries.find(c => c.code===li.dataset.c), infoList); });
  }

  const TABS = [['about','Überblick'],['land','Bilder'],['people','Menschen'],['history','Geschichte']];
  const para = t => t.split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('');
  function infoPage(c, back, start='about') {
    const el = screen(`${header(esc(c.name))}<div class="tabs seg">${TABS.map(([k,n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><div class="scroll page"></div>`);
    $('[data-home]',el).onclick = back;
    const page = $('.page',el), wiki = `https://de.wikipedia.org/wiki/${encodeURIComponent(INFO.deTitle(c).replace(/ /g,'_'))}`;
    const source = `<p class="source">Quelle: <a href="${wiki}" target="_blank" rel="noopener">Wikipedia</a>, Text unter CC BY-SA</p>`;
    let current;
    const facts = `<div class="facts pop"><img src="${flag(c)}" alt="Flagge ${esc(c.name)}"><div><span>Hauptstadt</span><b>${esc(c.capital)}</b><span>Kontinent</span><b>${c.regions.map(r => REGIONS.find(x=>x[0]===r)[1]).join(' / ')}</b></div></div>`;

    async function tab(k) {
      current = k; page.scrollTop = 0;
      el.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t===k));
      const head = k==='about' ? facts : '';
      page.innerHTML = head + '<div class="loader"><i></i><i></i><i></i></div>';
      const stale = () => current !== k || !page.isConnected;
      try {
        let html;
        if (k==='land' || k==='people') {
          const pics = await (k==='land' ? INFO.landscape(c) : INFO.people(c));
          if (stale()) return;
          html = pics.length ? `${k==='people' ? '<p class="note">Menschen und Kultur: Einzelne Fotos zeigen nie alle Menschen eines Landes. Bildtexte oft auf Englisch.</p>' : ''}<div class="grid">${pics.map((p,n) => `<figure data-n="${n}" style="--i:${Math.min(n,8)}"><img loading="lazy" src="${esc(p.src)}" alt="${esc(p.caption).replace(/"/g,'&quot;')}"><figcaption>${esc(p.caption)}</figcaption></figure>`).join('')}</div>` : '<p class="note">Dazu habe ich keine Bilder gefunden.</p>';
          page.innerHTML = html;
          page.querySelectorAll('figure').forEach(f => { f.onclick = () => lightbox(pics[f.dataset.n]); $('img',f).onerror = () => f.remove(); });
          return;
        }
        const sections = await INFO.article(c);
        if (stale()) return;
        if (k==='about') html = head + `<div class="text">${para(sections[0].text)}</div>` + source;
        else {
          const blocks = [];
          INFO.history(sections).forEach(s => {
            if (s.level <= 3) blocks.push({title:s.level===2 ? '' : s.title, html:para(s.text)});
            else if (s.text) blocks[blocks.length-1].html += `<h4>${esc(s.title)}</h4>${para(s.text)}`;
          });
          const filled = blocks.filter(b => b.html);
          html = filled.length ? `<div class="text">${filled.map((b,n) => b.title ? `<details ${n===0?'open':''}><summary>${esc(b.title)}</summary>${b.html}</details>` : b.html).join('')}</div>${source}` : `<p class="note">Kein Geschichtsteil gefunden.</p>${source}`;
        }
        page.innerHTML = html;
      } catch {
        if (stale()) return;
        page.innerHTML = `${head}<p class="note">${navigator.onLine ? 'Wikipedia antwortet gerade nicht.' : 'Für die Infos brauchst du Internet.'}</p><button class="primary retry">Nochmal versuchen</button>`;
        $('.retry',page).onclick = () => tab(k);
      }
    }
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => tab(b.dataset.t));
    tab(start);
  }

  function lightbox(p) {
    const box = document.createElement('div'); box.className = 'lightbox';
    box.innerHTML = `<button class="icon-btn" aria-label="Schließen">${I.cross}</button><img src="${esc(p.big)}" alt=""><p>${esc(p.caption)}</p><a href="${esc(p.page)}" target="_blank" rel="noopener">Urheber und Lizenz</a>`;
    box.onclick = e => { if (e.target.tagName !== 'A') box.remove(); };
    document.body.appendChild(box); cleanup.push(() => box.remove());
  }

  // Höhe an die Bildschirmtastatur anpassen
  const vv = window.visualViewport;
  let full = 0, wide = 0;
  const size = () => {
    const h = vv ? vv.height : innerHeight;
    if (innerWidth !== wide) { wide = innerWidth; full = 0; }
    full = Math.max(full, h);
    document.documentElement.style.setProperty('--h', h+'px'); document.body.classList.toggle('kb', h < full*0.75); scrollTo(0,0);
  };
  vv?.addEventListener('resize', size); addEventListener('resize', size); size();
  // Wie eine App: nichts wegziehen, kein Seiten-Zoom. Nur echte Listen scrollen.
  addEventListener('touchmove', e => {
    for (let n = e.target; n && n !== document.body; n = n.parentElement) {
      if (n.scrollHeight > n.clientHeight+1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return;
      if (n.scrollWidth > n.clientWidth+1 && /auto|scroll/.test(getComputedStyle(n).overflowX)) return;
    }
    if (e.cancelable) e.preventDefault();
  }, {passive:false});
  ['gesturestart','dblclick'].forEach(t => document.addEventListener(t, e => e.preventDefault()));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
  home();
})();
