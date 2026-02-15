const jakartaKeywords = [
  "jakarta",
  "dki",
  "jakarta timur",
  "jakarta barat",
  "jakarta selatan",
  "jakarta utara",
  "jakarta pusat"
];

// Daftar kota/kabupaten Indonesia
const cityKeywords = [
  "aceh", "medan", "padang", "pekanbaru", "batam", "jambi", "palembang",
  "bengkulu", "bandar lampung", "pangkal pinang", "tanjung pinang",
  "bandung", "bogor", "bekasi", "depok", "cirebon", "sukabumi", "tasikmalaya",
  "semarang", "solo", "surakarta", "yogyakarta", "magelang", "kudus", "pekalongan",
  "surabaya", "malang", "sidoarjo", "gresik", "mojokerto", "kediri", "blitar",
  "jember", "banyuwangi", "madiun", "ponorogo", "tulungagung", "probolinggo",
  "denpasar", "bali", "mataram", "lombok", "kupang", "ntt",
  "pontianak", "palangkaraya", "banjarmasin", "samarinda", "balikpapan",
  "manado", "gorontalo", "palu", "kendari", "makassar", "parepare",
  "ambon", "ternate", "jayapura", "sorong", "manokwari",
  "serang", "tangerang", "tangsel", "cilegon",
  "karawang", "purwakarta", "subang", "garut", "cianjur", "bandung barat",
  "tapteng", "tapanuli", "nias", "simeulue", "mentawai",
  "flores", "sumbawa", "bima", "dompu"
];

function extractCity(text) {
  for (const city of cityKeywords) {
    if (text.includes(city)) {
      return city.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }
  }
  return null;
}

// Keyword yang HARUS ada → menandakan benar-benar kejadian bencana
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

// Keyword yang langsung EXCLUDE artikel → pasti bukan berita bencana
const excludeKeywords = [
  // Konteks non-bencana
  "cuan", "untung", "keuntungan", "omzet", "penjualan",
  "harga", "pasar", "bisnis", "investasi", "saham",

  // Berita profil/orang
  "profil", "biografi", "biodata", "perjalanan karier",
  "mundur", "pensiun", "dilantik", "dilantik sebagai",
  "ajukan pensiun", "resign",

  // Berita budaya/hiburan
  "jelang imlek", "lebaran", "ramadhan", "natal",
  "festival", "konser", "film", "wisata",

  // Berita olahraga
  "pertandingan", "skor", "gol", "liga",

  // Konteks kiasan/non-literal
  "banjir dukungan", "banjir hadiah", "banjir order",
  "banjir peminat", "banjir penonton", "banjir komentar",
  "banjir cuan", "banjir promo",
  "panas dingin", "angin segar", "api semangat",

  // Berita opini/analisis bukan kejadian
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

      // Cek lokasi
      const isJakarta = jakartaKeywords.some(word => text.includes(word));
      const cityName = extractCity(text);

      let locationTag;
      if (isJakarta) {
        locationTag = "Jakarta";
      } else if (cityName) {
        locationTag = cityName;
      } else {
        locationTag = "Indonesia";
      }

      return {
        ...article,
        disasterType,
        locationTag
      };
    })
    .filter(Boolean);
}

module.exports = { classifyArticles };