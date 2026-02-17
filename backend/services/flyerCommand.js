const Groq = require("groq-sdk");
const axios = require("axios");
const cheerio = require("cheerio");
const { fetchAllFeeds } = require("../services/rssService");
const {
  Document, Packer, Paragraph, TextRun,
  AlignmentType, UnderlineType, ImageRun
} = require("docx");

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// =====================
// DOWNLOAD GAMBAR DARI URL
// =====================
async function downloadImage(url) {
  try {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 8000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const contentType = response.headers["content-type"] || "image/jpeg";
    if (!contentType.startsWith("image/")) return null;

    const buffer = Buffer.from(response.data);
    // Buang gambar yang terlalu kecil — kemungkinan besar logo/icon (< 20KB)
    if (buffer.length < 20 * 1024) return null;

    return {
      buffer,
      type: contentType.includes("png") ? "png" : "jpg"
    };
  } catch {
    return null;
  }
}

// =====================
// SCRAPE ARTIKEL DARI URL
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

    // Ambil URL gambar berita — filter ketat, buang logo/icon/thumbnail
    const images = [];
    $("img").each((_, el) => {
      const src = $(el).attr("src") || $(el).attr("data-src") || $(el).attr("data-lazy-src") || "";
      if (!src.startsWith("http")) return;

      // Buang yang jelas bukan foto berita
      if (/logo|icon|avatar|sprite|banner|favicon|placeholder|default|blank|dummy|\.gif|\.svg/i.test(src)) return;
      // Buang gambar yang ukurannya kecil (thumbnail/icon) — biasanya ada angka kecil di URL
      if (/[_-](16|24|32|48|64|96|100|120|150)x/i.test(src)) return;
      // Buang gambar dari domain CDN tracking/ads
      if (/doubleclick|googleadservices|googlesyndication|facebook\.com\/tr|analytics/i.test(src)) return;
      // Buang gambar yang path-nya mengandung kata non-foto
      if (/\/ads\/|\/promo\/|\/sponsor\/|\/widget\/|\/watermark\//i.test(src)) return;

      // Prioritaskan gambar dari CDN berita yang dikenal
      if (/asset|photo|foto|media|upload|picture|image|img|content/i.test(src)) {
        images.unshift(src);
      } else {
        images.push(src);
      }
    });

    return {
      content: content.slice(0, 3000),
      images: [...new Set(images)].slice(0, 5)
    };
  } catch (err) {
    console.error("❌ Scrape error:", err.message);
    return { content: "", images: [] };
  }
}

// =====================
// CARI ARTIKEL TERKAIT DARI RSS
// Hanya ambil artikel yang mengandung jenis bencana DAN lokasi yang sama
// =====================
async function findRelatedArticles(disasterType, locationKeywords, excludeUrl, maxArticles = 4) {
  const articles = await fetchAllFeeds();

  const disasterLower = disasterType.toLowerCase();
  const locationLower = locationKeywords.map(k => k.toLowerCase());

  // Kata-kata yang TIDAK BOLEH jadi lokasi keyword (terlalu umum)
  const stopLocationWords = new Set([
    "bencana", "warga", "desa", "kota", "rumah", "jalan", "korban",
    "kepala", "keluarga", "jiwa", "orang", "meter", "titik", "daerah"
  ]);
  const cleanLocation = locationLower.filter(k => k.length > 3 && !stopLocationWords.has(k));

  return articles
    .filter(a => a.link !== excludeUrl)
    .map(a => {
      const text = `${a.title} ${a.content}`.toLowerCase();
      // Wajib ada jenis bencana yang sama
      const hasDisaster = disasterLower ? text.includes(disasterLower) : true;
      // Wajib ada minimal 1 keyword lokasi yang bersih
      const matchedLocation = cleanLocation.filter(k => text.includes(k));
      const hasLocation = matchedLocation.length > 0;
      return { ...a, score: matchedLocation.length, hasDisaster, hasLocation };
    })
    .filter(a => a.hasDisaster && a.hasLocation)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxArticles);
}

