# My Reference Library

My personal cheatsheet for the tools I use every day, kept in plain JSON so I can edit it as my config changes. No build step, no dependencies, just HTML, CSS, JS, and JSON.

## What I use it for

- Looking up commands fast with `/` (search across commands, actions, and notes inside the active topic).
- Jumping straight to a section with hash links like `#topic/section`.
- Keeping notes matched to my actual configs and conventions, not generic docs.
- Writing down only the commands I actually type day to day.
- Switching between my six themes (kanagawa, everforest, rose-pine, alabaster, espresso, gruvbox) or following the system theme.

## Run locally

The app fetches JSON, so it needs HTTP. From the repo root:

```sh
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000). `Ctrl+C` stops the server.

## Layout

```text
.
├── app.js            # Loads the topic index, renders sections, filters with search
├── data/             # Topic index and one JSON file per topic
├── fonts/
│   └── AlloVariable.woff2
├── index.html        # Shell: sidebar, search input, theme picker
└── styles.css        # Themes, layout, responsive rules
```

## Topic JSON

Each topic has a `description`, an `intro` (`shortcut` + `action`, shown as the top line), and a `sections` array.

Every section needs an `id` (used in the URL hash) and `title`, plus:

- `commands`: array of `{ "shortcut", "action" }` rows in the main table.
- `tips`: array of `{ "text", "title", "commands" }` notes rendered as callouts; `title` and `commands` may be empty.
- `note`: optional paragraph rendered under the table.

## Adding or updating notes

1. Edit an existing topic JSON in `data/`, or add a new file in `data/`.
2. For a new topic, add `{ "id", "title", "file" }` to `data/index.json`.
3. Serve the folder and check the topic loads and search still finds the new rows.
