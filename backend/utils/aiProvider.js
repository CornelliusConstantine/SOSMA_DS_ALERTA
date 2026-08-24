const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Helper sleep function for retry delays
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Utility untuk menghasilkan JSON menggunakan Google Gemini API.
 * Dilengkapi dengan:
 * 1. Urutan model ringan & cepat (gemini-2.5-flash-lite) untuk meminimalisir rate-limit & 503.
 * 2. Automatic Retry dengan Exponential Backoff saat server Google sibuk (503 / 429).
 */
async function generateJson(prompt, options = {}) {
  const geminiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";

  if (!geminiKey) {
    throw new Error("⚠️ GEMINI_API_KEY belum diisi di file .env! Dapatkan key gratis di https://aistudio.google.com/app/apikey");
  }

  const genAI = new GoogleGenerativeAI(geminiKey);
  const modelsToTry = options.model 
    ? [options.model] 
    : ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-3.5-flash-lite"];

  let lastErr = null;

  for (const modelName of modelsToTry) {
    // Retry hingga 3 kali per model jika terkena 503 / 429
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: {
            responseMimeType: "application/json",
            temperature: options.temperature ?? 0.1
          }
        });

        const result = await model.generateContent(prompt);
        const text = result.response.text().trim();

        try {
          return JSON.parse(text);
        } catch (e) {
          const match = text.match(/\{[\s\S]*\}/);
          if (match) return JSON.parse(match[0]);
          throw new Error("Response dari Gemini bukan JSON yang valid: " + text);
        }

      } catch (err) {
        lastErr = err;
        const msg = err.message || "";
        const isRateLimitOrServerError = msg.includes("503") || msg.includes("429") || msg.includes("high demand") || msg.includes("ResourceExhausted");
        
        if (isRateLimitOrServerError && attempt < 3) {
          const delay = attempt * 2000; // 2s, 4s delay
          console.warn(`⚠️ Gemini (${modelName}) sibuk/rate limit. Retrying (${attempt}/3) dalam ${delay}ms...`);
          await sleep(delay);
          continue;
        }

        if (msg.includes("404") || msg.includes("not found")) {
          // Model tidak tersedia untuk API key ini, coba model berikutnya
          break;
        }

        if (isRateLimitOrServerError) {
          console.warn(`⚠️ Model ${modelName} masih sibuk setelah 3x retry, beralih ke model alternatif...`);
          break;
        }

        throw err;
      }
    }
  }

  throw lastErr;
}

module.exports = { generateJson };
