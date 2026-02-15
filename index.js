require("dotenv").config();

const { startScheduler } = require("./backend/utils/scheduler");

console.log("🚀 Sosma Disaster Bot (Discord) starting...");
startScheduler(5); // cek RSS tiap 5 menit