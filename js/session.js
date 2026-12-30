// 상단 메뉴의 로그인/마이페이지 표시
import { auth, A } from './ksedi.js';
A.onAuthStateChanged(auth, user => {
  document.querySelectorAll('[data-login]').forEach(a => { a.textContent = user ? '마이페이지' : '로그인 · 회원가입'; });
});
