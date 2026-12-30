import { $, isToday, latestNews, newsCard, showDate } from './ksedi.js';
// 올라온 뉴스레터가 있을 때만 맨 위 띠와 첫 화면 카드에 최신 소식을 보여 줍니다.
latestNews(3).then(items => {
  if (!items.length) return;
  const [n] = items;
  $('#news-bar-label').textContent = isToday(n.id) ? '오늘의 소식' : `새 소식 ${showDate(n.id).slice(5)}`;
  $('#news-bar-title').textContent = n.title;
  $('#news-bar').href = 'newsletter.html?id=' + encodeURIComponent(n.id);
  $('#news-bar').hidden = false;
  $('#home-news').append(...items.map(newsCard));
  $('#newsletter').hidden = false;
}).catch(console.error);
