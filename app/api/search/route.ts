import { geminiResponseSchema, moviePrompt } from "../../../lib/prompt";
import { searchRequestSchema, searchResultSchema, titleKey } from "../../../lib/search";

export const maxDuration = 30;
const requestLimit = 32_768;
const responseLimit = 65_536;

function failure(status: number, error: string) {
  return Response.json({ error }, { status });
}

async function readText(body: ReadableStream<Uint8Array> | null, limit: number) {
  if (!body) throw new SyntaxError("Missing body");
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let result = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return result + decoder.decode();
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new RangeError("Body too large");
      }
      result += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") return failure(415, "Send the search as JSON.");

  let input: unknown;
  try {
    input = JSON.parse(await readText(request.body, requestLimit));
  } catch (error) {
    return error instanceof RangeError
      ? failure(413, "That search is too large. Try fewer details.")
      : failure(400, "The search could not be read.");
  }

  const search = searchRequestSchema.safeParse(input);
  if (!search.success) return failure(400, "Enter a description of 8–2,000 characters and check your follow-up details.");

  const key = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim().replace(/^models\//, "");
  if (!key || !model || !/^[a-zA-Z0-9_.-]+$/.test(model)) {
    return failure(503, "AI search needs a Gemini API key and model configured on the server.");
  }

  try {
    const upstream = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: moviePrompt }] },
          contents: [{ role: "user", parts: [{ text: JSON.stringify(search.data) }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: geminiResponseSchema,
            maxOutputTokens: 4096,
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(24_000),
      },
    );

    if (upstream.status === 429) {
      return failure(429, "The AI search quota has been reached. Try again later. Your clues are still here.");
    }
    if ([400, 401, 403, 404].includes(upstream.status)) {
      return failure(503, "Gemini could not use the configured key or model. Check the server configuration.");
    }
    if (!upstream.ok) return failure(502, "Gemini is temporarily unavailable. Try again in a moment.");

    const envelope = JSON.parse(await readText(upstream.body, responseLimit));
    const candidate = envelope?.candidates?.[0];
    if (envelope?.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY") {
      return failure(422, "The AI service could not process these clues. Try rephrasing the scene.");
    }
    const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
    const content = parts
      .filter((part: { text?: unknown; thought?: boolean } | null) => part && !part.thought && typeof part.text === "string")
      .map((part: { text: string }) => part.text)
      .join("");
    const result = searchResultSchema.safeParse(JSON.parse(content));
    if (!result.success) return failure(502, "Gemini returned an incomplete result. Please try again.");

    const seen = new Set(search.data.excludedTitles.map(titleKey));
    const matches = result.data.matches.filter(({ title }) => {
      const normalized = titleKey(title);
      if (!normalized || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
    const question = result.data.followUp;
    const followUp = question && !search.data.answers.some(
      (answer) => titleKey(answer.question) === titleKey(question.question),
    ) ? question : null;
    const status = matches.length ? "matches_found"
      : followUp ? "needs_more_details" : "no_match";

    return Response.json({ ...result.data, matches, followUp, status });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      return failure(504, "Gemini took too long. Try again with the same clues.");
    }
    if (error instanceof SyntaxError || error instanceof RangeError) {
      return failure(502, "Gemini returned an unreadable result. Please try again.");
    }
    return failure(502, "Gemini could not be reached. Try again in a moment.");
  }
}
