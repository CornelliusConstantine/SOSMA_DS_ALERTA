const Groq = require("groq-sdk");
const axios = require("axios");
const cheerio = require("cheerio");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

const disasterEmoji = {
  banjir: "🌊",
  kebakaran: "🔥",
  gempa: "🌍",
  longsor: "⛰️",
  angin: "🌪️",
  kekeringan: "🏜️",
};

// =====================
// SCRAPE ARTIKEL
// =====================
async function scrapeArticle(url) {
  try {
    const { data } = await axios.get(url, {
      timeout: 8000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const $ = cheerio.load(data);
    $("script, style, nav, footer, header, aside, .ads").remove();

    const selectors = [
      "article", ".detail__body", ".read__content",
      ".article-content", ".entry-content", ".post-content",
      ".detail-text", "main p"
    ];

    let content = "";
    for (const sel of selectors) {
      const text = $(sel).text().trim();
      if (text.length > 200) { content = text; break; }
    }
    if (!content) {
      content = $("p").map((_, el) => $(el).text().trim()).get().join(" ");
    }

    return content.slice(0, 3000);
  } catch (err) {
    console.error("Scrape error:", err.message);
    return "";
  }
}

// =====================
// GENERATE RINGKASAN VIA GROQ
// =====================
async function generateSummary(article, scrapedContent) {
  const prompt = `Kamu adalah analis bencana alam yang bertugas meringkas artikel berita bencana secara akurat dan singkat.

Artikel:
Judul   : ${article.title}
Sumber  : ${article.source}
Tanggal : ${article.pubDate || "tidak diketahui"}
Isi     : ${scrapedContent || article.content || "tidak ada konten"}

Ekstrak informasi berikut dari artikel, lalu jawab HANYA dalam format JSON ini tanpa teks lain:
{
  "jenis": "jenis bencana satu kata lowercase (banjir/kebakaran/gempa/longsor/angin/kekeringan/lainnya)",
  "lokasi": "lokasi lengkap tanpa singkatan, dari yang paling spesifik hingga provinsi",
  "lokasi_singkat": "nama lokasi singkat untuk judul, cukup nama kabupaten/kota/wilayah utama saja tanpa provinsi. Contoh: 'Grobogan', 'Taman Sari', 'Kalimantan Selatan'",
  "waktu": "hari, tanggal bulan tahun, pukul XX.XX WIB — jika tidak ada jam tulis tanggalnya saja",
  "penyebab": "penyebab utama singkat 1 kalimat — null jika tidak disebutkan",
  "terdampak": "X KK / Y jiwa — null jika tidak ada",
  "korban_jiwa": "X orang meninggal — tulis 'Tidak ada' jika tidak ada korban jiwa",
  "luka": "X orang luka ringan/berat — tulis 'Tidak ada' jika tidak ada",
  "kerusakan": "deskripsi singkat kerusakan fisik (rumah, bangunan, luas area) — null jika tidak ada",
  "kerugian": "estimasi kerugian dalam rupiah — null jika tidak disebutkan",
  "pengungsi": "X KK / Y jiwa mengungsi — null jika tidak ada",
  "gangguan": ["gangguan 1 yang ditimbulkan", "gangguan 2"],
  "status": "status penanganan singkat misal 'Status darurat bencana ditetapkan' / 'Proses evakuasi berlangsung' — null jika tidak disebutkan"
}

Aturan:
- Jangan mengarang data. Jika tidak ada dalam artikel tulis null atau array kosong [].
- Jangan singkat nama tempat. Tulis lengkap selalu.
- Angka pakai titik sebagai pemisah ribuan: 19.847 bukan 19847.`;

  const completion = await groq.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    model: "llama-3.3-70b-versatile",
    max_tokens: 600,
    temperature: 0.1
  });

  const raw = completion.choices[0]?.message?.content?.trim();
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Groq tidak return JSON valid");

  return JSON.parse(jsonMatch[0]);
}

// =====================
// FORMAT OUTPUT DISCORD
// =====================

