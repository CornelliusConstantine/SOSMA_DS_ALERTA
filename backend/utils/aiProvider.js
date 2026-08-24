const { GoogleGenerativeAI } = require("@google/generative-ai");
const Groq = require("groq-sdk");

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Utility cerdas penyedia AI (Groq & Gemini).
 * Memungkinkan penggunaan Groq untuk Filter (kecepatan kilat & RPM tinggi) 
 * dan Gemini untuk Summarize & Flyer.
 */
async function generateJson(prompt, options = {}) {
  const geminiKey = process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.trim() : "";
  const groqKey = process.env.GROQ_API_KEY ? process.env.GROQ_API_KEY.trim() : "";

  const preferredProvider = options.provider || "auto";

  // Opsi 1: Coba Groq jika diminta/ditentukan atau tersedia
  if ((preferredProvider === "groq" || preferredProvider === "auto") && groqKey) {
    try {
      const groq = new Groq({ apiKey: groqKey });
      const groqModels = options.model && !options.model.includes("gemini")
        ? [options.model]
        : ["llama-3.1-8b-instant", "llama-3.3-70b-versatile", "openai/gpt-oss-20b", "openai/gpt-oss-120b"];

      const groqMaxTokens = Math.max(options.maxTokens || 1000, 2048);

      for (const modelName of groqModels) {
        try {
          const completion = await groq.chat.completions.create({
            messages: [
              { role: "system", content: "You are a specialized JSON assistant. Always respond ONLY with valid raw JSON." },
              { role: "user", content: prompt }
            ],
            model: modelName,
            max_tokens: groqMaxTokens,
            temperature: options.temperature ?? 0.1
          });

          const raw = completion.choices[0]?.message?.content?.trim() || "";
          const match = raw.match(/\{[\s\S]*\}/);
          if (match) {
            const cleanText = match[0].replace(/```json|```/g, "").trim();
            return JSON.parse(cleanText);
          }
        } catch (err) {
          const msg = err.message || "";
          if (
            msg.includes("404") ||
            msg.includes("model_not_found") ||
            msg.includes("decommissioned") ||
            msg.includes("json_validate_failed") ||
            msg.includes("max completion tokens")
          ) {
            console.warn(`⚠️ Groq (${modelName}) warning: ${msg.slice(0, 80)}. Mencoba model Groq berikutnya...`);
            continue;
          }
          throw err;
        }
      }
    } catch (err) {
      if (preferredProvider === "groq" && !geminiKey) throw err;
      console.warn("⚠️ Groq gagal, mengalihkan ke Gemini...", err.message);
    }
  }

  // Opsi 2: Coba Gemini jika Groq tidak digunakan/gagal atau Gemini diutamakan
  if (geminiKey) {
    const genAI = new GoogleGenerativeAI(geminiKey);
    const geminiModels = options.model && options.model.includes("gemini")
      ? [options.model]
      : ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"];

    let lastErr = null;
    for (const modelName of geminiModels) {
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
          const match = text.match(/\{[\s\S]*\}/);
          if (match) return JSON.parse(match[0]);

        } catch (err) {
          lastErr = err;
          const msg = err.message || "";
          if (msg.includes("429") || msg.includes("Quota exceeded")) break;
          if (msg.includes("503") && attempt < 2) {
            await sleep(1500);
            continue;
          }
          if (msg.includes("404")) break;
          throw err;
        }
      }
    }
    throw lastErr;
  }

  throw new Error("⚠️ Tidak ada API Key (GEMINI_API_KEY / GROQ_API_KEY) yang terdeteksi di file .env");
}

module.exports = { generateJson };
