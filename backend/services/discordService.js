const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { handleFlyerCommand }     = require("./flyerCommand");
const { handleSummarizeCommand } = require("./summarizeCommand");
const { handleSetupCommand, getAlertChannelId, getAllAlertChannels } = require("./setupCommand");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ]
});

let isReady = false;

client.once("clientReady", () => {
  console.log(`✅ Discord bot logged in as ${client.user.tag}`);
  isReady = true;
});

// =====================
// MESSAGE COMMANDS
// =====================
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;

  if (message.content.startsWith("!setup")) {
    await handleSetupCommand(message);
    return;
  }

  if (message.reference && message.content.startsWith("!summarize")) {
    await handleSummarizeCommand(message);
    return;
  }

  if (message.reference && message.content.startsWith("!flyer")) {
    await handleFlyerCommand(message);
    return;
  }
});

client.login(process.env.DISCORD_TOKEN);

// COLOR & EMOJI MAP for message
const colorMap = {
  banjir    : 0x3498db,
  gempa     : 0xe67e22,
  kebakaran : 0xe74c3c,
  longsor   : 0x8b4513,
  angin     : 0x95a5a6,
  kekeringan: 0xf39c12,
  lainnya   : 0xf1c40f
};

const emojiMap = {
  banjir    : "🌊",
  gempa     : "🌍",
  kebakaran : "🔥",
  longsor   : "⛰️",
  angin     : "🌪️",
  kekeringan: "🏜️",
  lainnya   : "⚠️"
};

function isAboveThreshold(terdampak, threshold = 200) {
  if (!terdampak) return false;
  const match = terdampak.match(/[\d.]+/);
  if (!match) return false;
  const num = parseFloat(match[0].replace(/\./g, ""));
  return num >= threshold;
}

// SEND DISASTER ALERT
// Baca channel dari botConfig.json (via getAlertChannelId())

async function sendDisasterAlert(article) {
  if (!isReady) {
    await new Promise(r => setTimeout(r, 3000));
  }

  const allChannels = getAllAlertChannels();
  const channelEntries = Object.entries(allChannels);

  // fallback ke .env jika belum ada server yang setup
  if (channelEntries.length === 0 && process.env.DISCORD_CHANNEL_ID) {
    channelEntries.push(["env_fallback", process.env.DISCORD_CHANNEL_ID]);
    console.log("⚠️ Menggunakan DISCORD_CHANNEL_ID dari .env sebagai fallback");
  } else if (channelEntries.length === 0) {
    console.warn("⚠️ Belum ada server yang menjalankan !setup dan DISCORD_CHANNEL_ID tidak diset. Alert tidak dikirim.");
    return;
  }

  const emoji = emojiMap[article.disasterType] || "⚠️";
  const color = colorMap[article.disasterType] || 0xf1c40f;
  const isJakarta = article.locationTag === "Jakarta";
  const isMassive = isAboveThreshold(article.impact?.terdampak, 200);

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
      { name: "📍 Lokasi",        value: article.locationTag,                inline: true },
      { name: "📰 Sumber",        value: article.source,                     inline: true }
    );

  if (article.impact) {
    const { terdampak, korban, pengungsi } = article.impact;
    if (terdampak) embed.addFields({ name: "👥 Terdampak", value: terdampak, inline: true });
    if (korban)    embed.addFields({ name: "💔 Korban",    value: korban,    inline: true });
    if (pengungsi) embed.addFields({ name: "🏕️ Pengungsi", value: pengungsi, inline: true });
  }

  embed
    .setFooter({ text: "Sosma Disaster Alert" })
    .setTimestamp(article.pubDate ? new Date(article.pubDate) : new Date());

  if (article.image) embed.setImage(article.image);

  const button = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("📰 Baca Selengkapnya")
      .setStyle(ButtonStyle.Link)
      .setURL(article.link)
  );

    // deduplikasi channel ID kalau ada yang sama, kirim cuma sekali
  const uniqueChannels = [...new Set(channelEntries.map(([_, id]) => id))];

  // kirim ke semua channel unik
  for (const channelId of uniqueChannels) {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel) {
      console.error(`❌ Channel ${channelId} tidak ditemukan`);
      continue;
    }
    await channel.send({ content: mention, embeds: [embed], components: [button] });
    console.log(`✅ Alert dikirim ke channel ${channel.name} (${channelId})`);
  }
}

module.exports = { sendDisasterAlert };