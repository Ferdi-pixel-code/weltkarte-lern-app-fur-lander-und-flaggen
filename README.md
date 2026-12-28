# Weltkenner

Lern-App für Flaggen, Länder und ihre Lage auf der Weltkarte (197 Länder, auf Deutsch, läuft offline).

## Aufs Handy
Seite öffnen, dann **iPhone:** in Safari „Teilen“ → „Zum Home-Bildschirm“. **Android:** in Chrome Menü → „App installieren“.

## Entwickeln
Reine Web-App ohne Build. Die Länder-Infos (info.js) laden Texte und Bilder live von Wikipedia/Wikimedia Commons. Nur bei Änderungen an `tools/countries.txt`: `cd tools && npm install && node build.mjs`.
Nach Änderungen an Dateien die Cache-Version in `sw.js` erhöhen.

## Quellen
Karte: [world-atlas](https://github.com/topojson/world-atlas) (Natural Earth) · Flaggen: [flag-icons](https://github.com/lipis/flag-icons) (MIT) · Ländercodes: [world-countries](https://github.com/mledoze/countries) (ODbL)
