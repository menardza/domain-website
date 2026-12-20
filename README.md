# domain-website

Static site. No build step. Hosted on Cloudflare Workers as static assets (`wrangler.jsonc`); merging to `main` deploys. See `CLAUDE.md` for how content edits are made.

- `assets/us.jpg`: your hero photo (shown on the home page)
- `data/travel.json`: trips (status: home | visited | want), replace the sample pins
- `data/projects.json`: project cards
- `data/log.json`: build-log posts (newest first by date)
- `data/now.json`: the status strip on the home page
- `data/books.json`: Natalie's books. `current` is the book club pick (with `meeting` date), `tbr` is the to-be-read pile (these fill the spin wheel), `read` is finished books (`finished` as free text like "May 2023", optional `rating` 1 to 5; listed oldest first, shown newest first). Covers are looked up on Open Library by title and author in the visitor's browser (cached per browser). If one is wrong, add an `isbn` or a `cover` image URL to that book.
- `data/recipes.json`: Natalie's recipes. Each has a unique `slug` (its page is `recipe.html?r=<slug>`), `category` (becomes a filter chip), `ingredients` (groups of `items`, with an optional `section` name) and `steps`.
- `data/mealplan.json`: this week's menu (`days`, each optionally linking a recipe by `slug`) and the grocery list grouped by `aisle`. Ticked groceries are remembered on the phone that ticked them, per `week`.
