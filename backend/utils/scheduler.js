const { fetchAllFeeds } = require("../services/rssService");
const { classifyArticles } = require("./disasterFilter");
const { sendDisasterAlert } = require("../services/discordService"); // ← Discord
const { isRealDisasterNews } = require("../services/groqFilter");

const sentArticles = new Set();

async function checkAndAlert() {
  console.log("🔍 Checking RSS feeds...");

  try {
    const articles = await fetchAllFeeds();
    const disasterNews = classifyArticles(articles);

    console.log(`📰 ${disasterNews.length} artikel lolos filter keyword`);

    for (const article of disasterNews) {
      if (sentArticles.has(article.link)) continue;

      console.log(`🤖 Checking with Groq: ${article.title}`);
      const isReal = await isRealDisasterNews(article);

      if (!isReal) {
        console.log(`⏭️  Skipped: ${article.title}`);
        sentArticles.add(article.link);
        continue;
      }

      await sendDisasterAlert(article);
      sentArticles.add(article.link);
      console.log(`✅ Sent: ${article.title}`);

      // 3 secs timeout
      await new Promise(r => setTimeout(r, 3000));
    }

  } catch (err) {
    console.error("❌ Scheduler error:", err.message);
  }
}

function startScheduler(intervalMinutes = 5) {
  console.log(`🕐 Scheduler started, checking every ${intervalMinutes} minutes`);
  checkAndAlert();
  setInterval(checkAndAlert, intervalMinutes * 60 * 1000);
}

module.exports = { startScheduler };