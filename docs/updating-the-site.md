# Updating the site

## Text

Page text lives in the Stabyl vault at `50-Content/website/`, one Markdown file per page. `How to edit.md` in that folder explains the format. Matt edits there.

1. Branch from `staging`.
2. In `site/`, run `npm run import`. It reads the vault and writes `site/src/content/*.json`. Set `STABYL_CONTENT` or pass a path if the vault is somewhere else.
3. Fix any warning about format or unknown tokens.
4. Review the JSON diff. It should show only the edits you expect.
5. Build, check, commit the JSON, open the pull request.

A build never needs the vault, because the JSON is committed. If a page needs new text, add it to the vault file and import it. Text typed into the JSON is lost at the next import.

Format notes:

- `- Label: text` lists feed the cards and diagram nodes.
- `- Name | Role | specialties` lists feed the agent badges.
- `{{product-id}}` inserts a product name. `[text](/path/)` makes an internal link.

## Where things are

| Path in `site/` | What it holds |
|---|---|
| `src/data/products.json` | Product names, subtitles, URLs, stages and graphic steps |
| `src/pages/` | Home, Framework, About, Contact, 404, and `services/[slug].astro` for all service pages |
| `src/layouts/Base.astro` | Page shell, head tags, nav and footer |
| `src/components/home/`, `src/components/framework/` | Sections of those pages |
| `src/components/EstateGraphic.astro` | The interactive map on each service page |
| `src/scripts/` | Browser scripts, one per graphic, plus `site.js` for nav and reveals |
| `src/styles/global.css` | Colors, type and shared classes |
| `public/staticwebapp.config.json` | Security headers, caching and the 404 page |
| `scripts/check.mjs` | Checks on the built site |

## Common changes

**Rename a product.** Change `products.json`. Tokens update every page. If the URL changes, add a redirect under `routes` in `staticwebapp.config.json`.

**Add a service.** Add an entry to `products.json`, a vault file under `services/`, and import. The template builds the page.

**Add a page.** Add the vault file, import it, create `src/pages/<name>.astro` from an existing page, and link it in `Nav.astro` and `Footer.astro`.

**Change a service graphic.** Stage names and text come from the `graphic` section of the page's vault file.

- Scripted graphics (`"script"` in `products.json`) animate in `src/scripts/estate.js`. The script fixes the number of stages, so keep the vault step count the same.
- Class-based graphics (`"graphic"` in `products.json`) apply state classes styled in `EstateGraphic.astro`.

**Change the Framework page.**

| Section | Component | Script |
|---|---|---|
| Terminal demo | `Terminal.astro` | `terminal.js`: `READ_PAUSE` and `LAST_PAUSE` set the reading time, `GOAL_STEPS` holds scene 2 |
| Framework graphic | `Architecture.astro` | `architecture.js`: opens the popup for each node |
| Agent badges | `Agents.astro` | `agents.js` |
| Protection at every step | `Guardrails.astro` | `guardrails.js`: `STEP_MS` sets the walk speed |

The first four items of the guardrails list are the gates. The rest are the record cards below them.

## Rules for graphics

- No inline script or style. A script may set `element.style`, which the policy allows.
- Start in view. Show the end state under `prefers-reduced-motion`.
- Text that matters must be readable on a phone without a second scroll.
- Interactive parts are real buttons that work from the keyboard.

## Check before a pull request

1. `npm run build && npm run check`. The check covers inline code, broken links, one `h1`, titles, descriptions, alt text and page weight (400 KB, images excluded).
2. View at 1440 and 375 wide. Select everything that can be selected.
3. Look for sideways scroll and console errors.

Sections fade in as they appear, so wait about two seconds after a scroll before you take a screenshot.