// =====================
// GENERATE DRAFT VIA GROQ
// =====================
async function generateDraft(mainArticle, relatedArticles, scrapedContent) {
  const relatedContext = relatedArticles.length > 0
    ? relatedArticles
        .map((a, i) =>
          `[Artikel Terkait ${i + 1}]\nJudul: ${a.title}\nIsi: ${a.content?.slice(0, 400)}\nLink: ${a.link}`
        )
        .join("\n\n")
    : "Tidak ada artikel terkait.";

  const prompt = `Kamu adalah tim kreatif BEM UNTAR (Badan Eksekutif Mahasiswa Universitas Tarumanagara) yang bertugas membuat draft teks untuk flyer Instagram Story kepedulian sosial bencana alam.

Berikut adalah data bencana dari artikel berita:

ARTIKEL UTAMA:
Judul   : ${mainArticle.title}
Sumber  : ${mainArticle.source}
Tanggal : ${mainArticle.pubDate || "tidak diketahui"}
Link    : ${mainArticle.link}
Isi     : ${scrapedContent || mainArticle.content || "tidak ada konten"}

ARTIKEL TERKAIT:
${relatedContext}

---
TUGAS: Buat draft flyer berdasarkan data di atas, dalam format JSON yang ditentukan.

════════════════════════════════════
PANDUAN PENULISAN (BACA SEMUA SEBELUM MENULIS)
════════════════════════════════════

【JUDUL】
- Format: PRAY FOR [NAMA LOKASI TERDAMPAK] — semua huruf kapital
- Nama lokasi bisa berupa nama kelurahan, kecamatan, kabupaten, kota, atau provinsi — gunakan yang paling spesifik dan relevan dengan bencana
- Contoh: "PRAY FOR TAMAN SARI", "PRAY FOR KABUPATEN KUDUS", "PRAY FOR KALIMANTAN SELATAN"
- JANGAN gunakan nama bencana sebagai judul (bukan "PRAY FOR BANJIR GROBOGAN")

【SUB JUDUL】
- Buat 3 pilihan alternatif, masing-masing SATU kalimat singkat (maksimal 10 kata)
- Harus menggambarkan penyebab spesifik atau situasi bencana — bukan pernyataan umum
- Gaya penulisan bervariasi: bisa faktual, bisa sedikit puitis/dramatis
- Contoh faktual: "Curah Hujan Tinggi Jadi Awal Bencana di Kudus", "Intensitas Hujan Tinggi Sebabkan Banjir di Serang"
- Contoh dramatis: "Langit Tambora Kembali Memerah", "Jakarta Barat Kembali Terbakar, Taman Sari Jadi Korban"
- JANGAN buat sub judul yang terlalu umum seperti "Bencana Melanda Wilayah Indonesia"

【PARAGRAF BELASUNGKAWA】
- Tepat SATU kalimat, tidak lebih
- Template BAKU yang wajib diikuti:
  → Untuk banjir/longsor/gempa: "Kami segenap Keluarga Besar Badan Eksekutif Mahasiswa Universitas Tarumanagara (BEM UNTAR), turut berbelasungkawa atas terjadinya bencana [JENIS BENCANA] yang melanda [NAMA WILAYAH LENGKAP]."
  → Untuk kebakaran: "Kami segenap Keluarga Besar Badan Eksekutif Mahasiswa Universitas Tarumanagara (BEM UNTAR), turut berbelasungkawa atas terjadinya kebakaran di [LOKASI DETAIL: nama jalan/kampung, kelurahan, kecamatan, kota]."
  → Untuk bencana ganda (banjir+longsor): "...atas terjadinya bencana [JENIS1] dan [JENIS2] yang melanda [NAMA WILAYAH]."
- Frasa setelah "terjadinya" ini HARUS ditebalkan (masukkan ke kata_tebal)

【PARAGRAF KRONOLOGI】
- Satu paragraf RINGKAS dan PADAT — sampaikan inti saja, jangan bertele-tele
- JANGAN tulis detail teknis yang berlebihan (jam per jam, nama sungai lebih dari 1-2, rincian mikro)
- Pembuka sesuai konteks:
  → Kebakaran: "Pada [HARI], [TANGGAL BULAN TAHUN], sekitar pukul [WAKTU] WIB, telah terjadi kebakaran di [LOKASI DETAIL]."
  → Banjir/longsor: "Pada [HARI], [TANGGAL BULAN TAHUN], bencana [JENIS] menerjang [WILAYAH]."
  → Banjir berlanjut beberapa hari: "Sejak [HARI], [TANGGAL BULAN TAHUN], bencana [JENIS] menerjang..."
- Lanjutkan dengan penyebab singkat: "Banjir terjadi akibat [PENYEBAB UTAMA, 1 kalimat]."
- Tutup dengan data dampak secara BERURUTAN (selalu ikuti urutan ini):
  1. Jumlah terdampak: "Peristiwa tersebut mengakibatkan [X] kepala keluarga atau [Y] jiwa terdampak"
     → Untuk kebakaran tambahkan: "dengan estimasi kerugian mencapai sekitar [X] rupiah"
  2. Korban jiwa:
     → Ada korban: "serta menimbulkan [X] korban jiwa"
     → Tidak ada: "Tidak terdapat korban jiwa"
  3. Luka-luka:
     → Ada luka: "namun [X] orang mengalami luka [ringan/berat]"
     → Tidak ada (gabung dengan poin 2): "Tidak terdapat korban jiwa maupun luka-luka dalam peristiwa ini."
  4. Gangguan yang ditimbulkan (jika ada di artikel):
     → Tulis dalam 1 kalimat terpisah di akhir, contoh:
     → "Sejumlah akses jalan dan transportasi turut terganggu akibat genangan air."
     → "Ratusan siswa terpaksa pindah ruang kelas akibat bangunan sekolah yang terdampak."
     → "Aktivitas warga dan jalur evakuasi terhambat akibat material longsor yang menutup jalan."
     → Jika tidak ada info gangguan di artikel, SKIP poin ini — jangan dikarang.

- CONTOH BAGUS (kebakaran): "Pada Minggu, 16 November 2025, sekitar pukul 16.30 WIB telah terjadi kebakaran di Jalan Tomang Banjir Kanal, Kelurahan Jati Pulo, Kecamatan Palmerah, Jakarta Barat. Kebakaran diduga berawal dari putusnya kabel SUTET yang jatuh ke salah satu rumah warga. Peristiwa tersebut mengakibatkan 100 kepala keluarga atau 350 jiwa terdampak, dengan estimasi kerugian mencapai sekitar 1,3 miliar rupiah. Tidak terdapat korban jiwa, namun 14 orang diketahui mengalami luka ringan."
- CONTOH BAGUS (banjir dengan gangguan): "Sejak Jumat, 9 Januari 2026, bencana banjir dan tanah longsor menerjang 38 desa di Kabupaten Kudus. Banjir terjadi akibat hujan berintensitas tinggi yang menyebabkan luapan sungai ke pemukiman warga. Peristiwa tersebut mengakibatkan 19.847 Kepala Keluarga atau 62.630 jiwa terdampak serta menimbulkan 3 korban jiwa. Sejumlah akses jalan turut terganggu akibat material longsor."

【KATA TEBAL】
Berikut frasa-frasa yang WAJIB ditebalkan (masukkan ke array kata_tebal):
1. Seluruh keterangan setelah "terjadinya" di paragraf belasungkawa — contoh: "bencana banjir dan longsor yang melanda Kabupaten Kudus"
2. Angka jumlah terdampak beserta satuannya — contoh: "19.847 Kepala Keluarga atau 62.630 jiwa"
3. Jumlah korban jiwa — contoh: "3 korban jiwa"
4. Jumlah korban luka — contoh: "14 orang diketahui mengalami luka ringan"
5. Estimasi kerugian — contoh: "estimasi kerugian mencapai sekitar 35 miliar rupiah"
6. Jumlah bangunan/rumah terbakar jika ada — contoh: "ratusan rumah"
7. Nama lokasi spesifik di paragraf kronologi jika penting

【ATURAN UMUM WAJIB】
✗ JANGAN mengarang data. Hanya gunakan fakta dari artikel yang diberikan.
✗ JANGAN menyingkat nama tempat. "Jawa Tengah" bukan "Jateng". "Daerah Istimewa Yogyakarta" bukan "DIY". "Jakarta Barat" bukan "Jakbar".
✗ JANGAN mencampur data dari bencana berbeda. Jika artikel terkait membahas lokasi berbeda, abaikan datanya.
✓ Gunakan nama lokasi yang KONSISTEN di judul, belasungkawa, dan kronologi.
✓ Penulisan angka pakai titik sebagai pemisah ribuan: 19.847 — bukan 19847 atau 19,847.
✓ "link_relevan" HANYA isi dengan link yang membahas bencana PERSIS sama (jenis + lokasi sama). Jika ragu, kosongkan.

════════════════════════════════════
FORMAT JSON (jawab HANYA dengan JSON ini, tanpa teks lain di luar JSON):
════════════════════════════════════
{
  "judul": "PRAY FOR [NAMA LOKASI HURUF KAPITAL]",
  "subjudul_pilihan": [
    "Pilihan sub judul 1 — penyebab/situasi spesifik, maks 10 kata",
    "Pilihan sub judul 2 — gaya berbeda dari pilihan 1",
    "Pilihan sub judul 3 — gaya berbeda lagi"
  ],
  "paragraf_belasungkawa": "Kami segenap Keluarga Besar Badan Eksekutif Mahasiswa Universitas Tarumanagara (BEM UNTAR), turut berbelasungkawa atas terjadinya [FRASA BENCANA + LOKASI LENGKAP].",
  "paragraf_kronologi": "Pada/Sejak [HARI], [TANGGAL BULAN TAHUN], [pembuka kronologi sesuai jenis bencana]. [Penyebab bencana]. [Data dampak: terdampak, korban jiwa, luka-luka, kerugian].",
  "kata_tebal": [
    "frasa setelah terjadinya di belasungkawa",
    "angka KK dan jiwa terdampak",
    "jumlah korban jiwa jika ada",
    "jumlah korban luka jika ada",
    "estimasi kerugian jika ada"
  ],
  "link_relevan": ["hanya link yang benar-benar membahas bencana ini"]
}`;

  const completion = await groq.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    model: "llama-3.3-70b-versatile",
    max_tokens: 1000,
    temperature: 0.1
  });

  const raw = completion.choices[0]?.message?.content?.trim();

  // Ekstrak JSON — Groq kadang nulis teks sebelum atau sesudah JSON
  
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error("❌ Groq tidak return JSON valid:\n", raw);
    throw new Error("Response Groq bukan JSON yang valid");
  }

  const parsed = JSON.parse(jsonMatch[0]);

  // Bersihkan ** markdown dari semua field teks — karna Groq kadang return bold markdown
  function stripMarkdown(str) {
    if (typeof str !== "string") return str;
    return str.replace(/\*\*/g, "").replace(/\*/g, "").trim();
  }

  parsed.paragraf_belasungkawa = stripMarkdown(parsed.paragraf_belasungkawa);
  parsed.paragraf_kronologi    = stripMarkdown(parsed.paragraf_kronologi);
  parsed.judul                 = stripMarkdown(parsed.judul);
  parsed.subjudul_pilihan      = (parsed.subjudul_pilihan || []).map(stripMarkdown);
  parsed.kata_tebal            = (parsed.kata_tebal || []).map(stripMarkdown);

  return parsed;
}

