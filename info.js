// Länder-Infos: Texte und Bilder live aus Wikipedia
(() => {
  // Artikelnamen, die vom Ländernamen abweichen
  const TITLE = {CN:'Volksrepublik China', TW:'Republik China (Taiwan)', PS:'Staat Palästina', MD:'Republik Moldau', FM:'Föderierte Staaten von Mikronesien'};
  // Englische Namen für die Suche nach Menschen/Kultur
  const EN_FIX = {CN:'China', CD:'the Democratic Republic of the Congo', CG:'the Republic of the Congo', US:'the United States', GB:'the United Kingdom', NL:'the Netherlands', PH:'the Philippines', AE:'the United Arab Emirates', CF:'the Central African Republic', DO:'the Dominican Republic', BS:'the Bahamas', GM:'the Gambia', MV:'the Maldives', MH:'the Marshall Islands', SB:'the Solomon Islands', KM:'the Comoros', SC:'Seychelles', CV:'Cape Verde', CI:'Ivory Coast', VA:'Vatican City', FM:'the Federated States of Micronesia', TL:'East Timor', SZ:'Eswatini'};
  const EN = new Intl.DisplayNames(['en'], {type:'region'});
  const enName = c => EN_FIX[c.code] || EN.of(c.code);
  const deTitle = c => TITLE[c.code] || c.name;

  const cache = new Map();
  const get = url => {
    if (!cache.has(url)) cache.set(url, fetch(url).then(r => {
      if (r.status === 404) return {};
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).catch(e => { cache.delete(url); throw e; }));
    return cache.get(url);
  };
  const enc = t => encodeURIComponent(t.replace(/ /g,'_'));

  // Ganzer Artikel als Klartext, in Abschnitte zerlegt: [{level, title, text}]
  async function article(c) {
    const j = await get(`https://de.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(deTitle(c))}`);
    const text = j.query?.pages?.[0]?.extract;
    if (!text) throw new Error('leer');
    const parts = text.split(/^(={2,})\s*(.+?)\s*\1\s*$/m);
    const out = [{level:1, title:'', text:parts[0].trim()}];
    for (let i=1; i<parts.length; i+=3) out.push({level:parts[i].length, title:parts[i+1], text:parts[i+2].trim()});
    return out;
  }
  // Der Abschnitt "Geschichte" samt Unterabschnitten
  function history(sections) {
    const start = sections.findIndex(s => s.level===2 && /geschichte/i.test(s.title));
    if (start < 0) return [];
    let end = start+1; while (end < sections.length && sections[end].level > 2) end++;
    return sections.slice(start, end);
  }

  const JUNK = /\.svg|flag|flagge|wappen|coat.of.arms|emblem|seal|siegel|map\b|_map|karte|locat|orthographic|projection|diagram|chart|klima|climate|population|pyramid|signature|logo|icon|\.og[gv]|\.webm|\.tiff?$/i;
  async function media(wiki, title) {
    const j = await get(`https://${wiki}.wikipedia.org/api/rest_v1/page/media-list/${enc(title)}`);
    return (j.items || []).filter(i => i.type==='image' && i.srcset?.length && !JUNK.test(i.title || '')).map(i => {
      const src = i.srcset[0].src, big = i.srcset[i.srcset.length-1].src;
      const full = s => s.startsWith('//') ? 'https:'+s : s;
      return {id:i.title, src:full(src), big:full(big), caption:i.caption?.text || '', page:`https://${wiki}.wikipedia.org/wiki/${enc(i.title)}`};
    });
  }
  async function commons(query) {
    const j = await get(`https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=6&gsrlimit=24&gsrsearch=${encodeURIComponent('filetype:bitmap '+query)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=640`);
    return (j.query?.pages || []).sort((a,b) => a.index-b.index).filter(p => p.imageinfo?.[0]?.thumburl && !JUNK.test(p.title)).map(p => {
      const i = p.imageinfo[0];
      return {id:p.title, src:i.thumburl, big:i.thumburl, caption:p.title.replace(/^File:/,'').replace(/\.\w+$/,'').replace(/_/g,' '), page:i.descriptionurl};
    });
  }
  // Aus mehreren Quellen sammeln, doppelte weg; Fehler nur, wenn alle Quellen scheitern
  async function gather(...jobs) {
    const done = await Promise.allSettled(jobs);
    if (done.every(d => d.status==='rejected')) throw done[0].reason;
    const seen = new Set();
    return done.flatMap(d => d.value || []).filter(x => !seen.has(x.id) && seen.add(x.id)).slice(0, 30);
  }

  window.INFO = {
    article, history, deTitle,
    landscape: c => gather(media('de', deTitle(c))),
    people: async c => {
      const n = enName(c), bare = n.replace(/^the /,'');
      const list = await gather(media('en', 'Culture of '+n), media('en', 'Demographics of '+n));
      if (list.length >= 6) return list;
      return gather(list, commons(`"people" "${bare}"`), commons(`"traditional dress" "${bare}"`));
    },
  };
})();
