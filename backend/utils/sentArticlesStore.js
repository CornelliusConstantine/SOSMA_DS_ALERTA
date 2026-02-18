const fs = require("fs");
const path = require("path");

const FILE_PATH = path.join(__dirname, "../../data/sentArticles.json");

// load artikel yang sudah dikirim dari file
function loadSentArticles() {
  try {
    if (!fs.existsSync(FILE_PATH)) {
      console.log("📁 sentArticles.json tidak ditemukan, mulai dari kosong.");
      return new Set();
    }
    const raw = fs.readFileSync(FILE_PATH, "utf-8");
    const arr = JSON.parse(raw);
    console.log(`📂 Loaded ${arr.length} artikel dari sentArticles.json`);
    return new Set(arr);
  } catch (err) {
    console.error("❌ Gagal load sentArticles:", err.message);
    return new Set();
  }
}

// simpan sentArticles ke file
function saveSentArticles(sentArticles) {
  try {
    // buat folder data kalau belum ada
    const dir = path.dirname(FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const arr = Array.from(sentArticles);
    fs.writeFileSync(FILE_PATH, JSON.stringify(arr, null, 2));
  } catch (err) {
    console.error("❌ Gagal simpan sentArticles:", err.message);
  }
}

module.exports = { loadSentArticles, saveSentArticles };