// =====================
// BUAT FILE .DOCX
// Format mengikuti contoh draft BEM UNTAR
// =====================
async function buildDocx(draft, mainArticle, relatedArticles, articleImages) {
  // Render teks dengan bold pada kata-kata penting
  function renderWithBold(text, kataPenting) {
    if (!kataPenting || kataPenting.length === 0) {
      return [new TextRun({ text, size: 24, font: "Times New Roman" })];
    }
    const sorted = [...kataPenting].sort((a, b) => b.length - a.length);
    const runs = [];
    let remaining = text;

    while (remaining.length > 0) {
      let found = false;
      for (const kata of sorted) {
        const idx = remaining.toLowerCase().indexOf(kata.toLowerCase());
        if (idx === 0) {
          runs.push(new TextRun({ text: remaining.slice(0, kata.length), bold: true, size: 24, font: "Times New Roman" }));
          remaining = remaining.slice(kata.length);
          found = true;
          break;
        } else if (idx > 0) {
          runs.push(new TextRun({ text: remaining.slice(0, idx), size: 24, font: "Times New Roman" }));
          runs.push(new TextRun({ text: remaining.slice(idx, idx + kata.length), bold: true, size: 24, font: "Times New Roman" }));
          remaining = remaining.slice(idx + kata.length);
          found = true;
          break;
        }
      }
      if (!found) {
        runs.push(new TextRun({ text: remaining, size: 24, font: "Times New Roman" }));
        break;
      }
    }
    return runs;
  }

  // Download semua gambar secara paralel
  const imageResults = await Promise.all(
    (articleImages || []).map(url => downloadImage(url))
  );
  const validImages = imageResults.filter(Boolean);

  const linkList = [
    mainArticle.link,
    ...(draft.link_relevan || []),
    ...relatedArticles.map(a => a.link)
  ]
    .filter(Boolean)
    .filter((link, idx, arr) => arr.indexOf(link) === idx);

  // Buat paragraf gambar + link untuk setiap referensi foto
  const fotoChildren = [];
  for (let i = 0; i < linkList.length; i++) {
    const img = validImages[i];
    // Link teks dulu
    fotoChildren.push(
      new Paragraph({
        children: [
          new TextRun({
            text: linkList[i],
            size: 20,
            font: "Times New Roman",
            color: "0563C1",
            underline: { type: UnderlineType.SINGLE }
          })
        ],
        spacing: { before: 0, after: 80 }
      })
    );
    // Kalau ada gambar yang berhasil didownload, embed gambarnya
    if (img) {
      fotoChildren.push(
        new Paragraph({
          children: [
            new ImageRun({
              data: img.buffer,
              transformation: { width: 530, height: 354 },
              type: img.type
            })
          ],
          spacing: { before: 0, after: 160 }
        })
      );
    }
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Times New Roman", size: 24 }
        }
      }
    },
    sections: [{
      properties: {
        page: {
          margin: { top: 1440, bottom: 1440, left: 1800, right: 1800 }
        }
      },
      children: [

        // ── JUDUL ──
        new Paragraph({
          children: [
            new TextRun({ text: "Judul: " + draft.judul, bold: true, size: 28, font: "Times New Roman" })
          ],
          spacing: { before: 0, after: 240 }
        }),

        // ── LABEL SUB JUDUL ──
        new Paragraph({
          children: [
            new TextRun({ text: "Sub Judul:", bold: true, size: 24, font: "Times New Roman" })
          ],
          spacing: { before: 120, after: 80 }
        }),

        // ── ISI SUB JUDUL (highlight kuning) ──
        ...(draft.subjudul_pilihan || []).map((s, i) =>
          new Paragraph({
            children: [
              new TextRun({ text: `${i + 1}. ${s}`, size: 24, font: "Times New Roman", highlight: "yellow" })
            ],
            spacing: { before: 0, after: 80 }
          })
        ),

        // ── LABEL ISI ──
        new Paragraph({
          children: [
            new TextRun({ text: "Isi:", bold: true, size: 24, font: "Times New Roman" })
          ],
          spacing: { before: 240, after: 80 }
        }),

        // ── PARAGRAF 1: BELASUNGKAWA ──
        new Paragraph({
          children: renderWithBold(draft.paragraf_belasungkawa, draft.kata_tebal),
          spacing: { before: 0, after: 200 },
          alignment: AlignmentType.JUSTIFIED
        }),

        // ── PARAGRAF 2: KRONOLOGI & DAMPAK ──
        new Paragraph({
          children: renderWithBold(draft.paragraf_kronologi, draft.kata_tebal),
          spacing: { before: 0, after: 240 },
          alignment: AlignmentType.JUSTIFIED
        }),

        // ── PLATFORM ──
        new Paragraph({
          children: [
            new TextRun({ text: "Platform: ", bold: true, size: 24, font: "Times New Roman" }),
            new TextRun({ text: "Story Instagram", size: 24, font: "Times New Roman" })
          ],
          spacing: { before: 120, after: 240 }
        }),

        // ── LABEL REFERENSI FOTO ──
        new Paragraph({
          children: [
            new TextRun({ text: "Referensi Foto:", bold: true, size: 24, font: "Times New Roman" })
          ],
          spacing: { before: 120, after: 120 }
        }),

        // ── LINK + GAMBAR ──
        ...fotoChildren,

      ]
    }]
  });

  return await Packer.toBuffer(doc);
}

