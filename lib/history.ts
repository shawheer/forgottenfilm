import { z } from "zod";
import { searchRequestSchema, searchResultSchema } from "./search";

const storageKey = "forgotten-film.history.v1";
const historyEntrySchema = z.object({
  id: z.string(),
  date: z.string().datetime(),
  request: searchRequestSchema,
  result: searchResultSchema,
  confirmedTitle: z.string().nullable(),
});

export type Investigation = z.infer<typeof historyEntrySchema>;

export function readHistory(): Investigation[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.slice(0, 15).flatMap((entry) => {
      const parsed = historyEntrySchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    });
  } catch {
    return [];
  }
}

export function writeHistory(entries: Investigation[]) {
  try {
    if (entries.length) localStorage.setItem(storageKey, JSON.stringify(entries));
    else localStorage.removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}
