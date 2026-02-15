const jakartaKeywords = [
  "jakarta",
  "dki",
  "jakarta timur",
  "jakarta barat",
  "jakarta selatan",
  "jakarta utara",
  "jakarta pusat"
];

// Keywords
const disasterTriggers = {
  banjir: [
    "banjir merendam",
    "banjir menggenangi",
    "banjir menerjang",
    "banjir landa",
    "banjir bandang",
    "banjir rob",
    "terendam banjir",
    "kebanjiran",
    "terdampak banjir",
    "korban banjir",
    "rumah terendam",
    "warga mengungsi",
    "ketinggian air",
    "tanggul jebol",
    "luapan sungai"
  ],
  gempa: [
    "gempa bumi",
    "gempa magnitudo",
    "gempa berkekuatan",
    "gempa mengguncang",
    "gempa dirasakan",
    "gempa terjadi",
    "diguncang gempa",
    "korban gempa",
    "tsunami",
    "bmkg mencatat gempa",
    "pusat gempa",
    "kedalaman gempa"
  ],
  kebakaran: [
    "kebakaran melanda",
    "kebakaran menghanguskan",
    "kebakaran terjadi",
    "rumah terbakar",
    "gedung terbakar",
    "api berhasil dipadamkan",
    "korban kebakaran",
    "terbakar habis",
    "dilalap api",
    "si jago merah",
    "kebakaran hebat",
    "kebakaran gudang",
    "kebakaran pasar"
  ],
  longsor: [
    "tanah longsor",
    "longsor menutup",
    "longsor menimpa",
    "longsor terjadi",
    "korban longsor",
    "tertimbun longsor",
    "jalan tertutup longsor",
    "longsor akibat hujan"
  ],
  angin: [
    "angin puting beliung",
    "angin kencang merusak",
    "angin topan",
    "rumah roboh",
    "pohon tumbang menimpa",
    "atap rumah terbang"
  ]
};

// excluded words

const excludeKeywords = [
  // konteks non-bencana
  "cuan", "untung", "keuntungan", "omzet", "penjualan",
  "harga", "pasar", "bisnis", "investasi", "saham",

  // profil orang
  "profil", "biografi", "biodata", "perjalanan karier",
  "mundur", "pensiun", "dilantik", "dilantik sebagai",
  "ajukan pensiun", "resign",

  // budaya/hiburan
  "jelang imlek", "lebaran", "ramadhan", "natal",
  "festival", "konser", "film", "wisata",

  // olahraga
  "pertandingan", "skor", "gol", "liga",

  // kiasan/non-literal
  "banjir dukungan", "banjir hadiah", "banjir order",
  "banjir peminat", "banjir penonton", "banjir komentar",
  "banjir cuan", "banjir promo",
  "panas dingin", "angin segar", "api semangat",

  // opini/analisis bukan kejadian
  "tips menghadapi", "cara menghindari", "panduan",
  "sejarah", "mengenang", "peringatan hari"
];

function classifyArticles(articles) {
  return articles
    .map(article => {
      const text = (article.title + " " + article.content).toLowerCase();

      // Langsung buang kalau ada keyword exclude
      const isExcluded = excludeKeywords.some(word => text.includes(word));
      if (isExcluded) return null;

      // Cek apakah ada trigger bencana yang spesifik
      let disasterType = null;

      for (const [type, triggers] of Object.entries(disasterTriggers)) {
        const matched = triggers.some(trigger => text.includes(trigger));
        if (matched) {
          disasterType = type;
          break;
        }
      }

      // Kalau tidak ada trigger spesifik, buang artikel
      if (!disasterType) return null;

      // Cek lokasi Jakarta
      const isJakarta = jakartaKeywords.some(word => text.includes(word));

      return {
        ...article,
        disasterType,
        locationTag: isJakarta ? "Jakarta" : "Non-Jakarta"
      };
    })
    .filter(Boolean);
}

module.exports = { classifyArticles };