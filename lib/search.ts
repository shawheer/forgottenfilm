import { z } from "zod";

export const searchLimits = { description: 2000, detail: 500, answers: 8, exclusions: 30 };

export const answerSchema = z.object({
  question: z.string().trim().min(1).max(250),
  answer: z.string().trim().min(1).max(searchLimits.detail),
});

export const searchRequestSchema = z.object({
  description: z.string().trim().min(8).max(searchLimits.description),
  answers: z.array(answerSchema).max(searchLimits.answers),
  excludedTitles: z.array(z.string().trim().min(1).max(180)).max(searchLimits.exclusions),
});

const shortText = z.string().trim().min(1).max(220);

const movieSchema = z.object({
  title: z.string().trim().min(1).max(180),
  year: z.number().int().min(1888).max(2100).nullable(),
  genres: z.array(z.string().trim().min(1).max(50)).max(4),
  strength: z.enum(["strong", "possible", "weak"]),
  matchingClues: z.array(shortText).max(4),
  conflicts: z.array(shortText).max(3),
  reason: z.string().trim().min(1).max(420),
  catalogueId: z.null(),
});

export const searchResultSchema = z.object({
  clues: z.array(z.string().trim().min(1).max(100)).max(12),
  matches: z.array(movieSchema).max(3),
  followUp: z.object({
    question: z.string().trim().min(1).max(250),
    options: z.array(z.string().trim().min(1).max(90)).max(3),
  }).nullable(),
  status: z.enum(["matches_found", "needs_more_details", "no_match"]),
});

export type SearchAnswer = z.infer<typeof answerSchema>;
export type SearchRequest = z.infer<typeof searchRequestSchema>;
export type SearchResult = z.infer<typeof searchResultSchema>;
export type Movie = z.infer<typeof movieSchema>;

export function titleKey(title: string) {
  return title.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}
