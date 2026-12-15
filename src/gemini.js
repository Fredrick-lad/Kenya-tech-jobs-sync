import { env, SETTINGS } from "./config.js";
import { fetchWithTimeout, sleep } from "./utils.js";

const isRetryable = (status, text = "") =>
  status === 503 || status === 429 || /UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED/i.test(text);

// Tries each configured model in order. Any failure on one model (including a bad model name)
// falls through to the next; only transient errors are retried on the same model.
export async function callGeminiJson(systemInstruction, userPrompt, responseSchema) {
  let lastError = null;

  for (const model of SETTINGS.geminiModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      let res;
      try {
        res = await fetchWithTimeout(
          endpoint,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents: [{ role: "user", parts: [{ text: userPrompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.2,
                ...(responseSchema ? { responseSchema } : {}),
              },
            }),
          },
          90000
        );
      } catch (err) {
        lastError = new Error(`Gemini ${model} network error: ${err.message}`);
        await sleep(1500 * attempt);
        continue;
      }

      if (res.ok) {
        const data = await res.json();
        const raw = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
        try {
          return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, ""));
        } catch (err) {
          lastError = new Error(`Gemini ${model} returned invalid JSON: ${err.message}`);
          break; // try the next model
        }
      }

      const errText = await res.text();
      lastError = new Error(`Gemini ${model} failed (${res.status}): ${errText.slice(0, 300)}`);
      if (!isRetryable(res.status, errText)) break; // next model

      if (attempt < 3) {
        const delay = 1500 * 2 ** (attempt - 1);
        console.warn(`Transient Gemini error (${res.status}) on ${model}; retrying in ${delay}ms`);
        await sleep(delay);
      }
    }
    console.warn(`Model ${model} unavailable; trying next model if any.`);
  }

  throw lastError || new Error("Gemini failed across all configured models.");
}
