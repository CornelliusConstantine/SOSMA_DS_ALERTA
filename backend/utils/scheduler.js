const { fetchAllFeeds } = require("../services/rssService");
const { classifyArticles } = require("./disasterFilter");
const { sendDisasterAlert } = require("../services/telegramService");
const { isRealDisasterNews } = require("../services/groqFilter"); // ← ganti ke Groq

const sentArticles = new Set(); // Menyimpan link yang sudah dikirim

async function checkAndAlert() {
  console.log("🔍 Checking RSS feeds...");

  try {
    const articles = await fetchAllFeeds();
    const disasterNews = classifyArticles(articles);

    console.log(`📰 ${disasterNews.length} artikel lolos filter keyword`);

    for (const article of disasterNews) {
      // Cek apakah artikel sudah pernah dikirim
      if (sentArticles.has(article.link)) continue;

      // Filter dengan Gemini AI
      console.log(`🤖 Checking with Gemini: ${article.title}`);
      const isReal = await isRealDisasterNews(article);

      if (!isReal) {
        console.log(`⏭️ Skipped (not real disaster): ${article.title}`);
        sentArticles.add(article.link); // Tandai sudah diproses
        continue;
      }

      // Kirim ke Telegram
      await sendDisasterAlert(article);
      sentArticles.add(article.link);
      console.log(`✅ Sent: ${article.title}`);

      // Jeda 3 detik antar pesan agar tidak spam
      await new Promise(r => setTimeout(r, 3000));
    }

  } catch (err) {
    console.error("❌ Scheduler error:", err.message);
  }
}

function startScheduler(intervalMinutes = 5) {
  console.log(`🕐 Scheduler started, checking every ${intervalMinutes} minutes`);
  checkAndAlert(); // Langsung cek saat pertama jalan
  setInterval(checkAndAlert, intervalMinutes * 60 * 1000);
}

module.exports = { startScheduler };