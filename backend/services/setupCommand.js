const fs   = require("fs");
const path = require("path");

const CONFIG_PATH = path.join(__dirname, "../../data/botConfig.json");

// =====================
// LOAD & SAVE CONFIG
// =====================
function loadConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return { alertChannels: {} };
    return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
  } catch {
    return { alertChannels: {} };
  }
}

function saveConfig(config) {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

// Ambil channel ID untuk server tertentu
function getAlertChannelId(guildId) {
  const config = loadConfig();
  return config.alertChannels?.[guildId] || process.env.DISCORD_CHANNEL_ID || null;
}

// Ambil semua channel ID dari semua server
function getAllAlertChannels() {
  const config = loadConfig();
  return config.alertChannels || {};
}

// =====================
// HANDLER: !setup
// =====================
async function handleSetupCommand(message) {
  const config = loadConfig();
  const isFirstSetup = !config.alertChannelId;

  if (!config.alertChannels) config.alertChannels = {};
  config.alertChannels[message.guild.id] = message.channel.id;
  saveConfig(config);

  const intro = isFirstSetup
    ? `👋 Halo! Aku **Paul**, bot pemantau bencana alam **SOSMA**.\n\n` +
      `Aku akan memantau berita bencana dari berbagai sumber RSS secara otomatis dan mengirimkan alert ke channel ini setiap kali ada bencana terdeteksi.\n\n` +
      `**Yang bisa aku lakukan:**\n` +
      `\`!summarize\` — Buat ringkasan singkat dari artikel bencana (reply ke pesan alert)\n` +
      `\`!flyer\` — Generate draft flyer Instagram Story dalam format .docx (reply ke pesan alert atau ringkasan)\n` +
      `\`!setup\` — Atur ulang channel alert ke channel lain\n\n` +
      `✅ Channel **#${message.channel.name}** berhasil diset sebagai channel alert. Aku siap memantau!`
    : `✅ Channel alert berhasil dipindahkan ke **#${message.channel.name}**.\n\nSemua alert bencana selanjutnya akan dikirim ke sini.`;

  await message.reply(intro);
}

module.exports = { handleSetupCommand, getAlertChannelId, getAllAlertChannels };