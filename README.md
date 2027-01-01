# Forgotten Film

Describe a scene, character, or plot fragment to rediscover a movie. Forgotten Film uses Gemini to extract clues, rank up to three candidates, explain fit and contradictions, and ask a targeted follow-up question. You can rule out a film, refine the same search, and confirm the answer. Recent investigations are saved in your browser.

## Develop in the cloud

Open the repository in GitHub Codespaces or another cloud workspace with Node.js 20.19 or later.

1. Run `npm ci`.
2. Create an API key in [Google AI Studio](https://aistudio.google.com/) and choose an available Flash or Flash-Lite model that supports structured outputs and fits your free-tier quota.
3. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in private workspace secrets. An ignored `.env.local` based on `.env.example` also works inside the cloud workspace. Keep the key on the server and enter it directly in your workspace or hosting settings.
4. Run `npm run dev -- --hostname 0.0.0.0` and open the forwarded port 3000 in your browser.

Run `npm run typecheck` and `npm run build` to verify the project.

## Deploy for grading

Import the GitHub repository into [Vercel](https://vercel.com/) and select the Next.js project on the Hobby plan, if eligible. Set `GEMINI_API_KEY` and `GEMINI_MODEL` in the project's Environment Variables, then deploy or redeploy. Share the public production URL and test it in a signed-out browser and on a phone. The GitHub repository can stay private.

## How it works

The browser sends the description, follow-up answers, and excluded titles to `POST /api/search`. The route sets request and response limits, sends structured data to Gemini, validates the JSON, and deduplicates and filters candidates before returning them. The actual [system prompt](lib/prompt.ts) asks Gemini to separate remembered clues from inferred details and express uncertainty qualitatively. Confirmation is a viewer action. Suggestions, release years, and genres are unverified.

Up to 15 recent investigations are stored in the browser and can be cleared from History. Descriptions and follow-up answers are sent to Gemini. Use fictional examples or ordinary movie details and avoid personal information. A public deployment shares the configured model quota across visitors. Check the [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) available to your project.

## Live verification before submission

| Action | Expected |
| --- | --- |
| Search for a city folding in a shared dream | Inception appears with relevant clues and an uncertainty label |
| Search for a man whose ordinary life is secretly broadcast | The Truman Show appears as a candidate |
| Search for a child left home at Christmas | Home Alone appears as a candidate |
| Enter “It was about a guy in a city” | A useful question or no confident candidate |
| Reject a suggestion, add a new detail, and refine | Previous clues and new details are retained, and the rejected title stays excluded |
| Confirm a film and refresh | The result can be restored from History |
| Submit too little text or encounter a quota error | Clear feedback, preserved clues, and a retry option for service errors |

Record the actual outcomes and capture the deployed app for the report and demo after testing with a configured Gemini project.

## Ticket artwork and links

Search still makes a single Gemini request. Each ticket uses its title and release year to look up a small static JSON file hosted with the app. The browser reuses that file across searches in the same session. No movie API key or extra model prompt is needed. The browser loads available poster images from TMDB with the referrer suppressed. Search clues stay out of poster requests and outbound links.

The index uses normalized title and year pairs and skips collisions in the selected records. Exact matches can open Letterboxd via TMDB ID, IMDb via title ID and Rotten Tomatoes via movie slug. For missing identifiers, the corresponding link searches the site by title. A missing year, unmatched title, or unavailable image leaves the typographic cover visible. Catalogue coverage, external links and image availability may change.

### Data sources and refresh

The files in `public/films` are a filtered, modified extract of [TMDB Movies Dataset by Alan Vourc’h](https://www.kaggle.com/datasets/alanvourch/tmdb-movies-daily-updates) under the [Apache License 2.0](public/films/LICENSE.txt). They contain normalized lookup keys and TMDB, IMDb, Rotten Tomatoes and poster identifiers. Rotten Tomatoes IDs come from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) under CC0. Poster artwork belongs to its respective rights holders. This product uses the TMDB API but is not endorsed or certified by TMDB.

The generated files are committed, so deployment needs no data downloads. To regenerate them, download the dataset ZIP and save the following [Wikidata query](https://query.wikidata.org/) as SPARQL Results XML.

```sparql
SELECT ?imdb ?rt WHERE {
  ?item wdt:P1258 ?rt; wdt:P345 ?imdb.
  FILTER(STRSTARTS(?rt, "m/"))
}
```

Run `python3 scripts/catalogue.py /path/to/movies.zip /path/to/results.xml`. Only released films with at least 40 TMDB votes are included. Keep the original downloads outside the repository.
