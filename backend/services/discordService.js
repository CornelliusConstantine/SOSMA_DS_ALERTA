const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

let isReady = false;

// Fix deprecation warning: gunakan clientReady
client.once("clientReady", () => {
  console.log(`✅ Discord bot logged in as ${client.user.tag}`);
  isReady = true;
});

client.login(process.env.DISCORD_TOKEN);

const colorMap = {
  banjir: 0x3498db,      // Biru
  gempa: 0xe67e22,       // Orange
  kebakaran: 0xe74c3c,   // Merah
  longsor: 0x8b4513,     // Coklat
  angin: 0x95a5a6,       // Abu-abu
  kekeringan: 0xf39c12,  // Kuning tua
  lainnya: 0xf1c40f      // Kuning
};

const emojiMap = {
  banjir: "🌊",
  gempa: "🌍",
  kebakaran: "🔥",
  longsor: "⛰️",
  angin: "🌪️",
  kekeringan: "🏜️",
  lainnya: "⚠️"
};

// Cek apakah jumlah terdampak >= threshold
function isAboveThreshold(terdampak, threshold = 200) {
  if (!terdampak) return false;
  const match = terdampak.match(/[\d.]+/);
  if (!match) return false;
  const num = parseFloat(match[0].replace(/\./g, ""));
  return num >= threshold;
}

async function sendDisasterAlert(article) {
  if (!isReady) {
    await new Promise(r => setTimeout(r, 3000));
  }

  const channel = await client.channels.fetch(process.env.DISCORD_CHANNEL_ID);
  if (!channel) {
    console.error("❌ Discord channel not found!");
    return;
  }

  const emoji = emojiMap[article.disasterType] || "⚠️";
  const color = colorMap[article.disasterType] || 0xf1c40f;
  const isJakarta = article.locationTag === "Jakarta";
  const isMassive = isAboveThreshold(article.impact?.terdampak, 200);

  // Tentukan mention
  let mention = null;
  if (isJakarta && isMassive) {
    mention = "@everyone 🚨 **BENCANA BESAR DI JAKARTA!**\n";
  } else if (isJakarta) {
    mention = "@everyone 🚨 **BENCANA DI JAKARTA!**\n";
  } else if (isMassive) {
    mention = "@everyone 🚨 **BENCANA SKALA BESAR! Lebih dari 200 KK terdampak**\n";
  }

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`${emoji} ${article.title}`)
    .setURL(article.link)
    .setDescription(article.content ? article.content.slice(0, 300) + "..." : "")
    .addFields(
      { name: "🏷️ Jenis Bencana", value: article.disasterType.toUpperCase(), inline: true },
      { name: "📍 Lokasi", value: article.locationTag, inline: true },
      { name: "📰 Sumber", value: article.source, inline: true }
    );

  // Tambah data dampak kalau ada
  if (article.impact) {
    const { terdampak, korban, pengungsi } = article.impact;
    if (terdampak) embed.addFields({ name: "👥 Terdampak", value: terdampak, inline: true });
    if (korban) embed.addFields({ name: "💔 Korban", value: korban, inline: true });
    if (pengungsi) embed.addFields({ name: "🏕️ Pengungsi", value: pengungsi, inline: true });
  }

  embed
    .setFooter({ text: "Sosma Disaster Alert" })
    .setTimestamp(article.pubDate ? new Date(article.pubDate) : new Date());

  if (article.image) {
    embed.setImage(article.image);
  }

  const button = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("📰 Baca Selengkapnya")
      .setStyle(ButtonStyle.Link)
      .setURL(article.link)
  );

  await channel.send({
    content: mention,
    embeds: [embed],
    components: [button]
  });
}

module.exports = { sendDisasterAlert };