// 회원 · 뉴스레터 공통 기능 (Firebase). 아래 설정값은 공개되어도 되는 식별자이며, 보안은 firestore.rules 가 담당합니다.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import * as A from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import * as F from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyCnLDfqFMMdc6BmfgI7yWQEJ_QGDfvQDBU',
  authDomain: 'ksedi-7d21a.firebaseapp.com',
  projectId: 'ksedi-7d21a',
  storageBucket: 'ksedi-7d21a.firebasestorage.app',
  messagingSenderId: '255988031136',
  appId: '1:255988031136:web:20e0ab9001bfcedde8b3c5',
});
export const auth = A.getAuth(app);
export const db = F.getFirestore(app);
auth.languageCode = 'ko';
export { A, F };

const MESSAGES = {
  'auth/email-already-in-use': '이미 가입된 이메일입니다. 로그인해 주세요.',
  'auth/invalid-email': '이메일 주소를 다시 확인해 주세요.',
  'auth/missing-email': '이메일 주소를 적어 주세요.',
  'auth/weak-password': '비밀번호를 더 길게 만들어 주세요.',
  'auth/password-does-not-meet-requirements': '비밀번호를 더 길게 만들어 주세요.',
  'auth/invalid-credential': '이메일 또는 비밀번호가 맞지 않습니다.',
  'auth/user-disabled': '사용이 중지된 계정입니다. 이메일로 문의해 주세요.',
  'auth/too-many-requests': '시도가 너무 많았습니다. 잠시 뒤 다시 해 주세요.',
  'auth/network-request-failed': '인터넷 연결을 확인해 주세요.',
  'permission-denied': '권한이 없습니다.',
  'unavailable': '인터넷 연결을 확인해 주세요.',
};
export const message = e => e.friendly ? e.message : MESSAGES[e.code] ?? `문제가 생겼습니다. 잠시 뒤 다시 해 주세요. (${e.code ?? e.message})`;

export const $ = (s, root = document) => root.querySelector(s);
export function el(tag, props = {}, ...children) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...children);
  return n;
}
// 버튼을 잠그고 실행한 뒤 결과를 안내 칸에 보여 줍니다.
export async function run(button, box, work) {
  button.disabled = true;
  box.className = 'msg';
  box.textContent = '처리 중입니다…';
  try {
    box.textContent = (await work()) ?? '';
    box.classList.add('ok');
  } catch (e) {
    console.error(e);
    box.textContent = message(e);
    box.classList.add('err');
  } finally { button.disabled = false; }
}
export const cleanPhone = v => v.replace(/\D/g, '');
export const isPhone = v => /^01\d{8,9}$/.test(v);
export const showPhone = v => (v ?? '').replace(/^(\d{3})(\d{3,4})(\d{4})$/, '$1-$2-$3');
export const showDate = id => id.replaceAll('-', '.');
export const memberRef = uid => F.doc(db, 'members', uid);
export const isAdmin = async user => !!user && (await F.getDoc(F.doc(db, 'admins', user.uid))).exists();

// 본문 쓰는 법: 빈 줄 = 문단 나누기, "## " = 소제목, "- " = 목록
export function renderBody(box, text) {
  box.replaceChildren();
  let list = null, para = null;
  for (const raw of (text ?? '').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('- ')) {
      if (!list) box.append(list = el('ul'));
      list.append(el('li', { textContent: line.slice(2) }));
      para = null;
      continue;
    }
    list = null;
    if (!line) { para = null; continue; }
    if (line.startsWith('## ')) { box.append(el('h2', { textContent: line.slice(3) })); para = null; continue; }
    if (para) para.append(el('br'), line);
    else box.append(para = el('p', { textContent: line }));
  }
}
export const safeUrl = u => { try { return /^https?:$/.test(new URL(u).protocol) ? u : null; } catch { return null; } };
export function renderSources(box, sources) {
  box.replaceChildren();
  const items = (sources ?? []).filter(s => safeUrl(s.url));
  if (!items.length) return;
  box.append(el('h3', { textContent: '참고한 자료' }), el('ul', {}, ...items.map(s =>
    el('li', {}, el('a', { href: s.url, target: '_blank', rel: 'noopener', textContent: s.title || s.url })))));
}
// 오늘 날짜(한국 시간)와 같은 글에 '오늘' 표시를 붙입니다.
export const isToday = id => id === new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
export const newsCard = n => el('a', { className: 'nl-card', href: 'newsletter.html?id=' + encodeURIComponent(n.id) },
  el('time', { textContent: showDate(n.id) }), ...(isToday(n.id) ? [el('span', { className: 'badge-new', textContent: '오늘' })] : []),
  el('h3', { textContent: n.title }), el('p', { textContent: n.summary }));
export async function latestNews(count, after) {
  const parts = [F.orderBy('date', 'desc'), ...(after ? [F.startAfter(after)] : []), F.limit(count)];
  const snap = await F.getDocs(F.query(F.collection(db, 'newsletters'), ...parts));
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}
