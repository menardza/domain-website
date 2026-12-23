# Working on this site

Zach's personal site. Zach and his wife Natalie both ask Claude to update it. Natalie mostly asks
for kitchen and book club changes, and she isn't a developer: talk to her in plain language, skip
code jargon, and tell her what will change on the site, not which files changed.

## How the site works
- Plain HTML, CSS and JavaScript. No framework, no build step, no package install needed.
- All content is in `data/*.json`. Almost every request is an edit to one of these files.
  Don't touch HTML/CSS/JS unless the person asks for a change to how a page looks or works.
- Hosted on Cloudflare Workers (static assets, see `wrangler.jsonc`). Merging to `main` publishes the
  site in about a minute. Each PR gets a preview link from Cloudflare in a bot comment.

## Making a change
1. Edit the JSON on a new branch, keeping the existing formatting (2-space indent, UTF-8, no trailing commas).
2. Check it parses: `python3 -m json.tool data/<file>.json > /dev/null`
3. Open a PR with a short plain-language title like "Add Natalie's banana bread". In the reply, link the
   PR and the Cloudflare preview, and say that merging it puts it on the site.

## Kitchen: `data/recipes.json`
- One object per recipe: `slug` (unique, lowercase-with-dashes, from the title), `title`, `category`,
  `blurb` (one sentence), `serves`, `prep`, `cook`, `tags` (a few short words), `ingredients`, `steps`,
  optional `notes`, optional `source` (`{"label": "NYT Cooking", "url": "..."}`, shown as a link on the
  recipe page). `ingredients` is a list of groups: `{"section": "Frosting", "items": [...]}`;
  `section` is optional and only needed when a recipe has parts.
- Use an existing `category` when one fits (Baking, Dinner, Breakfast, ...); a new one becomes a new
  filter chip automatically.
- From a photo or pasted text: keep her quantities, wording and tips. For a recipe copied from a
  website or cookbook, keep the ingredient list, write the steps briefly in your own words, and set
  `source` to the original. Fix obvious typos only. If
  something is unreadable or missing (oven temp, a quantity), ask instead of guessing.
- The three recipes whose titles start with "Sample:" are placeholders. Remove them when adding
  her first real recipes, and remove any `mealplan.json` links to them.
- The recipe page is `recipe.html?r=<slug>`.

## Kitchen: `data/mealplan.json` (this week's menu + grocery list)
- `week`: the Monday the plan starts, `YYYY-MM-DD`. Changing it resets the grocery ticks on her phone.
- `days`: `{"day": "Mon", "meal": "...", "recipe": "<slug>", "note": "..."}`; `recipe` and `note` are
  optional. Link a recipe whenever the meal is one of hers.
- `groceries`: list of `{"aisle": "Produce", "items": [...]}`. Combine quantities across meals
  ("3 lemons", not "1 lemon" twice). Order aisles like a store walk: Produce, Meat & Seafood, Dairy &
  Eggs, Bakery, Pantry, Frozen, Other.
- When asked for a plan: favour her recipes, match what she asks for (busy nights, leftovers, a baking
  day), and briefly say in your reply why you picked what you did. Replace the whole file; there is
  only ever one week.

## Book club: `data/books.json`
- `current`: what the club is reading now, `{"title", "author", "meeting": "YYYY-MM-DD", "month": "December 2026"}`.
- `tbr`: the to-be-read pile. These are the slices of the spin wheel.
- `read`: finished books, oldest first (the page shows newest first). `finished` is free text like
  "May 2023". Optional `rating` (1 to 5) and `notes`.
- Common requests:
  - "We finished X": move it from `current` to the end of `read` with `finished` set to that month.
  - "The wheel picked Y" / "Y is next": move Y from `tbr` to `current`; ask for the meeting date if not given.
  - Add or remove books in the pile; suggestions get a `notes` like "Suggested because you liked Z."
- Covers come from Open Library automatically. If one shows the wrong cover, add `"isbn": "..."` or
  `"cover": "<image url>"` to that book.

## Natalie's reading: `reading.html`
- Her personal (non book club) reading comes live from her public Goodreads shelves through
  `worker/goodreads.js` (served at `/api/goodreads`, cached for an hour). Nothing to edit in `data/`.
- To change whose shelves show, set `GOODREADS_USER_ID` in `wrangler.jsonc` (the number in her
  Goodreads profile link). Her Goodreads profile must be public.
- If she says a book is missing or wrong there, it needs fixing on Goodreads itself; the site
  updates within an hour.
