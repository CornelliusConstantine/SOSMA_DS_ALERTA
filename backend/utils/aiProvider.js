const { GoogleGenerativeAI } = require("@google/generative-ai");
const Groq = require("groq-sdk");

/**
 * Utility untuk menghasilkan JSON dari LLM.
 * Menggunakan Google Gemini API (gemini-1.5-flash) jika GEMINI_API_KEY tersedia.
 * Fallback ke Groq (llama3-70b-8192) jika GROQ_API_KEY tersedia.
 */
async function generateJson(prompt, options = {}) {
  const geminiKey = process.env.GEMINI_API_KEY;
  const groqKey = process.env.GROQ_API_KEY;

  if (geminiKey) {
    const genAI = new GoogleGenerativeAI(geminiKey);
    const modelName = options.geminiModel || "gemini-1.5-flash";
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: options.temperature ?? 0.1
      }
    });

    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();
    return JSON.parse(text);
  } else if (groqKey) {
    const groq = new Groq({ apiKey: groqKey });
    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: options.groqModel || "llama3-70b-8192",
      response_format: { type: "json_object" },
      max_tokens: options.maxTokens || 2000,
      temperature: options.temperature ?? 0.1
    });

    const raw = completion.choices[0]?.message?.content?.trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("Response AI bukan JSON yang valid");
    return JSON.parse(jsonMatch[0]);
  } else {
    throw new Error("API Key untuk Gemini (GEMINI_API_KEY) atau Groq (GROQ_API_KEY) tidak ditemukan di file .env");
  }
}

module.exports = { generateJson };
