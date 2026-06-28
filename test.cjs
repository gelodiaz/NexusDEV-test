const cheerio = require('cheerio');
fetch('https://html.duckduckgo.com/html/?q=como+quedo+argentina+ayer').then(res=>res.text()).then(html => {
  const $ = cheerio.load(html);
  let results = [];
  $('.result').each((i, el) => {
    if (i >= 5) return;
    const title = $(el).find('.result__title').text().trim();
    const snippet = $(el).find('.result__snippet').text().trim();
    if (title && snippet) results.push(title + ' - ' + snippet);
  });
  console.log(results);
});
