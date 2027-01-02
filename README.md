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

## Design doc figures

Three more blocks draw the rest of a design doc. The plugin draws them itself, without a connection.

![Estimates, a data model and a sequence drawn by the plugin](docs/figures.png)

Estimates, from the peak to what has to be stored. Use `read` and `write` for each step of the arithmetic:

````markdown
```sdflow-estimates
peak "1,200 rps" { reads: 1080, writes: 120 }
note "90% reads, peak 3x the average (assumed)"
write "40 pastes/s" "120 / 3, average"
write "80 MB/s" "40 x 2 MB (upper bound)"
total aws.s3 "2.5 PB" "S3, kept for 1 year"
```
````

A data model. A field is `name type`, with `pk` or `fk` at the end for a key:

````markdown
```sdflow-data
paste: postgres "paste" "Postgres table" {
  id char(8) pk
  object_key text
}
content: aws.s3 "pastes/{id}" "S3 object"
paste.object_key -> content
```
````

A sequence. `->` waits for an answer, `~>` does not, and `[read]`, `[write]` and `[reply]` set the color:

````markdown
```sdflow-sequence
users: client "Users"
api: service "API"
s3: aws.s3 "S3"
worker: worker "Worker"
users -> api "POST /pastes" [write]
api -> users "upload URL" [reply]
users -> s3 "upload the text" [write]
s3 ~> worker "file event"
```
````

The component kinds are those of System Canvas. After its catalog changes, run `node scripts/gen-icons.mjs ../system-canvas`.

For more on software engineering and system design, read the [blog](https://blog.leogcrocha.site).

## Network use

Each `sdflow` block is a frame of a site, by default `https://canvas.leogcrocha.site` (changeable in the plugin settings).
The block's source travels after the `#` of the frame's address, which is not sent to the web server; the page then sends
it to the site's API to compile and simulate it. The plugin sends nothing else (the other blocks are drawn on your computer), and the framed page has no accounts or
telemetry. `sdflow` diagrams need a connection to be drawn, and do not appear in a PDF export.

## Install by hand

```bash
npm ci
npm run build
```

Copy `main.js`, `manifest.json` and `styles.css` into `<your vault>/.obsidian/plugins/system-canvas/`, then enable
**System Canvas** in Settings → Community plugins.

## Develop

`npm test`, `npm run build`, `npm run dev`.
