const { fetchAllFeeds } = require("../services/rssService");
const { classifyArticles } = require("./disasterFilter");
const { sendDisasterAlert } = require("../services/discordService");
const { analyzeArticle } = require("../services/geminiFilter");
const { loadSentArticles, saveSentArticles } = require("./sentArticlesStore");

// load dari file saat bot start
const sentArticles = loadSentArticles();
let intervalMinutes = 15;

async function checkAndAlert() {
  const now = new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" });
  console.log(`\n🔍 [${now}] Checking RSS feeds...`);

  try {
    const articles = await fetchAllFeeds();
    console.log(`📥 Total artikel dari RSS: ${articles.length}`);

    const disasterNews = classifyArticles(articles);
    console.log(`🔎 Lolos filter keyword: ${disasterNews.length} artikel`);

    if (disasterNews.length === 0) {
      console.log("✨ Tidak ada berita bencana baru saat ini.");
      return;
    }

    const newArticles = disasterNews.filter(a => !sentArticles.has(a.link));
    console.log(`🆕 Artikel baru (belum diproses): ${newArticles.length}`);

    if (newArticles.length === 0) {
      console.log("✨ Semua artikel sudah pernah diproses sebelumnya.");
      return;
    }

    // Batasi maks 8 artikel per siklus agar tidak melebihi 15 RPM gratis Gemini
    const batchToProcess = newArticles.slice(0, 8);
    let sentCount = 0;
    let skippedCount = 0;

    for (const article of batchToProcess) {
      console.log(`🤖 Analyzing with Gemini AI: ${article.title}`);
      const { isDisaster, impact } = await analyzeArticle(article);

      if (!isDisaster) {
        console.log(`⏭️  Skipped (bukan bencana aktif): ${article.title}`);
        sentArticles.add(article.link);
        skippedCount++;
        await new Promise(r => setTimeout(r, 4500));
        continue;
      }

      await sendDisasterAlert({ ...article, impact });
      sentArticles.add(article.link);
      console.log(`✅ Sent: ${article.title}`);
      sentCount++;

      await new Promise(r => setTimeout(r, 4500));
    }

    // 
    saveSentArticles(sentArticles);
    console.log(`💾 sentArticles disimpan (${sentArticles.size} total)`);

    console.log(`\n📊 Ringkasan: ${sentCount} dikirim, ${skippedCount} dilewati`);
    if (sentCount === 0) {
      console.log("✨ Tidak ada berita bencana aktif yang perlu dikirim.");
    }

  } catch (err) {
    console.error("❌ Scheduler error:", err.message);
  } finally {
    const nextTime = new Date(Date.now() + intervalMinutes * 60 * 1000)
      .toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" });
    console.log(`⏰ Cek berikutnya pukul ${nextTime}`);
    setTimeout(checkAndAlert, intervalMinutes * 60 * 1000);
  }
}

function startScheduler(minutes = 15) {
  intervalMinutes = minutes;
  console.log(`🕐 Scheduler started, checking every ${intervalMinutes} minutes`);
  checkAndAlert();
}

module.exports = { startScheduler };