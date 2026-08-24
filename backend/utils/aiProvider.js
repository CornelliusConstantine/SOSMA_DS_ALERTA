const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Utility untuk menghasilkan JSON menggunakan Google Gemini API.
 * Menggunakan model Gemini yang aktif (gemini-2.5-flash, gemini-flash-latest, dll).
 */
async function generateJson(prompt, options = {}) {
  const geminiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";

  if (!geminiKey) {
    throw new Error("⚠️ GEMINI_API_KEY belum diisi di file .env! Dapatkan key gratis di https://aistudio.google.com/app/apikey");
  }

  const genAI = new GoogleGenerativeAI(geminiKey);
  const modelsToTry = options.model 
    ? [options.model] 
    : ["gemini-2.5-flash", "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash-lite"];

  let lastErr = null;
  for (const modelName of modelsToTry) {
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
      if (err.message?.includes("404") || err.message?.includes("not found")) {
        continue;
      }
      throw err;
    }
  }

  throw lastErr;
}

module.exports = { generateJson };
