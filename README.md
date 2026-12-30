# System Canvas for Obsidian

Draws [System Canvas](https://canvas.leogcrocha.site) diagrams written in `sdflow` code blocks.

````markdown
```sdflow
web: client "Web" { rps: 1000 }
api: service "Orders API"
db: database "Orders DB"
web -> api
api -> db "save order"
```
````

The [language reference](https://canvas.leogcrocha.site) is the website's.

The diagram is the website's own canvas, read-only: drag to move, Ctrl/Cmd + wheel to zoom, and **Open in System
Canvas** to edit it there.

## Network use

Each `sdflow` block is a frame of a site, by default `https://canvas.leogcrocha.site` (changeable in the plugin settings).
The block's source travels after the `#` of the frame's address, which is not sent to the web server; the page then sends
it to the site's API to compile and simulate it. The plugin sends nothing else, and the framed page has no accounts or
telemetry. Diagrams need a connection to be drawn, and do not appear in a PDF export.

## Install by hand

```bash
npm ci
npm run build
```

Copy `main.js`, `manifest.json` and `styles.css` into `<your vault>/.obsidian/plugins/system-canvas/`, then enable
**System Canvas** in Settings → Community plugins.

## Develop

`npm test`, `npm run build`, `npm run dev`.
