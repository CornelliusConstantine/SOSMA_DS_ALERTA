const Parser = require("rss-parser");
const parser = new Parser();
const sources = require("../config/sources");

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
        source: source.name
      }));

      allArticles = allArticles.concat(formatted);

    } catch (err) {
      console.error("RSS error from", source.name);
    }
  }

  return allArticles;
}

module.exports = { fetchAllFeeds };
