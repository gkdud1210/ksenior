import { $, el, A, F, auth, db, run, isAdmin, showPhone, showDate, renderBody, renderSources, safeUrl } from './ksedi.js';

const form = $('#editor'), msg = $('#editor .msg');
const fail = m => { throw Object.assign(new Error(m), { friendly: true }); };
const day = t => t?.toDate ? t.toDate().toLocaleDateString('ko-KR') : '';
let editing = null; // { kind: 'drafts' | 'newsletters', id }
let members = [];

// 실수 방지: 한 번 더 눌러야 실행됩니다.
function twice(button, work) {
  const label = button.textContent;
  let timer;
  button.addEventListener('click', () => {
    if (!button.dataset.armed) {
      button.dataset.armed = '1';
      button.textContent = '한 번 더 누르면 실행';
      timer = setTimeout(() => { delete button.dataset.armed; button.textContent = label; }, 5000);
      return;
    }
    clearTimeout(timer); delete button.dataset.armed; button.textContent = label;
    work();
  });
  return button;
}
function read() {
  const f = Object.fromEntries(new FormData(form));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) fail('날짜를 골라 주세요.');
  if (!f.title.trim() || !f.body.trim()) fail('제목과 본문을 적어 주세요.');
  const sources = f.sources.split('\n').map(s => s.trim()).filter(Boolean).map(line => {
    const cut = line.lastIndexOf('|');
    const url = line.slice(cut + 1).trim();
    if (!safeUrl(url)) fail('참고 자료 주소를 확인해 주세요: ' + line);
    return { title: cut < 0 ? '' : line.slice(0, cut).trim(), url };
  });
  return { date: f.date, title: f.title.trim(), summary: f.summary.trim(), body: f.body.trim(), sources };
}
function fill(kind, id, n) {
  editing = kind ? { kind, id } : null;
  const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  form.date.value = n?.date ?? today;
  form.title.value = n?.title ?? '';
  form.summary.value = n?.summary ?? '';
  form.body.value = n?.body ?? '';
  form.sources.value = (n?.sources ?? []).map(s => `${s.title} | ${s.url}`).join('\n');
  $('#editing').textContent = !kind ? '새 뉴스레터' : `${showDate(id)} ${kind === 'drafts' ? '초안' : '공개된 글'} 고치는 중`;
  msg.textContent = '';
  preview();
}
function preview() {
  $('#p-title').textContent = form.title.value || '제목';
  $('#p-summary').textContent = form.summary.value;
  renderBody($('#p-body'), form.body.value);
  renderSources($('#p-sources'), form.sources.value.split('\n').map(l => ({ title: l.slice(0, Math.max(0, l.lastIndexOf('|'))).trim(), url: l.slice(l.lastIndexOf('|') + 1).trim() })));
}
async function save(kind) {
  const n = read();
  const target = F.doc(db, kind, n.date);
  const same = editing && editing.kind === kind && editing.id === n.date;
  if (!same && (await F.getDoc(target)).exists()) fail(`${showDate(n.date)}에 이미 저장된 ${kind === 'drafts' ? '초안' : '공개 글'}이 있습니다. 목록에서 열어 고쳐 주세요.`);
  const batch = F.writeBatch(db);
  batch.set(target, { ...n, updatedAt: F.serverTimestamp() });
  // 초안을 공개하거나 날짜를 바꾸면 예전 것은 지웁니다. 공개된 글을 초안으로 저장할 때는 공개 글을 그대로 둡니다.
  if (editing && !same && !(editing.kind === 'newsletters' && kind === 'drafts')) batch.delete(F.doc(db, editing.kind, editing.id));
  await batch.commit();
  await loadNews();
  fill(kind, n.date, n);
  return kind === 'drafts' ? '초안을 저장했습니다. 아직 공개되지 않았습니다.' : '홈페이지에 공개했습니다.';
}
async function loadNews() {
  for (const kind of ['drafts', 'newsletters']) {
    const snap = await F.getDocs(F.query(F.collection(db, kind), F.orderBy('date', 'desc'), F.limit(60)));
    $('#' + kind).replaceChildren(...snap.docs.map(d => el('li', {},
      el('button', { type: 'button', className: 'row-open', textContent: `${showDate(d.id)}  ${d.data().title}`, onclick: () => { fill(kind, d.id, d.data()); form.scrollIntoView(); } }),
      twice(el('button', { type: 'button', className: 'btn-small', textContent: '삭제' }), async () => {
        await F.deleteDoc(d.ref);
        if (editing?.kind === kind && editing.id === d.id) fill();
        await loadNews();
      }))));
    if (snap.empty) $('#' + kind).append(el('li', { className: 'muted', textContent: '없습니다.' }));
  }
}
function drawMembers() {
  const q = $('#member-search').value.trim().toLowerCase(), digits = q.replace(/\D/g, '');
  const rows = members.filter(m => !q || m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (digits && m.phone.includes(digits)));
  $('#member-count').textContent = `전체 ${members.length}명` + (q ? ` 중 ${rows.length}명` : '');
  $('#member-rows').replaceChildren(...rows.map(m => el('tr', {},
    el('td', { textContent: m.name }), el('td', { textContent: m.email }), el('td', { textContent: showPhone(m.phone) }), el('td', { textContent: day(m.createdAt) }))));
}
async function loadMembers() {
  const snap = await F.getDocs(F.query(F.collection(db, 'members'), F.orderBy('createdAt', 'desc')));
  members = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  drawMembers();
}

form.addEventListener('submit', e => { e.preventDefault(); run($('#save'), msg, () => save('drafts')); });
twice($('#publish'), () => run($('#publish'), msg, () => save('newsletters')));
$('#new').addEventListener('click', () => fill());
form.addEventListener('input', preview);
$('#member-search').addEventListener('input', drawMembers);
$('#logout').addEventListener('click', () => A.signOut(auth));
A.onAuthStateChanged(auth, async user => {
  const gate = $('#gate'), panel = $('#panel');
  panel.hidden = true; gate.hidden = false;
  members = [];
  if (!user) { gate.replaceChildren('관리자만 볼 수 있습니다. ', el('a', { href: 'login.html', textContent: '로그인하기' })); return; }
  try {
    if (!(await isAdmin(user))) { gate.textContent = '이 계정에는 관리자 권한이 없습니다.'; return; }
    fill();
    await Promise.all([loadNews(), loadMembers()]);
    gate.hidden = true; panel.hidden = false;
  } catch (e) { console.error(e); gate.textContent = '관리자 화면을 불러오지 못했습니다. 새로고침해 주세요.'; }
});
