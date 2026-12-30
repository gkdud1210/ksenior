import { $, A, F, auth, db, run, cleanPhone, isPhone, memberRef, isAdmin } from './ksedi.js';

const views = ['login', 'signup', 'reset', 'complete', 'mypage'];
const show = name => views.forEach(v => { $('#' + v).hidden = v !== name; });
const fail = m => { throw Object.assign(new Error(m), { friendly: true }); };
const go = (form, work) => form.addEventListener('submit', e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(form));
  run($('button[type=submit]', form), $('.msg', form), () => work(f, form));
});
let busy = false;

function person(f) {
  const name = f.name.trim(), phone = cleanPhone(f.phone);
  if (!name) fail('이름을 적어 주세요.');
  if (!isPhone(phone)) fail('휴대폰 번호를 다시 확인해 주세요. 예) 010-1234-5678');
  return { name, phone };
}
const saveMember = (user, p) => F.setDoc(memberRef(user.uid), {
  ...p, email: user.email, agreedAt: F.serverTimestamp(), createdAt: F.serverTimestamp(),
});

async function open(user) {
  if (!user) return show(location.hash === '#signup' ? 'signup' : 'login');
  const snap = await F.getDoc(memberRef(user.uid));
  if (!snap.exists()) return show('complete');
  const m = snap.data();
  $('#hello').textContent = `${m.name}님, 반갑습니다.`;
  $('#my-email').textContent = m.email;
  $('#profile [name=name]').value = m.name;
  $('#profile [name=phone]').value = m.phone;
  $('#admin-link').hidden = !(await isAdmin(user));
  if (location.hash) history.replaceState(null, '', location.pathname);
  show('mypage');
}

go($('#login form'), async f => { await A.signInWithEmailAndPassword(auth, f.email.trim(), f.password); });
go($('#signup form'), async f => {
  const p = person(f);
  if (f.password.length < 8) fail('비밀번호는 8자 이상으로 만들어 주세요.');
  if (f.password !== f.password2) fail('비밀번호 두 칸이 서로 다릅니다.');
  busy = true;
  try {
    const { user } = await A.createUserWithEmailAndPassword(auth, f.email.trim(), f.password);
    await saveMember(user, p);
  } finally {
    busy = false;
    if (auth.currentUser) await open(auth.currentUser);
  }
});
go($('#complete form'), async f => { await saveMember(auth.currentUser, person(f)); await open(auth.currentUser); });
go($('#reset form'), async f => {
  await A.sendPasswordResetEmail(auth, f.email.trim());
  return '가입된 이메일이면 비밀번호를 바꾸는 메일이 갑니다. 메일함과 스팸함을 확인해 주세요.';
});
go($('#profile'), async f => { const p = person(f); await F.updateDoc(memberRef(auth.currentUser.uid), p);
  $('#hello').textContent = `${p.name}님, 반갑습니다.`; return '저장했습니다.'; });
go($('#leave'), async f => {
  const u = auth.currentUser;
  await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, f.password));
  await F.deleteDoc(memberRef(u.uid));
  await F.deleteDoc(F.doc(db, 'users', u.uid));
  await A.deleteUser(u);
});
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => show(b.dataset.view)));
document.querySelectorAll('[data-logout]').forEach(b => b.addEventListener('click', () => A.signOut(auth)));
A.onAuthStateChanged(auth, user => {
  if (busy) return;
  document.querySelectorAll('#panels form').forEach(f => f.reset());
  open(user).catch(e => { console.error(e); $('#loading').textContent = '회원 정보를 불러오지 못했습니다. 새로고침해 주세요.'; $('#loading').hidden = false; });
  $('#loading').hidden = true;
});
