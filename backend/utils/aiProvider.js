const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Utility untuk menghasilkan JSON menggunakan Google Gemini API (gemini-1.5-flash).
 */
async function generateJson(prompt, options = {}) {
  const geminiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";

  if (!geminiKey) {
    throw new Error("⚠️ GEMINI_API_KEY belum diisi di file .env! Dapatkan key gratis di https://aistudio.google.com/app/apikey");
  }

  const genAI = new GoogleGenerativeAI(geminiKey);
  const modelName = options.model || "gemini-1.5-flash";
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
  } catch (err) {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error("Response dari Gemini bukan JSON yang valid: " + text);
  }
}

module.exports = { generateJson };
