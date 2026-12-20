# domain-website

Static site. No build step. Deploy with Cloudflare Pages (build command: none, output dir: /).

- `assets/us.jpg`: your hero photo (shown on the home page)
- `data/travel.json`: trips (status: home | visited | want), replace the sample pins
- `data/projects.json`: project cards
- `data/log.json`: build-log posts (newest first by date)
- `data/now.json`: the status strip on the home page
- `data/books.json`: Natalie's books. `current` is the book club pick (with `meeting` date), `tbr` is the to-be-read pile (these fill the spin wheel), `read` is finished books (`finished` as YYYY-MM, `rating` 1 to 5). Add an `isbn` to show the cover from Open Library.
