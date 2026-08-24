const Parser = require("rss-parser");
const parser = new Parser({
  headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" },
  timeout: 10000,
  customFields: {
    item: [
      ["media:content", "mediaContent"],
      ["media:thumbnail", "mediaThumbnail"],
      ["enclosure", "enclosure"]
    ]
  }
});
const sources = require("../config/sources");

function extractImage(item) {
  // coba ambil gambar dari berbagai field RSS
  if (item.mediaContent && item.mediaContent.$) {
    return item.mediaContent.$.url || null;
  }
  if (item.mediaThumbnail && item.mediaThumbnail.$) {
    return item.mediaThumbnail.$.url || null;
  }
  if (item.enclosure && item.enclosure.url) {
    return item.enclosure.url || null;
  }
  // coba extract dari content HTML
  if (item.content) {
    const match = item.content.match(/<img[^>]+src="([^">]+)"/);
    if (match) return match[1];
  }
  return null;
}

async function fetchAllFeeds() {
  let allArticles = [];

  for (const source of sources) {
    try {
      const feed = await parser.parseURL(source.url);

      const formatted = feed.items.map(item => ({
        title: item.title,
        content: item.contentSnippet || "",
        link: item.link,
        pubDate: item.pubDate,
        source: source.name,
        image: extractImage(item) // field gambar
      }));

      allArticles = allArticles.concat(formatted);

    } catch (err) {
      console.error(`⚠️ RSS error from ${source.name}:`, err.message);
    }
  }

  return allArticles;
}

module.exports = { fetchAllFeeds };