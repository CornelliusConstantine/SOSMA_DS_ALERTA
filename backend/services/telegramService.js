const axios = require("axios");

const BOT_TOKEN = process.env.BOT_TOKEN;
const CHAT_ID = process.env.CHAT_ID;

async function sendDisasterAlert(article) {
  const emoji = {
    banjir: "🌊",
    gempa: "🌍",
    kebakaran: "🔥",
    lainnya: "⚠️"
  };

  const icon = emoji[article.disasterType] || "⚠️";

  const message = `
${icon} *PERINGATAN BENCANA*
${icon} *${article.disasterType.toUpperCase()}*

📰 *${article.title}*

📍 Lokasi: ${article.locationTag}
🕐 Waktu: ${article.pubDate}
🔗 [Baca Selengkapnya](${article.link})

_Sumber: ${article.source}_
  `.trim();

  await axios.post(
    `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`,
    {
      chat_id: CHAT_ID,
      text: message,
      parse_mode: "Markdown",
      disable_web_page_preview: false
    }
  );
}

module.exports = { sendDisasterAlert };