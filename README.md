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

## Network use

The plugin sends the source of each `sdflow` block to a server, which compiles it and answers with the drawing: by
default `https://canvas.leogcrocha.site` (`POST /api/render`), changeable in the plugin settings. It sends nothing else,
and has no telemetry. Diagrams need a connection to be drawn.

The layout is simpler than the website's, and there are no icons or simulation figures.

## Install by hand

```bash
npm ci
npm run build
```

Copy `main.js`, `manifest.json` and `styles.css` into `<your vault>/.obsidian/plugins/system-canvas/`, then enable
**System Canvas** in Settings → Community plugins.

## Develop

`npm test`, `npm run build`, `npm run dev`.
