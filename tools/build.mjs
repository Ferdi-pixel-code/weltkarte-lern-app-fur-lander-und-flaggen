// Erzeugt ../data.js und ../flags/ aus den Kartendaten (node build.mjs)
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {feature, mesh} from 'topojson-client';
import {geoNaturalEarth1, geoPath} from 'd3-geo';
const require = createRequire(import.meta.url);
const topo = require('world-atlas/countries-50m.json');
const world = require('world-countries');

const list = fs.readFileSync('countries.txt','utf8').split('\n').filter(l=>l && l[0]!=='#').map(l=>{
  const [code,name,capital,regions,alias] = l.split('|');
  return {code,name,capital,regions:regions.split(','),alias:alias?alias.split(';'):[]};
});
const W = 2000;
const proj = geoNaturalEarth1().rotate([-11,0]).fitWidth(W,{type:'Sphere'});
const H = Math.ceil(geoPath(proj).bounds({type:'Sphere'})[1][1]);
const path = geoPath(proj).digits(1);
const byNum = new Map();
for (const c of list) { const w = world.find(x=>x.cca2===c.code); if (w?.ccn3) byNum.set(w.ccn3, c.code); }
const byName = {Kosovo:'XK', Somaliland:'SO', 'N. Cyprus':'CY'};

const shapes = {}, other = [];
for (const f of feature(topo, topo.objects.countries).features) {
  if (f.properties.name === 'Antarctica') continue;
  const code = byName[f.properties.name] || byNum.get(f.id);
  const d = path(f); if (!d) continue;
  if (!code) { other.push(d); continue; }
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const s = shapes[code] ||= {d:'', area:0, best:-1};
  s.d += d;
  for (const coordinates of polys) {
    const g = {type:'Polygon', coordinates};
    const a = path.area(g); s.area += a;
    if (a > s.best) { s.best = a; s.c = path.centroid(g); s.b = path.bounds(g); }
  }
}
const r = n => Math.round(n*10)/10;
const out = list.map(c => {
  let s = shapes[c.code];
  if (!s) { // zu klein für die Karte: nur Punkt
    const [lat,lng] = world.find(x=>x.cca2===c.code).latlng;
    const p = proj([lng,lat]); s = {d:'', area:0, c:p, b:[p,p]};
  }
  return {...c, d:s.d, p:s.c.map(r), b:[...s.b[0],...s.b[1]].map(r), area:r(s.area)};
});
// Ausschnitte je Kontinent: [West, Süd, Ost, Nord]
const boxes = {af:[-27,-36,62,38], eu:[-25,34,48,72], as:[26,-11,150,56], na:[-135,6,-52,70], sa:[-92,-56,-33,14], oc:[112,-48,190,20]};
const views = {world:[0,0,W,H]};
for (const [k,[w,s,e,n]] of Object.entries(boxes)) {
  const pts = [];
  for (let i=0;i<=10;i++) for (let j=0;j<=10;j++) pts.push(proj([w+(e-w)*i/10, s+(n-s)*j/10]));
  // Punkte jenseits des Kartenrands an den rechten Rand setzen
  const xs = pts.map(p=> k==='oc' && p[0] < W/2 ? W : p[0]), ys = pts.map(p=>p[1]);
  views[k] = [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(r);
}
const data = {W,H,views,sphere:path({type:'Sphere'}),other:other.join(''),countries:out};
fs.writeFileSync('../data.js', 'window.DATA=' + JSON.stringify(data) + ';\n');
for (const c of list) fs.copyFileSync(`node_modules/flag-icons/flags/4x3/${c.code.toLowerCase()}.svg`, `../flags/${c.code.toLowerCase()}.svg`);
console.log(out.length, 'Länder;', out.filter(c=>!c.d).map(c=>c.name), H);