function formatSummary(summary, article) {
  const emoji = disasterEmoji[summary.jenis] || "⚠️";

  // Helper: skip jika null/undefined/string "null"
  function val(v) {
    if (!v || v === "null" || v === "Tidak ada" && false) return null;
    return v;
  }

  const lines = [];

  lines.push(`${emoji} **RINGKASAN BENCANA ${summary.jenis.toUpperCase()} ${summary.lokasi_singkat?.toUpperCase() || ""}** ${emoji}`);
  lines.push(``);
  lines.push(`**Jenis**    : ${summary.jenis.charAt(0).toUpperCase() + summary.jenis.slice(1)}`);
  lines.push(`**Lokasi**   : ${summary.lokasi}`);
  lines.push(`**Waktu**    : ${summary.waktu}`);
  if (val(summary.penyebab))  lines.push(`**Penyebab** : ${summary.penyebab}`);

  lines.push(``);
  lines.push(`**DAMPAK**`);
  if (val(summary.terdampak)) lines.push(`Terdampak  : ${summary.terdampak}`);
  if (val(summary.pengungsi)) lines.push(`Mengungsi  : ${summary.pengungsi}`);

  // Korban & luka — hanya tampilkan kalau ada data (bukan null)
  if (val(summary.korban_jiwa)) lines.push(`Korban     : ${summary.korban_jiwa}`);
  if (val(summary.luka))        lines.push(`Luka       : ${summary.luka}`);
  if (val(summary.kerusakan))   lines.push(`Kerusakan  : ${summary.kerusakan}`);
  if (val(summary.kerugian))    lines.push(`Kerugian   : ${summary.kerugian}`);

  if (summary.gangguan && summary.gangguan.length > 0) {
    lines.push(``);
    lines.push(`**GANGGUAN**`);
    summary.gangguan.forEach(g => lines.push(`- ${g}`));
  }

  if (val(summary.status)) {
    lines.push(``);
    lines.push(`**Status**   : ${summary.status}`);
  }

  lines.push(``);
  lines.push(`Sumber : ${article.source}`);
  // Pakai <link> biar Discord tidak embed preview
  lines.push(`Link   : <${article.link}>`);
  lines.push(``);
  lines.push(`*Perlu dibuat flyer? Reply pesan ini dengan \`!flyer\`*`);

  return lines.join("\n");
}

// =====================
// MAIN HANDLER
// Trigger: reply pesan alert bot + ketik !summarize
// =====================
async function handleSummarizeCommand(message) {
  const referenced = message.reference
    ? await message.channel.messages.fetch(message.reference.messageId).catch(() => null)
    : null;

  if (!referenced) {
    return message.reply("⚠️ Gunakan command ini dengan **me-reply** salah satu pesan alert bencana dari bot.");
  }

  if (referenced.author.id !== message.client.user.id) {
    return message.reply("⚠️ Reply ke pesan alert dari bot dulu ya, bukan pesan lain.");
  }

  let embed = referenced.embeds?.[0];

  if (!embed) {
    let current = referenced;
    for (let i = 0; i < 3; i++) {
      if (!current.reference?.messageId) break;
      const parent = await message.channel.messages
        .fetch(current.reference.messageId)
        .catch(() => null);
      if (!parent) break;
      if (parent.embeds?.[0]) { embed = parent.embeds[0]; break; }
      current = parent;
    }
  }

  if (!embed) {
    return message.reply("⚠️ Tidak ditemukan data embed bencana. Pastikan kamu me-reply pesan alert atau ringkasan dari bot.");
  }

  const articleUrl    = embed.url;
  const articleTitle  = embed.title?.replace(/^[\S]+\s/, "") || "";
  const articleSource = embed.fields?.find(f => f.name.includes("Sumber"))?.value || "";
  const articleContent = embed.description?.replace(/\.\.\.$/, "") || "";

  const statusMsg = await message.reply("🔍 Menganalisis artikel...");

  try {
    const scrapedContent = await scrapeArticle(articleUrl);

    const article = {
      title: articleTitle,
      source: articleSource,
      content: articleContent,
      link: articleUrl,
      pubDate: embed.timestamp
        ? new Date(embed.timestamp).toLocaleDateString("id-ID", {
            weekday: "long", year: "numeric", month: "long", day: "numeric"
          })
        : null
    };

    const summary = await generateSummary(article, scrapedContent);
    const text = formatSummary(summary, article);
    await statusMsg.edit(text);

  } catch (err) {
    console.error("❌ Summarize command error:", err);
    await statusMsg.edit("❌ Gagal menganalisis artikel. Coba lagi ya.");
  }
}

module.exports = { handleSummarizeCommand };