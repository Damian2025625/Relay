# Docs screenshots

Drop screenshots for `/docs` here. The page picks them up automatically —
**no code change needed** as long as the filename matches an entry in
`src/lib/docs-images.js`.

## Wanted

| Filename | Section it illustrates | What to capture |
|---|---|---|
| `navigation.png` | Navigation (left sidebar) | Full app with the sidebar visible |
| `board.png` | Projects and boards | A board with a few columns and cards |
| `task-modal.png` | Tasks | Task modal open, subtasks/comments/attachments visible |
| `filter.png` | Views and filters | Board toolbar → Filter menu open |
| `views.png` | Views and filters | Views menu open showing "Save current filters" |
| `chat.png` | Chat | A channel with messages and an attachment |
| `ai-assistant.png` | AI features | Ask AI modal answering a board question |
| `integrations.png` | Integrations | Settings → Integrations (GitHub/Google/Linear) |
| `account.png` | Account and security | Settings → Account |

## Capture tips

- **~1600px wide**, PNG. Crisp on retina, small enough to load fast.
- Use a **board with real-looking data** — empty states teach nothing.
- Dark or light theme: pick one and stay consistent across all shots.
- Crop to the relevant region rather than the whole window where possible.
- Turn off anything personal (your name, real email, other people's work).

## Rules

- Filename must match `src/lib/docs-images.js` exactly, or the image is ignored.
- If the file is missing, the page renders normally with no broken image —
  entries can be added to the manifest before the screenshots exist.
- To add a NEW screenshot: drop the file here, then add an entry to
  `DOCS_IMAGES` in `src/lib/docs-images.js` under the exact heading text
  from `src/lib/relay-knowledge.js`.

## Why images live in a separate manifest

`relay-knowledge.js` is injected verbatim into the Ask AI system prompt.
Putting image markup in there would pollute every API call. See
`src/lib/docs-images.js` for the full explanation.
