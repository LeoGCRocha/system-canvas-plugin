# System Canvas for Obsidian

![System Canvas for Obsidian](docs/banner.svg)

**[System Canvas](https://canvas.leogcrocha.site)** · **[How to use](https://canvas.leogcrocha.site/#/docs/obsidian)** · **[Blog](https://blog.leogcrocha.site)**

Write your architecture as text in an `sdflow` code block and get the live [System Canvas](https://canvas.leogcrocha.site)
diagram in your note: it simulates the traffic and shows where the system breaks. This plugin is built on that product.

![Animated diagram: traffic flows from Web through a gateway to the Orders API, which is over capacity](docs/canvas.gif)

This is the block behind it:

````markdown
```sdflow
web: client "Web" { rps: 4000 }
gw: load_balancer "Gateway"
api: service "Orders API" { replicas: 3 }
cache: cache "Cache"
db: database "Orders DB"
web -> gw
gw -> api
api -> cache "read order"
api -> db "save order"
```
````

Drag to move, Ctrl/Cmd + wheel to zoom, and **Open in System Canvas** to edit it there, where the language reference
also lives.

For more on software engineering and system design, read the [blog](https://blog.leogcrocha.site).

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
