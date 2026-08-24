const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

async function analyzeArticle(article) {
  const prompt = `Kamu adalah analis berita bencana alam Indonesia yang sangat ketat.

Tugasmu: Tentukan apakah artikel ini melaporkan KEJADIAN BENCANA YANG SEDANG atau BARU TERJADI.

PENTING: Kamu harus sangat ketat. Kalau ragu, jawab isDisaster: false.

LOLOS (isDisaster: true) HANYA jika SEMUA kriteria ini terpenuhi:
- Bencana baru terjadi dalam 1-2 hari terakhir
- Fokus utama artikel adalah KEJADIAN bencananya, bukan siapa yang datang atau apa yang dilakukan setelahnya
- Ada evakuasi, pengungsian, atau warga terpaksa meninggalkan rumah
- Berdampak pada lebih dari 1 keluarga/rumah

TIDAK LOLOS (isDisaster: false) jika artikel tentang:
- Judul atau isi fokus pada kunjungan/tinjauan pejabat (presiden, menteri, gubernur, bupati, ketua MPR, kapolri, dll) ke lokasi bencana
- Investigasi, sidang, pemeriksaan saksi, atau proses hukum
- Operasi pencarian/penyelamatan yang sudah selesai atau ditutup
- Pemulihan, pembersihan, atau rehabilitasi pasca bencana
- Penyaluran bantuan atau distribusi logistik
- Pencemaran lingkungan akibat bencana yang sudah terjadi
- Profil orang, wawancara, atau kesaksian masa lalu
- Analisis, opini, atau pelajaran dari bencana
- Berita sejarah atau bencana yang terjadi lebih dari 3 hari lalu
- Berita tindak lanjut apapun setelah bencana terjadi

CONTOH TIDAK LOLOS:
- "Ketua MPR Tinjau Bencana Tanah Bergerak di Tegal" → TIDAK LOLOS (fokus ke kunjungan pejabat)
- "Kapolri Salurkan Bantuan ke Korban Banjir" → TIDAK LOLOS (fokus ke bantuan)
- "Basarnas Tutup Operasi Pencarian Korban Longsor" → TIDAK LOLOS (pasca bencana)
- "Tsunami 100 Meter Hantam Ambon 352 Tahun Lalu" → TIDAK LOLOS (sejarah)

CONTOH LOLOS:
- "Banjir Merendam 17 Desa di Jember, 3.944 KK Terdampak" → LOLOS
- "Longsor Timpa 3 Rumah di Puncak, Belasan Keluarga Mengungsi" → LOLOS
- "Gempa M5,2 Mengguncang Sulawesi, Warga Berlarian" → LOLOS

Artikel:
Judul: ${article.title}
Konten: ${article.content}

Jawab HANYA dengan JSON berikut, tanpa teks lain:
{
  "isDisaster": true/false,
  "terdampak": "angka dan satuan jika ada, contoh: 3.944 KK atau 1.505 orang, null jika tidak ada",
  "korban": "jumlah korban jiwa jika ada, contoh: 2 orang meninggal, null jika tidak ada",
  "pengungsi": "jumlah pengungsi jika ada, contoh: 200 jiwa mengungsi, null jika tidak ada"
}`;

  try {
    const completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      max_tokens: 300,
      temperature: 0
    });

    const raw = completion.choices[0]?.message?.content?.trim();
    console.log(`🤖 Groq response: ${raw}`);

    // parse JSON response
    const clean = raw.replace(/```json|```/g, "").trim();
    const result = JSON.parse(clean);

    return {
      isDisaster: result.isDisaster === true,
      impact: {
        terdampak: result.terdampak || null,
        korban: result.korban || null,
        pengungsi: result.pengungsi || null
      }
    };

  } catch (err) {
    console.error("❌ Groq error:", err.message);
    // kalau error, loloskan artikel tanpa data dampak
    return {
      isDisaster: true,
      impact: { terdampak: null, korban: null, pengungsi: null }
    };
  }
}

module.exports = { analyzeArticle };