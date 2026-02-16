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
    "banjir merendam", "banjir menggenangi", "banjir menerjang",
    "banjir landa", "banjir bandang", "banjir rob", "banjir kiriman",
    "terendam banjir", "kebanjiran", "terdampak banjir",
    "korban banjir", "rumah terendam", "warga mengungsi",
    "ketinggian air mencapai", "tanggul jebol", "luapan sungai",
    "jalan tergenang", "permukiman terendam", "desa terendam",
    "kecamatan terendam", "ribuan rumah terendam"
  ],
  gempa: [
    "gempa bumi", "gempa magnitudo", "gempa berkekuatan",
    "gempa mengguncang", "gempa dirasakan", "gempa terjadi",
    "diguncang gempa", "korban gempa",
    "tsunami menerjang", "tsunami melanda", "tsunami menghantam",
    "gelombang tsunami terjadi", "peringatan tsunami dikeluarkan",
    "bmkg mencatat gempa", "pusat gempa", "kedalaman gempa",
    "gempa susulan", "bangunan roboh akibat gempa",
    "warga berlarian", "panik akibat gempa"
  ],
  kebakaran: [
    "kebakaran melanda", "kebakaran menghanguskan",
    "kebakaran terjadi", "puluhan rumah terbakar",
    "ratusan rumah terbakar", "gedung terbakar",
    "api berhasil dipadamkan", "korban kebakaran",
    "terbakar habis", "dilalap api", "si jago merah",
    "kebakaran hebat", "kebakaran pasar", "kebakaran permukiman",
    "warga mengungsi akibat kebakaran", "rumah warga terbakar"
  ],
  longsor: [
    "tanah longsor", "longsor menutup", "longsor menimpa",
    "longsor terjadi", "korban longsor", "tertimbun longsor",
    "jalan tertutup longsor", "longsor akibat hujan",
    "longsor menerjang", "rumah tertimbun", "warga tertimbun",
    "material longsor", "tebing longsor"
  ],
  angin: [
    "angin puting beliung", "angin kencang merusak",
    "angin topan", "rumah roboh", "pohon tumbang menimpa",
    "atap rumah terbang", "puluhan rumah rusak",
    "ratusan rumah rusak", "angin kencang menerjang",
    "diterjang angin", "amuk angin"
  ],
  kekeringan: [
    "krisis air bersih", "kekeringan melanda",
    "warga kesulitan air", "sumur mengering",
    "bantuan air bersih darurat"
  ]
};

// Keyword yang langsung EXCLUDE artikel → pasti bukan berita bencana
const excludeKeywords = [
  // Konteks non-bencana / bisnis
  "cuan", "untung", "keuntungan", "omzet", "penjualan",
  "harga naik", "harga turun", "bisnis", "investasi", "saham",
  "ekspor", "impor", "pedagang", "lapak",

  // Berita profil / orang
  "profil", "biografi", "biodata", "perjalanan karier",
  "mundur", "pensiun", "dilantik", "ajukan pensiun", "resign",
  "sosok", "siapa", "kenali", "tokoh",

  // Berita budaya / hiburan / hari besar
  "jelang imlek", "jelang lebaran", "jelang ramadhan", "jelang natal",
  "festival", "konser", "film", "wisata", "liburan", "mudik",
  "tradisi", "budaya", "perayaan",

  // Berita olahraga
  "pertandingan", "skor", "gol", "liga", "klasemen", "transfer pemain",

  // Konteks kiasan / non-literal
  "banjir dukungan", "banjir hadiah", "banjir order", "banjir rezeki",
  "banjir peminat", "banjir penonton", "banjir komentar",
  "banjir cuan", "banjir promo", "banjir kritik", "banjir pujian",
  "panas dingin", "angin segar", "angin perubahan", "api semangat",
  "gempa politik", "guncangan politik",

  // Berita skala kecil / human interest
  "nestapa", "kisah", "pilu", "mengharukan", "haru",
  "tabungan hangus", "harta benda ludes",
  "1 rumah", "satu rumah", "sebuah rumah",
  "dapur terbakar", "kamar terbakar", "lapak terbakar",

  // Berita sejarah / masa lalu
  "tahun lalu", "tahun silam", "pada masa", "pernah terjadi",
  "tercatat dalam sejarah", "kilas balik", "flashback",
  "peristiwa", "hari ini dalam sejarah", "kesaksian warga rasakan",
  "352 tahun", "ratusan tahun", "puluhan tahun lalu",
  "mengenang bencana", "bencana terbesar", "bencana terparah",

  // Berita sejarah / masa lalu
  "tips menghadapi", "cara menghindari", "panduan",
  "sejarah", "mengenang", "peringatan hari",
  "analisis", "opini", "kolom", "tajuk",
  "pelajaran dari", "hikmah", "refleksi",
  "prediksi", "proyeksi", "potensi bencana",
  "waspada", "imbauan", "himbauan", "siaga",

  // Berita hukum / investigasi
  "periksa saksi", "pemeriksaan saksi", "sidang",
  "tersangka", "ditangkap", "ditahan", "divonis",
  "gugatan", "laporan polisi", "penyelidikan",

  // Berita pasca bencana / tindak lanjut
  "tutup operasi", "operasi pencarian ditutup", "resmi ditutup",
  "pasca bencana", "pascabencana", "setelah bencana",
  "pemulihan", "rehabilitasi", "rekonstruksi", "relokasi",
  "tinjau lokasi", "kunjungi lokasi", "salurkan bantuan",
  "distribusi bantuan", "posko pengungsian dibuka",
  "ambil sampel", "uji kandungan", "pantau kualitas",
  "janji pulihkan", "berkomitmen", "evaluasi bencana",
  "pencemaran", "tercemar", "limbah",
  "huntara", "hunian sementara", "rumah relokasi",

  // Berita cuaca / peringatan (bukan kejadian)
  "bmkg keluarkan", "bmkg peringatkan", "bmkg imbau",
  "cuaca ekstrem diprediksi", "berpotensi banjir", "rawan longsor",
  "peringatan dini",

  // Kunjungan pejabat
  "tinjau bencana", "meninjau lokasi", "ketua mpr", 
  "presiden tinjau", "menteri tinjau", "gubernur tinjau",
  "bupati tinjau", "wali kota tinjau",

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