// =====================
// MAIN HANDLER
// Trigger: reply pesan alert bot + ketik !flyer
// =====================

async function handleFlyerCommand(message) {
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

  // Kalau tidak ada embed, naik terus sampai ketemu embed (max 3 level)
  // Ini diperlukan karena: Alert → user !summarize → bot summary → user !flyer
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

  const articleUrl = embed.url;
  const articleTitle = embed.title?.replace(/^[\S]+\s/, "") || "";
  const articleSource = embed.fields?.find(f => f.name.includes("Sumber"))?.value || "";
  const articleContent = embed.description?.replace(/\.\.\.$/, "") || "";

  const statusMsg = await message.reply("🔍 Mengambil konten artikel lengkap...");

  try {
    // Step 1: Scrape artikel
    const { content: scrapedContent, images: articleImages } = await scrapeArticle(articleUrl);

    // Step 2: Buat keyword dari judul untuk cari artikel terkait
    const stopWords = new Set([
      "di", "dan", "yang", "ke", "dari", "dengan", "untuk", "pada",
      "akibat", "karena", "oleh", "hingga", "serta", "atau", "ini",
      "itu", "juga", "telah", "sudah", "akan", "bisa", "ada", "tidak"
    ]);
    const keywords = articleTitle
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .filter(w => w.length > 3 && !stopWords.has(w));

    await statusMsg.edit("📰 Mencari artikel terkait dari RSS feeds...");

    // Step 3: Cari artikel terkait
    // Ambil jenis bencana dari embed field untuk filter yang lebih akurat
    const disasterType = embed.fields?.find(f => f.name.includes("Jenis"))?.value?.toLowerCase() || "";
    const relatedArticles = await findRelatedArticles(disasterType, keywords, articleUrl);

    await statusMsg.edit(`✅ ${relatedArticles.length > 0 ? `Ditemukan ${relatedArticles.length} artikel terkait.` : "Tidak ada artikel terkait."} Generating draft...`);

    // Step 4: Generate draft via Groq
    const mainArticle = {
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

    const draft = await generateDraft(mainArticle, relatedArticles, scrapedContent);

    // Step 5: Build .docx
    await statusMsg.edit("📄 Mengunduh gambar dan membuat file dokumen...")
    const docBuffer = await buildDocx(draft, mainArticle, relatedArticles, articleImages);

    // Step 6: Kirim ke Discord
    const filename = `draft_flyer_${draft.judul
      .replace(/^PRAY FOR /, "")
      .replace(/\s+/g, "_")
      .toLowerCase()}.docx`;

    await statusMsg.edit("✅ Draft selesai!");
    await message.channel.send({
      content: `📋 **Draft Flyer Siap!**\n> **${draft.judul}**\n\n*Silakan review dan sesuaikan sebelum digunakan.*`,
      files: [{ attachment: docBuffer, name: filename }]
    });

  } catch (err) {
    console.error("❌ Flyer command error:", err);
    await statusMsg.edit("❌ Gagal generate draft. Coba lagi ya.");
  }
}

module.exports = { handleFlyerCommand };