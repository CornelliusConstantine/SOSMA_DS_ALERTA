const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

let isReady = false;

client.once("ready", () => {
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
  lainnya: 0xf1c40f      // Kuning
};

const emojiMap = {
  banjir: "🌊",
  gempa: "🌍",
  kebakaran: "🔥",
  longsor: "⛰️",
  angin: "🌪️",
  lainnya: "⚠️"
};

async function sendDisasterAlert(article) {
  // Tunggu bot ready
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

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`${emoji} ${article.title}`)
    .setURL(article.link)
    .setDescription(article.content ? article.content.slice(0, 300) + "..." : "")
    .addFields(
      { name: "🏷️ Jenis Bencana", value: article.disasterType.toUpperCase(), inline: true },
      { name: "📍 Lokasi", value: article.locationTag, inline: true },
      { name: "📰 Sumber", value: article.source, inline: true }
    )
    .setFooter({ text: "Sosma Disaster Alert" })
    .setTimestamp(article.pubDate ? new Date(article.pubDate) : new Date());

  // Tambah gambar kalau ada
  if (article.image) {
    embed.setImage(article.image);
  }

  // Tombol Baca Selengkapnya
  const button = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("📰 Baca Selengkapnya")
      .setStyle(ButtonStyle.Link)
      .setURL(article.link)
  );

  // Tag @everyone kalau Jakarta
  const mention = isJakarta ? "@everyone 🚨 **BENCANA DI JAKARTA!**\n" : null;

  await channel.send({
    content: mention,
    embeds: [embed],
    components: [button]
  });
}

module.exports = { sendDisasterAlert };