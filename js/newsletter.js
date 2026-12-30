import { $, F, db, latestNews, newsCard, renderBody, renderSources, showDate } from './ksedi.js';
const PAGE = 12;
const id = new URLSearchParams(location.search).get('id');
const status = $('#status');
try {
  if (id) {
    const snap = await F.getDoc(F.doc(db, 'newsletters', id));
    if (!snap.exists()) status.textContent = '뉴스레터를 찾을 수 없습니다.';
    else {
      const n = snap.data();
      document.title = n.title + ' — 한국시니어교육개발원';
      $('#a-date').textContent = showDate(snap.id);
      $('#a-title').textContent = n.title;
      $('#a-summary').textContent = n.summary;
      renderBody($('#a-body'), n.body);
      renderSources($('#a-sources'), n.sources);
      $('#article').hidden = false;
      status.hidden = true;
    }
  } else {
    let last;
    const more = async () => {
      const items = await latestNews(PAGE, last);
      $('#list').append(...items.map(newsCard));
      last = items.at(-1)?.date ?? last;
      $('#more').hidden = items.length < PAGE;
      status.hidden = !!last;
      status.textContent = '아직 올라온 뉴스레터가 없습니다.';
    };
    $('#more').addEventListener('click', more);
    await more();
  }
} catch (e) {
  console.error(e);
  status.hidden = false;
  status.textContent = '뉴스레터를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.';
}
