# HubermanLab Constellation

An interactive 3D and 2D star map of protocols from the Huberman Lab podcast. Each star is a topic. Open one to see the protocol, the reasoning, an action plan and links to the exact moment in the source episode.

This is an unofficial fan project, not affiliated with Huberman Lab. It is for learning only and is not medical advice.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # dataset, search, merge and layout checks
npm run build && npm start
```

Needs Node 20.9 or newer.

## Controls

| Action | How |
| --- | --- |
| Rotate, zoom, pan | Drag, scroll, right-drag (touch: one finger, pinch, two fingers) |
| Open a topic | Click a star, or search and press Enter |
| Search | Press `/`, then use the arrow keys |
| Close a topic | `Esc` |
| Share a topic | Copy the URL, for example `/?node=morning-sunlight` |

The 2D map is used automatically when WebGL is not available. Every star in it can be reached by keyboard.

## Structure

```
data/huberman.json       The dataset: categories, episodes, nodes
lib/schema.ts            Zod schema and types
lib/knowledge/           Loading, merging, validation and extra sources
lib/layout.ts            Force layout for both maps
lib/search.ts            Keyword search
app/api/knowledge        Read API
app/api/ingest           Write API
components/              Explorer, 3D and 2D maps, drawer, search, filters
```

## Add knowledge

**Edit the file.** Add an episode and a node to `data/huberman.json`, then run `npm test`. A node only needs to list its own `relatedNodes`. Links are made two-way when loaded (the test asks for both directions in the built-in file).

**Send it to the API.** Set `INGEST_TOKEN`, then:

```bash
curl -X POST localhost:3000/api/ingest \
  -H "Authorization: Bearer $INGEST_TOKEN" -H "Content-Type: application/json" \
  -d @my-nodes.json      # { "episodes": { ... }, "nodes": [ ... ] }
```

Records are validated and upserted by id into `data/ingested.json`. Hosts with a read-only disk, such as Vercel, need a database instead: swap `ingestedFileSource` and `saveIngested` in `lib/knowledge/sources.ts`.

**Point to a remote file.** Set `KNOWLEDGE_SOURCE_URL` to JSON in the same shape.

**Read it:** `GET /api/knowledge?q=caffeine&category=sleep&kind=supplement&daily=true`

## About the data

- Clip timestamps and chapter names match the chapters published on each YouTube video, taken from the public index [Xettos/huberman-lab-kb](https://github.com/Xettos/huberman-lab-kb).
- Protocol figures were checked against episode transcripts where one was available. Summaries are paraphrased.
- Episode numbers are filled in only for 2021 and 2022, derived from the weekly release schedule. Later episodes are left unnumbered.
