import { titleKey, type Movie } from "./search";

type FilmInfo = [tmdb: number, imdb: string, rottenTomatoes: string, poster: string];
type Shard = Record<string, FilmInfo>;
const shards = new Map<number, Promise<Shard>>();

export function filmKey({ title, year }: Movie) {
  return year ? year + "-" + titleKey(title) : "";
}

// Load one small static file, shared by searches and restored history.
export async function lookupFilm(key: string): Promise<FilmInfo | undefined> {
  if (!key) return;
  let bucket = 0;
  for (const char of key) bucket = (bucket * 31 + char.codePointAt(0)!) % 64;
  let shard = shards.get(bucket);
  if (!shard) {
    shard = fetch("/films/" + bucket + ".json")
      .then((response) => {
        if (!response.ok) throw new Error("Missing film data");
        return response.json();
      })
      .catch(() => {
        shards.delete(bucket);
        return {};
      });
    shards.set(bucket, shard);
  }
  return (await shard)[key];
}

export function filmResources(title: string, info?: FilmInfo) {
  const [tmdb, imdb, rt, poster] = info ?? [];
  const query = encodeURIComponent(title.toWellFormed());
  return {
    poster: poster ? "https://image.tmdb.org/t/p/w342/" + poster + ".jpg" : null,
    links: [
      { name: "Letterboxd", direct: !!tmdb, href: tmdb
        ? "https://letterboxd.com/tmdb/" + tmdb + "/"
        : "https://letterboxd.com/search/films/" + query + "/" },
      { name: "IMDb", direct: !!imdb, href: imdb
        ? "https://www.imdb.com/title/" + imdb + "/"
        : "https://www.imdb.com/find/?s=tt&q=" + query },
      { name: "Rotten Tomatoes", direct: !!rt, href: rt
        ? "https://www.rottentomatoes.com/m/" + rt
        : "https://www.rottentomatoes.com/search?search=" + query },
    ],
  };
}
