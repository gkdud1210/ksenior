import { $, latestNews, newsCard } from './ksedi.js';
// 올라온 뉴스레터가 있을 때만 첫 화면에 최신 3개를 보여 줍니다.
latestNews(3).then(items => {
  if (!items.length) return;
  $('#home-news').append(...items.map(newsCard));
  $('#newsletter').hidden = false;
}).catch(console.error);
