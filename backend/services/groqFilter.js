const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

async function isRealDisasterNews(article) {
  const prompt = `Kamu adalah filter berita bencana alam Indonesia.

Tugasmu: Tentukan apakah artikel berikut adalah berita tentang KEJADIAN BENCANA yang sedang terjadi atau baru saja terjadi.

Jawab HANYA dengan "YA" atau "TIDAK". Jangan tambahkan kata-kata lain.

Kriteria LOLOS (jawab YA):
- Bencana sedang terjadi atau baru terjadi (banjir, gempa, kebakaran, longsor, tsunami, puting beliung)
- Ada korban, kerusakan, atau warga terdampak
- Ada evakuasi atau pengungsian

Kriteria TIDAK LOLOS (jawab TIDAK):
- Berita pemulihan/penanganan pasca bencana
- Berita investigasi/sidang/hukum terkait bencana
- Berita profil orang atau pejabat
- Berita kunjungan pejabat ke lokasi bencana
- Berita opini, analisis, atau kilas balik
- Berita yang hanya menyebut kata bencana tapi bukan kejadian nyata
- Berita bisnis/ekonomi yang kebetulan menyebut bencana

Artikel:
Judul: ${article.title}
Konten: ${article.content}

Jawaban (YA/TIDAK):`;

  try {
    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.1-8b-instant",
      max_tokens: 5,
      temperature: 0
    });

    const response = completion.choices[0]?.message?.content?.trim().toUpperCase();
    console.log(`🤖 Groq response: ${response}`);
    return response.startsWith("YA");

  } catch (err) {
    console.error("❌ Groq error:", err.message);
    // Kalau Groq error, loloskan artikel biar tidak ada yang terlewat
    return true;
  }
}

module.exports = { isRealDisasterNews };