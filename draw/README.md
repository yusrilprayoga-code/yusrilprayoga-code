# How the pictures are made

Every picture in the profile README is drawn by the scripts in this folder. There is nothing to install: Node is enough.

- **Words, links, tools, song**: edit [`profile.json`](../profile.json) and commit. The workflow [`redraw.yml`](../.github/workflows/redraw.yml) draws the pictures again and puts them on the branch `output`, where the README takes them from. An icon for a new tool is 16 rows of 16 characters in [`icons.json`](icons.json).
- **Numbers**: the same workflow runs every night and counts them from what is public on GitHub.
- **On your own computer**: `GITHUB_TOKEN=$(gh auth token) node draw/draw.mjs out` draws everything into the folder `out`. With your own token the numbers include private repositories; `node draw/draw.mjs out out/numbers.json` draws again without asking GitHub.

| File | What it does |
|---|---|
| `draw.mjs` | draws all pictures, for the dark and the light theme |
| `kit.mjs` | colours, type, pixels, frames |
| `pictures.mjs` | banner, buttons, desk, tools, player card, song |
| `stats.mjs` | numbers, languages, the last 30 days, the calendar with the snake |
| `numbers.mjs` | asks GitHub |
| `sky-*.webp`, `desk-*.webp` | films: all their pictures on one sheet |

The type is [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) and [IBM Plex Mono](https://github.com/IBM/plex), kept as outlines in `type.json` under the [SIL Open Font License](OFL.txt). The logos started from [Simple Icons](https://simpleicons.org) (CC0) and belong to their owners.
