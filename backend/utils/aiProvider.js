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
 * 1. Model Rotation (gemini-2.5-flash-lite -> gemini-2.5-flash -> gemini-flash-latest) untuk membagi kuota 15 RPM.
 * 2. Automatic Quota Failover saat satu model mencapai limit 429.
 */
async function generateJson(prompt, options = {}) {
  const geminiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";

  if (!geminiKey) {
    throw new Error("⚠️ GEMINI_API_KEY belum diisi di file .env! Dapatkan key gratis di https://aistudio.google.com/app/apikey");
  }

  const genAI = new GoogleGenerativeAI(geminiKey);
  const modelsToTry = options.model 
    ? [options.model] 
    : ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite"];

  let lastErr = null;

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= 2; attempt++) {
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
        
        // 429 Rate Limit / Quota Exceeded -> Langsung switch ke model berikutnya (kuota terpisah)
        if (msg.includes("429") || msg.includes("Quota exceeded") || msg.includes("ResourceExhausted")) {
          console.warn(`⚠️ Kuota 15 RPM tercapai untuk ${modelName}. Mengalihkan ke model alternatif...`);
          break; // Beralih langsung ke model selanjutnya
        }

        // 503 Server Busy -> Retry singkat
        if (msg.includes("503") || msg.includes("high demand")) {
          if (attempt < 2) {
            console.warn(`⚠️ Gemini (${modelName}) 503 sibuk. Retrying dalam 2000ms...`);
            await sleep(2000);
            continue;
          }
          break;
        }

        if (msg.includes("404") || msg.includes("not found")) {
          break;
        }

        throw err;
      }
    }
  }

  throw lastErr;
}

module.exports = { generateJson };
