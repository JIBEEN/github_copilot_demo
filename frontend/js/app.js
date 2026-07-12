/* ============================================================
 * 마이프차 클론 — SPA 애플리케이션
 * 해시 라우팅 + localStorage 기반 상태 관리 (의존성 없음)
 * ============================================================ */

/* ---------- 유틸 ---------- */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const totalCost = (b) => Object.values(b.costs).reduce((a, v) => a + v, 0);
const catOf = (id) => CATEGORIES.find((c) => c.id === id);
const brandOf = (id) => BRANDS.find((b) => b.id === id);

/* 만원 단위 → "1억 2,340만원" */
function fmtMoney(man) {
  man = Math.round(man);
  if (man >= 10000) {
    const eok = Math.floor(man / 10000);
    const rest = man % 10000;
    return rest ? `${eok}억 ${rest.toLocaleString()}만원` : `${eok}억원`;
  }
  return `${man.toLocaleString()}만원`;
}
const fmtNum = (n) => n.toLocaleString();
/* 카드용 축약 표기 → "1.5억원" */
function fmtMoneyShort(man) {
  man = Math.round(man);
  if (man >= 10000) {
    const eok = Math.round(man / 1000) / 10;
    return `${Number.isInteger(eok) ? eok : eok.toFixed(1)}억원`;
  }
  return `${man.toLocaleString()}만원`;
}

/* ---------- 저장소 상태 ---------- */
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, val) { localStorage.setItem(key, JSON.stringify(val)); },
};
const state = {
  favs: store.get('mf_favs', []),
  compare: store.get('mf_compare', []),
  user: store.get('mf_user', null),
  recent: store.get('mf_recent', []),
};
const saveFavs = () => store.set('mf_favs', state.favs);
const saveCompare = () => store.set('mf_compare', state.compare);
const saveRecent = () => store.set('mf_recent', state.recent);

/* ---------- 토스트 ---------- */
function toast(msg, action) {
  const wrap = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${msg}</span>${action ? `<a class="t-act" href="${action.href}">${esc(action.label)}</a>` : ''}`;
  wrap.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 2400);
  setTimeout(() => el.remove(), 2800);
}

/* ---------- 찜 / 비교 ---------- */
function toggleFav(id) {
  const i = state.favs.indexOf(id);
  if (i >= 0) { state.favs.splice(i, 1); toast('찜 목록에서 뺐어요'); }
  else { state.favs.push(id); toast('❤️ 찜 목록에 담았어요', { label: '보러가기', href: '#/favorites' }); }
  saveFavs();
  renderHeaderState();
  refreshBrandButtons();
}
function toggleCompare(id) {
  const i = state.compare.indexOf(id);
  if (i >= 0) { state.compare.splice(i, 1); toast('비교함에서 뺐어요'); }
  else if (state.compare.length >= 3) { toast('비교함에는 최대 3개까지 담을 수 있어요'); return; }
  else { state.compare.push(id); toast('⚖️ 비교함에 담았어요', { label: '비교하기', href: '#/compare' }); }
  saveCompare();
  renderHeaderState();
  refreshBrandButtons();
}
function refreshBrandButtons() {
  $$('[data-fav]').forEach((btn) => btn.classList.toggle('on-fav', state.favs.includes(btn.dataset.fav)));
  $$('[data-cmp]').forEach((btn) => btn.classList.toggle('on-cmp', state.compare.includes(btn.dataset.cmp)));
}
function pushRecent(id) {
  state.recent = [id, ...state.recent.filter((r) => r !== id)].slice(0, 8);
  saveRecent();
}

/* ---------- 공용 컴포넌트 ---------- */
function brandLogo(b, extra = '') {
  return `<div class="brand-logo ${extra}" style="background:${b.color}">${esc(b.name[0])}</div>`;
}
function brandTags(b) {
  return `${b.isHot ? '<span class="tag tag-hot">HOT</span>' : ''}${b.isNew ? '<span class="tag tag-new">NEW</span>' : ''}`;
}
function brandCard(b) {
  return `
  <a class="brand-card" href="#/brand/${b.id}">
    <div class="bc-actions">
      <button class="icon-btn" data-fav="${b.id}" aria-label="찜" title="찜하기">♥</button>
      <button class="icon-btn" data-cmp="${b.id}" aria-label="비교" title="비교함 담기">⚖</button>
    </div>
    <div class="bc-top">
      ${brandLogo(b)}
      <div>
        <div class="bc-name">${esc(b.name)} ${brandTags(b)}</div>
        <div class="bc-tagline">${esc(catOf(b.category).name)} · ${esc(b.tagline)}</div>
      </div>
    </div>
    <div class="bc-metrics">
      <div class="m"><span>창업비용</span><b>${fmtMoneyShort(totalCost(b))}</b></div>
      <div class="m"><span>월평균 매출</span><b>${fmtMoneyShort(b.monthlySales)}</b></div>
      <div class="m"><span>가맹점</span><b>${fmtNum(b.stores)}개</b></div>
    </div>
  </a>`;
}
function rankList(brands, valFn, valCap) {
  return `<div class="rank-list">${brands.map((b, i) => `
    <a class="rank-item" href="#/brand/${b.id}">
      <span class="rank-no">${i + 1}</span>
      ${brandLogo(b)}
      <div class="rank-info"><b>${esc(b.name)}</b><span>${esc(catOf(b.category).name)}</span></div>
      <div class="rank-val"><b>${valFn(b)}</b><span>${valCap}</span></div>
    </a>`).join('')}</div>`;
}

/* ---------- 헤더 / 내비게이션 ---------- */
function renderHeaderState() {
  const cmpCount = state.compare.length;
  $$('.js-cmp-badge').forEach((el) => {
    el.textContent = cmpCount;
    el.classList.toggle('hidden', cmpCount === 0);
  });
  const box = $('#auth-box');
  if (state.user) {
    box.innerHTML = `
      <div class="user-chip">
        <span class="avatar">${esc(state.user.name[0])}</span>
        <span>${esc(state.user.name)}님</span>
      </div>
      <button class="btn-logout" id="btn-logout">로그아웃</button>`;
    $('#btn-logout').onclick = () => {
      state.user = null; store.set('mf_user', null);
      renderHeaderState(); toast('로그아웃했어요');
    };
  } else {
    box.innerHTML = `<button class="btn-login" id="btn-login">로그인</button>`;
    $('#btn-login').onclick = () => openAuthModal('login');
  }
}
function markActiveNav(route) {
  const key = route.split('/')[1] || 'home';
  const map = { '': 'home', brand: 'brands', brands: 'brands', compare: 'compare', calculator: 'calculator', magazine: 'magazine', favorites: 'favorites' };
  const active = map[key] || 'home';
  $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === active));
}

/* ---------- 모달 ---------- */
function openModal(html, onMount) {
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-back';
  back.id = 'modal-back';
  back.innerHTML = `<div class="modal"><div class="modal-head"><button class="modal-close" aria-label="닫기">✕</button></div>${html}</div>`;
  document.body.appendChild(back);
  back.addEventListener('click', (e) => { if (e.target === back) closeModal(); });
  $('.modal-close', back).onclick = closeModal;
  if (onMount) onMount(back);
}
function closeModal() { $('#modal-back')?.remove(); }

/* 로그인 / 회원가입 (데모: localStorage) */
function openAuthModal(mode) {
  const isLogin = mode === 'login';
  openModal(`
    <h3>${isLogin ? '로그인' : '회원가입'}</h3>
    <p class="modal-sub">${isLogin ? '창업 준비, 마이프차 클론과 함께하세요' : '30초면 가입할 수 있어요'}</p>
    <form id="auth-form">
      ${isLogin ? '' : `<div class="field"><label>이름</label><input name="name" placeholder="홍길동" required></div>`}
      <div class="field"><label>이메일</label><input name="email" type="email" placeholder="you@example.com" required></div>
      <div class="field"><label>비밀번호</label><input name="pw" type="password" placeholder="8자 이상" minlength="4" required></div>
      <div class="form-error hidden" id="auth-err"></div>
      <button class="btn btn-primary btn-block" type="submit">${isLogin ? '로그인' : '가입하기'}</button>
    </form>
    <div class="auth-switch">
      ${isLogin ? '아직 회원이 아니신가요? <button type="button" id="auth-sw">회원가입</button>'
                : '이미 계정이 있나요? <button type="button" id="auth-sw">로그인</button>'}
    </div>`, (back) => {
    $('#auth-sw', back).onclick = () => openAuthModal(isLogin ? 'signup' : 'login');
    $('#auth-form', back).onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const email = fd.get('email').trim();
      const users = store.get('mf_users', {});
      const err = $('#auth-err', back);
      if (isLogin) {
        const u = users[email];
        if (!u || u.pw !== fd.get('pw')) {
          err.textContent = '이메일 또는 비밀번호가 맞지 않아요. (데모: 먼저 회원가입을 해주세요)';
          err.classList.remove('hidden');
          return;
        }
        state.user = { name: u.name, email };
      } else {
        if (users[email]) {
          err.textContent = '이미 가입된 이메일이에요.';
          err.classList.remove('hidden');
          return;
        }
        users[email] = { name: fd.get('name').trim(), pw: fd.get('pw') };
        store.set('mf_users', users);
        state.user = { name: users[email].name, email };
      }
      store.set('mf_user', state.user);
      closeModal(); renderHeaderState();
      toast(`${state.user.name}님, 환영합니다! 👋`);
    };
  });
}

/* 창업 상담 신청 */
function openConsultModal(brand) {
  openModal(`
    <h3>무료 창업 상담 신청</h3>
    <p class="modal-sub">${brand ? `<b>${esc(brand.name)}</b> 브랜드 담당자가 연락드려요` : '창업 전문 매니저가 연락드려요'} (데모 — 실제 전송되지 않습니다)</p>
    <form id="consult-form">
      <div class="field"><label>이름</label><input name="name" value="${state.user ? esc(state.user.name) : ''}" required></div>
      <div class="field"><label>연락처</label><input name="phone" type="tel" placeholder="010-0000-0000" pattern="[0-9\\-]{9,13}" required></div>
      <div class="field"><label>희망 지역</label>
        <select name="region"><option>서울</option><option>경기·인천</option><option>충청</option><option>전라</option><option>경상</option><option>강원·제주</option></select>
      </div>
      <div class="field"><label>가용 예산</label>
        <select name="budget"><option>5천만원 미만</option><option>5천만원~1억</option><option>1억~2억</option><option>2억 이상</option><option>미정</option></select>
      </div>
      <div class="field"><label>문의 내용 (선택)</label><textarea name="memo" rows="3" placeholder="궁금한 점을 자유롭게 적어주세요"></textarea></div>
      <button class="btn btn-primary btn-block" type="submit">상담 신청하기</button>
    </form>`, (back) => {
    $('#consult-form', back).onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const consults = store.get('mf_consults', []);
      consults.push({
        brand: brand?.name ?? null, name: fd.get('name'), phone: fd.get('phone'),
        region: fd.get('region'), budget: fd.get('budget'), memo: fd.get('memo'), at: new Date().toISOString(),
      });
      store.set('mf_consults', consults);
      closeModal();
      toast('✅ 상담 신청이 접수됐어요. 곧 연락드릴게요!');
    };
  });
}

/* ============================================================
 * 뷰: 홈
 * ============================================================ */
function viewHome() {
  const hot = BRANDS.filter((b) => b.isHot);
  const cheap = [...BRANDS].sort((a, b) => totalCost(a) - totalCost(b)).slice(0, 5);
  const sales = [...BRANDS].sort((a, b) => b.monthlySales - a.monthlySales).slice(0, 5);
  const growing = [...BRANDS]
    .sort((a, b) => (b.storesTrend.at(-1) / b.storesTrend[0]) - (a.storesTrend.at(-1) / a.storesTrend[0]))
    .slice(0, 5);
  const newBrands = BRANDS.filter((b) => b.isNew);
  const recent = state.recent.map(brandOf).filter(Boolean);
  const totalStores = BRANDS.reduce((a, b) => a + b.stores, 0);

  return `
  <div class="hero">
    <div class="container">
      <h1>창업의 시작과 끝,<br>비교하고 결정하세요</h1>
      <p class="sub">브랜드별 창업비용·매출·가맹점 수를 투명하게 비교하는 창업 플랫폼 (클론 데모)</p>
      <div class="hero-stats">
        <div class="stat"><b>${BRANDS.length}</b><span>입점 브랜드</span></div>
        <div class="stat"><b>${fmtNum(totalStores)}</b><span>전국 가맹점</span></div>
        <div class="stat"><b>${CATEGORIES.length}</b><span>업종 카테고리</span></div>
      </div>
      <div class="searchbox">
        <input id="home-search" type="search" placeholder="브랜드명, 업종으로 검색해보세요" autocomplete="off">
        <button class="search-btn" id="home-search-btn" aria-label="검색">🔍</button>
        <div class="search-suggest hidden" id="search-suggest"></div>
      </div>
      <div class="hot-keywords">
        ${POPULAR_KEYWORDS.map((k) => `<a class="chip" href="#/brands?q=${encodeURIComponent(k)}">#${esc(k)}</a>`).join('')}
      </div>
    </div>
  </div>

  <div class="container">
    <section class="section">
      <div class="section-head"><h2 class="section-title">업종별 브랜드 찾기</h2></div>
      <div class="cat-grid">
        ${CATEGORIES.map((c) => `
          <a class="cat-item" href="#/brands?cat=${c.id}">
            <span class="ico">${c.icon}</span><span class="nm">${esc(c.name)}</span>
          </a>`).join('')}
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">🔥 지금 <span class="em">뜨는</span> 브랜드</h2>
        <a class="section-more" href="#/brands?sort=stores">전체보기 →</a>
      </div>
      <div class="hscroll">${hot.map(brandCard).join('')}</div>
    </section>

    <section class="section">
      <div class="section-head"><h2 class="section-title">한눈에 보는 <span class="em">랭킹</span></h2></div>
      <div class="rank-cols">
        <div>
          <div class="section-head"><h3 style="font-size:15px;font-weight:800">💸 창업비용 낮은 순</h3><a class="section-more" href="#/brands?sort=cost-asc">더보기</a></div>
          ${rankList(cheap, (b) => fmtMoney(totalCost(b)), '총 창업비용')}
        </div>
        <div>
          <div class="section-head"><h3 style="font-size:15px;font-weight:800">📈 월매출 높은 순</h3><a class="section-more" href="#/brands?sort=sales-desc">더보기</a></div>
          ${rankList(sales, (b) => fmtMoney(b.monthlySales), '월평균 매출')}
        </div>
        <div>
          <div class="section-head"><h3 style="font-size:15px;font-weight:800">🚀 빠르게 성장 중</h3><a class="section-more" href="#/brands?sort=stores">더보기</a></div>
          ${rankList(growing, (b) => `${Math.round((b.storesTrend.at(-1) / b.storesTrend[0] - 1) * 100)}%`, '5년 가맹점 성장률')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="cta-banner">
        <div>
          <h3>어떤 브랜드가 나에게 맞을지 고민되나요?</h3>
          <p>예산·지역·업종만 알려주시면 전문 매니저가 무료로 상담해드려요</p>
        </div>
        <button class="btn" id="cta-consult">무료 상담 신청</button>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">✨ 신규 입점 브랜드</h2>
        <a class="section-more" href="#/brands">전체보기 →</a>
      </div>
      <div class="hscroll">${newBrands.map(brandCard).join('')}</div>
    </section>

    ${recent.length ? `
    <section class="section">
      <div class="section-head"><h2 class="section-title">👀 최근 본 브랜드</h2></div>
      <div class="hscroll">${recent.map(brandCard).join('')}</div>
    </section>` : ''}

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">📰 창업 정보</h2>
        <a class="section-more" href="#/magazine">전체보기 →</a>
      </div>
      <div class="mag-grid">${ARTICLES.slice(0, 3).map(magCard).join('')}</div>
    </section>
  </div>`;
}
function mountHome() {
  $('#cta-consult').onclick = () => openConsultModal(null);
  const input = $('#home-search');
  const sug = $('#search-suggest');
  const go = (q) => { location.hash = `#/brands?q=${encodeURIComponent(q)}`; };
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { sug.classList.add('hidden'); return; }
    const hits = BRANDS.filter((b) =>
      b.name.toLowerCase().includes(q) ||
      catOf(b.category).name.includes(q) ||
      b.tagline.toLowerCase().includes(q)).slice(0, 6);
    if (!hits.length) { sug.classList.add('hidden'); return; }
    sug.innerHTML = hits.map((b) => `
      <button data-goto="${b.id}">🔍 <b>${esc(b.name)}</b><span class="s-cat">${esc(catOf(b.category).name)}</span></button>`).join('');
    sug.classList.remove('hidden');
    $$('button', sug).forEach((btn) => { btn.onclick = () => { location.hash = `#/brand/${btn.dataset.goto}`; }; });
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) go(input.value.trim()); });
  $('#home-search-btn').onclick = () => { if (input.value.trim()) go(input.value.trim()); };
  document.addEventListener('click', (e) => { if (!e.target.closest('.searchbox')) sug.classList.add('hidden'); }, { once: true });
}

/* ============================================================
 * 뷰: 브랜드 목록 (검색 / 필터 / 정렬)
 * ============================================================ */
const COST_RANGES = [
  { id: 'all', name: '전체' },
  { id: 'r1', name: '5천만원 이하', max: 5000 },
  { id: 'r2', name: '5천~1억', min: 5000, max: 10000 },
  { id: 'r3', name: '1억~2억', min: 10000, max: 20000 },
  { id: 'r4', name: '2억 이상', min: 20000 },
];
const SORTS = [
  { id: 'stores', name: '가맹점 많은 순', fn: (a, b) => b.stores - a.stores },
  { id: 'cost-asc', name: '창업비용 낮은 순', fn: (a, b) => totalCost(a) - totalCost(b) },
  { id: 'sales-desc', name: '월매출 높은 순', fn: (a, b) => b.monthlySales - a.monthlySales },
  { id: 'rating', name: '평점 높은 순', fn: (a, b) => b.rating - a.rating },
  { id: 'new', name: '신규 브랜드 순', fn: (a, b) => b.founded - a.founded },
];

function parseQuery(route) {
  const qi = route.indexOf('?');
  return qi < 0 ? new URLSearchParams() : new URLSearchParams(route.slice(qi + 1));
}
function filterBrands(p) {
  const q = (p.get('q') || '').toLowerCase();
  const cat = p.get('cat') || '';
  const cost = COST_RANGES.find((r) => r.id === (p.get('cost') || 'all')) || COST_RANGES[0];
  const sort = SORTS.find((s) => s.id === (p.get('sort') || 'stores')) || SORTS[0];
  let list = BRANDS.filter((b) => {
    if (cat && b.category !== cat) return false;
    const tc = totalCost(b);
    if (cost.min && tc < cost.min) return false;
    if (cost.max && tc > cost.max) return false;
    if (q) {
      const hay = `${b.name} ${catOf(b.category).name} ${b.tagline} ${b.desc}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  return list.sort(sort.fn);
}
function filterPanelHTML(p) {
  const cat = p.get('cat') || '';
  const cost = p.get('cost') || 'all';
  return `
    <div class="filter-group">
      <h4>업종</h4>
      <div class="filter-opts">
        <button class="chip ${!cat ? 'active' : ''}" data-f-cat="">전체</button>
        ${CATEGORIES.map((c) => `<button class="chip ${cat === c.id ? 'active' : ''}" data-f-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}
      </div>
    </div>
    <div class="filter-group">
      <h4>총 창업비용</h4>
      <div class="filter-opts">
        ${COST_RANGES.map((r) => `<button class="chip ${cost === r.id ? 'active' : ''}" data-f-cost="${r.id}">${esc(r.name)}</button>`).join('')}
      </div>
    </div>
    <button class="btn btn-ghost btn-sm filter-reset" data-f-reset>필터 초기화</button>`;
}
function viewBrands(route) {
  const p = parseQuery(route);
  const list = filterBrands(p);
  const sort = p.get('sort') || 'stores';
  return `
  <div class="container">
    <div class="page-head">
      <h2>브랜드 찾기</h2>
      <p>창업비용·매출·가맹점 수를 비교하며 나에게 맞는 브랜드를 찾아보세요</p>
    </div>
    <div class="list-layout">
      <aside>
        <div class="filter-panel" id="filter-desktop">${filterPanelHTML(p)}</div>
      </aside>
      <div>
        <div class="list-toolbar" style="margin-bottom:12px">
          <div class="list-search">
            <span class="s-ico">🔍</span>
            <input id="brands-q" type="search" placeholder="브랜드명·키워드 검색" value="${esc(p.get('q') || '')}">
          </div>
          <button class="btn btn-ghost btn-sm btn-filter-open" id="open-filter">필터 ⚙️</button>
        </div>
        <div class="list-toolbar" style="margin-bottom:14px">
          <span class="result-count">총 <b>${list.length}</b>개 브랜드</span>
          <select id="brands-sort">
            ${SORTS.map((s) => `<option value="${s.id}" ${s.id === sort ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
          </select>
        </div>
        ${list.length
          ? `<div class="brand-grid">${list.map(brandCard).join('')}</div>`
          : `<div class="empty"><div class="big">🔍</div>조건에 맞는 브랜드가 없어요.<br>필터를 조정해보세요.</div>`}
      </div>
    </div>
  </div>`;
}
function mountBrands(route) {
  const p = parseQuery(route);
  const apply = (mut) => {
    mut(p);
    location.hash = `#/brands${p.toString() ? '?' + p.toString() : ''}`;
  };
  const bindFilterPanel = (rootEl) => {
    $$('[data-f-cat]', rootEl).forEach((b) => { b.onclick = () => apply((p) => { b.dataset.fCat ? p.set('cat', b.dataset.fCat) : p.delete('cat'); }); });
    $$('[data-f-cost]', rootEl).forEach((b) => { b.onclick = () => apply((p) => { b.dataset.fCost === 'all' ? p.delete('cost') : p.set('cost', b.dataset.fCost); }); });
    $$('[data-f-reset]', rootEl).forEach((b) => { b.onclick = () => { location.hash = '#/brands'; }; });
  };
  bindFilterPanel($('#filter-desktop'));
  $('#brands-sort').onchange = (e) => apply((p) => p.set('sort', e.target.value));
  const q = $('#brands-q');
  let t;
  q.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(() => apply((p) => { q.value.trim() ? p.set('q', q.value.trim()) : p.delete('q'); }), 450);
  });
  /* 모바일 필터 바텀시트 */
  $('#open-filter').onclick = () => {
    const back = document.createElement('div');
    back.className = 'sheet-back'; back.id = 'sheet-back';
    const sheet = document.createElement('div');
    sheet.className = 'sheet'; sheet.id = 'filter-sheet';
    sheet.innerHTML = `<div class="grabber"></div>${filterPanelHTML(p)}`;
    document.body.append(back, sheet);
    const close = () => { back.remove(); sheet.remove(); };
    back.onclick = close;
    bindFilterPanel(sheet);
  };
}

/* ============================================================
 * 뷰: 브랜드 상세
 * ============================================================ */
function trendChartSVG(b) {
  const W = 560, H = 200, padL = 8, padR = 8, padT = 28, padB = 26;
  const data = b.storesTrend;
  const year = new Date().getFullYear();
  const years = data.map((_, i) => year - (data.length - 1 - i));
  const max = Math.max(...data);
  const n = data.length;
  const gap = 14;
  const bw = (W - padL - padR - gap * (n - 1)) / n;
  const bars = data.map((v, i) => {
    const h = Math.max(4, (v / max) * (H - padT - padB));
    const x = padL + i * (bw + gap);
    const y = H - padB - h;
    const isLast = i === n - 1;
    return `
      <g>
        <path class="bar" d="M${x},${H - padB} L${x},${y + 4} Q${x},${y} ${x + 4},${y} L${x + bw - 4},${y} Q${x + bw},${y} ${x + bw},${y + 4} L${x + bw},${H - padB} Z"
          ${isLast ? '' : 'opacity=".45"'}></path>
        ${isLast ? `<text x="${x + bw / 2}" y="${y - 8}" text-anchor="middle" font-size="13" font-weight="800" fill="#191F28">${fmtNum(v)}</text>` : ''}
        <text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="11" fill="#8B95A1">${years[i]}</text>
        <rect class="bar-hit" x="${x - gap / 2}" y="0" width="${bw + gap}" height="${H - padB}"
          data-tip="${years[i]}년 · ${fmtNum(v)}개" data-tx="${x + bw / 2}" data-ty="${y}"></rect>
      </g>`;
  }).join('');
  return `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(b.name)} 연도별 가맹점 수 추이">
    <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#E5E8EB" stroke-width="1"/>
    ${bars}</svg>`;
}
function viewBrandDetail(route) {
  const id = route.split('/')[2]?.split('?')[0];
  const b = brandOf(id);
  if (!b) return `<div class="container"><div class="empty" style="margin-top:24px"><div class="big">🤔</div>브랜드를 찾을 수 없어요.</div></div>`;
  pushRecent(b.id);
  const tc = totalCost(b);
  const cat = catOf(b.category);
  const growth = Math.round((b.storesTrend.at(-1) / b.storesTrend.at(-2) - 1) * 100);
  const maxCost = Math.max(...Object.values(b.costs));
  const similar = BRANDS.filter((x) => x.category === b.category && x.id !== b.id);

  return `
  <div class="container page-detail-pad">
    <div class="detail-hero">
      <div class="detail-top">
        ${brandLogo(b)}
        <div>
          <div class="detail-name">${esc(b.name)} ${brandTags(b)}</div>
          <div class="detail-tagline">${esc(b.tagline)}</div>
          <div class="detail-sub">${esc(cat.name)} · ${b.founded}년 설립 · 기준 평수 ${b.area}평 · ⭐ ${b.rating} (${b.reviews})</div>
        </div>
        <div class="detail-actions">
          <button class="icon-btn" data-fav="${b.id}" title="찜하기">♥</button>
          <button class="icon-btn" data-cmp="${b.id}" title="비교함 담기">⚖</button>
        </div>
      </div>
      <div class="stat-tiles">
        <div class="stat-tile"><span>총 창업비용</span><b>${fmtMoney(tc)}</b></div>
        <div class="stat-tile"><span>월평균 매출</span><b>${fmtMoney(b.monthlySales)}</b></div>
        <div class="stat-tile"><span>가맹점 수</span><b>${fmtNum(b.stores)}개</b><span class="delta">▲ ${growth}%</span></div>
        <div class="stat-tile"><span>평당 창업비용</span><b>${fmtMoney(Math.round(tc / b.area))}</b></div>
      </div>
    </div>

    <div class="panel">
      <h3>브랜드 소개</h3>
      <p class="desc">${esc(b.desc)}</p>
    </div>

    <div class="panel">
      <h3>창업비용 구성</h3>
      <p class="panel-sub">기준 평수 ${b.area}평 · 점포 임차비(보증금·권리금) 별도</p>
      <div class="cost-rows">
        ${Object.entries(b.costs).map(([k, v]) => `
          <div class="cost-row">
            <span class="lbl">${esc(k)}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.max(2, (v / maxCost) * 100)}%"></div></div>
            <span class="val">${v ? fmtMoney(v) : '—'}</span>
          </div>`).join('')}
      </div>
      <div class="cost-total"><span>총 창업비용</span><b>${fmtMoney(tc)}</b></div>
      <p class="footnote">※ 데모용 가상 수치입니다. 실제 창업비용은 정보공개서를 확인하세요.</p>
    </div>

    <div class="panel">
      <h3>가맹점 수 추이</h3>
      <p class="panel-sub">최근 5년, 연말 기준</p>
      <div class="chart-wrap" id="trend-wrap">
        ${trendChartSVG(b)}
        <div class="chart-tip" id="trend-tip"></div>
      </div>
    </div>

    <div class="panel">
      <h3>간단 수익 시뮬레이션</h3>
      <p class="panel-sub">월매출을 조정해 예상 수익 구조를 확인해보세요 (업계 평균 비율 기반 데모)</p>
      <div class="sim-grid">
        <div>
          <div class="field">
            <label>예상 월매출</label>
            <div class="range-row">
              <input type="range" id="sim-sales" min="${Math.round(b.monthlySales * 0.4)}" max="${Math.round(b.monthlySales * 1.8)}" step="100" value="${b.monthlySales}">
              <span class="range-val" id="sim-sales-val"></span>
            </div>
          </div>
        </div>
        <div class="sim-out" id="sim-out"></div>
      </div>
    </div>

    ${similar.length ? `
    <section class="section">
      <div class="section-head"><h2 class="section-title">비슷한 브랜드</h2></div>
      <div class="hscroll">${similar.map(brandCard).join('')}</div>
    </section>` : ''}
  </div>

  <div class="detail-cta">
    <div class="detail-cta-inner">
      <div class="price">총 창업비용 <b>${fmtMoney(tc)}</b></div>
      <button class="icon-btn" data-fav="${b.id}" title="찜하기" style="width:46px;height:46px;font-size:18px">♥</button>
      <button class="btn btn-primary" id="detail-consult">이 브랜드 창업 상담받기</button>
    </div>
  </div>`;
}
function mountBrandDetail(route) {
  const id = route.split('/')[2]?.split('?')[0];
  const b = brandOf(id);
  if (!b) return;
  $('#detail-consult').onclick = () => openConsultModal(b);

  /* 차트 툴팁 */
  const wrap = $('#trend-wrap');
  const tip = $('#trend-tip');
  const svg = $('.trend-svg', wrap);
  $$('.bar-hit', wrap).forEach((hit) => {
    hit.addEventListener('mouseenter', () => {
      const r = svg.getBoundingClientRect();
      const sx = r.width / svg.viewBox.baseVal.width;
      const sy = r.height / svg.viewBox.baseVal.height;
      tip.textContent = hit.dataset.tip;
      tip.style.left = `${hit.dataset.tx * sx}px`;
      tip.style.top = `${hit.dataset.ty * sy}px`;
      tip.classList.add('show');
    });
    hit.addEventListener('mouseleave', () => tip.classList.remove('show'));
  });

  /* 수익 시뮬레이터 */
  const slider = $('#sim-sales');
  const render = () => {
    const sales = +slider.value;
    const cogs = sales * 0.38, labor = sales * 0.18, rent = sales * 0.10, etc = sales * 0.08;
    const profit = sales - cogs - labor - rent - etc;
    $('#sim-sales-val').textContent = fmtMoney(sales);
    $('#sim-out').innerHTML = `
      <div class="row"><span>월매출</span><span>${fmtMoney(sales)}</span></div>
      <div class="row"><span>식자재·원가 (38%)</span><span>- ${fmtMoney(cogs)}</span></div>
      <div class="row"><span>인건비 (18%)</span><span>- ${fmtMoney(labor)}</span></div>
      <div class="row"><span>임차료 (10%)</span><span>- ${fmtMoney(rent)}</span></div>
      <div class="row"><span>기타 운영비 (8%)</span><span>- ${fmtMoney(etc)}</span></div>
      <div class="row total"><span>예상 월수익</span><b>${fmtMoney(profit)}</b></div>`;
  };
  slider.addEventListener('input', render);
  render();
}

/* ============================================================
 * 뷰: 비교함
 * ============================================================ */
function viewCompare() {
  const items = state.compare.map(brandOf).filter(Boolean);
  if (!items.length) {
    return `
    <div class="container">
      <div class="page-head"><h2>브랜드 비교함</h2><p>최대 3개 브랜드의 핵심 지표를 나란히 비교해보세요</p></div>
      <div class="empty" style="margin-top:16px">
        <div class="big">⚖️</div>비교함이 비어 있어요.<br>브랜드 카드의 ⚖ 버튼을 눌러 담아보세요.<br><br>
        <a class="btn btn-primary btn-sm" href="#/brands">브랜드 보러가기</a>
      </div>
    </div>`;
  }
  const rows = [
    { label: '업종', fn: (b) => esc(catOf(b.category).name) },
    { label: '총 창업비용', fn: (b) => fmtMoney(totalCost(b)), bestFn: (b) => -totalCost(b) },
    { label: '월평균 매출', fn: (b) => fmtMoney(b.monthlySales), bestFn: (b) => b.monthlySales },
    { label: '가맹점 수', fn: (b) => `${fmtNum(b.stores)}개`, bestFn: (b) => b.stores },
    { label: '평당 창업비용', fn: (b) => fmtMoney(Math.round(totalCost(b) / b.area)), bestFn: (b) => -totalCost(b) / b.area },
    { label: '기준 평수', fn: (b) => `${b.area}평` },
    { label: '평점', fn: (b) => `⭐ ${b.rating}`, bestFn: (b) => b.rating },
    { label: '설립연도', fn: (b) => `${b.founded}년` },
    { label: '5년 성장률', fn: (b) => `${Math.round((b.storesTrend.at(-1) / b.storesTrend[0] - 1) * 100)}%`, bestFn: (b) => b.storesTrend.at(-1) / b.storesTrend[0] },
  ];
  return `
  <div class="container">
    <div class="page-head"><h2>브랜드 비교함</h2><p>항목별 우위 브랜드는 <b style="color:var(--primary)">파란색</b>으로 표시돼요</p></div>
    <div class="compare-scroll" style="margin-top:16px">
      <table class="compare-table">
        <thead>
          <tr>
            <th class="row-label">항목</th>
            ${items.map((b) => `
              <th>
                <a class="cmp-brand" href="#/brand/${b.id}">${brandLogo(b)} ${esc(b.name)}</a>
                <button class="cmp-remove" data-cmp-rm="${b.id}">✕ 빼기</button>
              </th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${rows.map((row) => {
            let bestIdx = -1;
            if (row.bestFn && items.length > 1) {
              const vals = items.map(row.bestFn);
              bestIdx = vals.indexOf(Math.max(...vals));
            }
            return `<tr>
              <td class="row-label">${row.label}</td>
              ${items.map((b, i) => `<td class="${i === bestIdx ? 'best' : ''}">${row.fn(b)}${i === bestIdx ? '<span class="best-mark">BEST</span>' : ''}</td>`).join('')}
            </tr>`;
          }).join('')}
          <tr>
            <td class="row-label">상담</td>
            ${items.map((b) => `<td><button class="btn btn-primary btn-sm" data-cmp-consult="${b.id}">상담 신청</button></td>`).join('')}
          </tr>
        </tbody>
      </table>
    </div>
  </div>`;
}
function mountCompare() {
  $$('[data-cmp-rm]').forEach((btn) => { btn.onclick = () => { toggleCompare(btn.dataset.cmpRm); render(); }; });
  $$('[data-cmp-consult]').forEach((btn) => { btn.onclick = () => openConsultModal(brandOf(btn.dataset.cmpConsult)); });
}

/* ============================================================
 * 뷰: 창업비용 계산기
 * ============================================================ */
function viewCalculator() {
  return `
  <div class="container">
    <div class="page-head"><h2>창업비용 계산기</h2><p>업종·평수·지역을 고르면 예상 창업비용을 계산해드려요 (데모용 추정치)</p></div>
    <div class="calc-layout">
      <div class="panel" style="margin-top:0">
        <div class="field">
          <label>업종</label>
          <select id="calc-cat">
            ${CATEGORIES.map((c) => `<option value="${c.id}">${c.icon} ${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>매장 평수</label>
          <div class="range-row">
            <input type="range" id="calc-area" min="5" max="80" step="1" value="15">
            <span class="range-val" id="calc-area-val">15평</span>
          </div>
        </div>
        <div class="field">
          <label>지역</label>
          <select id="calc-region">
            ${CALC_PARAMS.regions.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <div class="panel" style="margin-top:0">
          <span class="calc-result-cap">예상 총 창업비용</span>
          <div class="calc-result-num" id="calc-total"></div>
          <div class="cost-rows" style="margin-top:16px" id="calc-rows"></div>
          <p class="footnote">※ 점포 임차 보증금·권리금 제외. 실제 비용은 브랜드·상권에 따라 달라져요.</p>
        </div>
        <div class="panel">
          <h3>이 예산으로 가능한 브랜드</h3>
          <p class="panel-sub">계산된 예산 ±20% 범위의 브랜드예요</p>
          <div id="calc-match"></div>
        </div>
      </div>
    </div>
  </div>`;
}
function mountCalculator() {
  const catSel = $('#calc-cat'), areaRange = $('#calc-area'), regionSel = $('#calc-region');
  const render = () => {
    const cp = CALC_PARAMS.byCategory[catSel.value];
    const region = CALC_PARAMS.regions.find((r) => r.id === regionSel.value);
    const area = +areaRange.value;
    $('#calc-area-val').textContent = `${area}평`;
    const interior = Math.round(cp.perPyeong * area * region.mult);
    const equip = Math.round(cp.equip * (0.8 + area / 100));
    const base = cp.base;
    const etc = Math.round((interior + equip + base) * 0.08);
    const total = interior + equip + base + etc;
    const parts = { '가맹비·교육·보증금': base, '인테리어': interior, '장비·집기': equip, '기타 잡비': etc };
    const maxV = Math.max(...Object.values(parts));
    $('#calc-total').textContent = fmtMoney(total);
    $('#calc-rows').innerHTML = Object.entries(parts).map(([k, v]) => `
      <div class="cost-row">
        <span class="lbl" style="width:auto">${k}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(v / maxV) * 100}%"></div></div>
        <span class="val">${fmtMoney(v)}</span>
      </div>`).join('');
    const matches = BRANDS
      .filter((b) => Math.abs(totalCost(b) - total) <= total * 0.2)
      .sort((a, b) => Math.abs(totalCost(a) - total) - Math.abs(totalCost(b) - total))
      .slice(0, 4);
    $('#calc-match').innerHTML = matches.length
      ? `<div class="brand-grid" style="grid-template-columns:1fr">${matches.map(brandCard).join('')}</div>`
      : `<div class="empty">이 예산대의 브랜드가 없어요</div>`;
    refreshBrandButtons();
  };
  catSel.onchange = render;
  regionSel.onchange = render;
  areaRange.oninput = render;
  render();
}

/* ============================================================
 * 뷰: 매거진 (창업 정보)
 * ============================================================ */
function magCard(a) {
  return `
  <a class="mag-card" href="#/magazine/${a.id}">
    <div class="mag-emoji">${a.emoji}</div>
    <div class="mag-tag">${esc(a.tag)}</div>
    <div class="mag-title">${esc(a.title)}</div>
    <div class="mag-summary">${esc(a.summary)}</div>
    <div class="mag-meta">${a.date} · ${a.readTime}분 읽기</div>
  </a>`;
}
function viewMagazine() {
  return `
  <div class="container">
    <div class="page-head"><h2>창업 정보</h2><p>창업 준비에 꼭 필요한 가이드와 트렌드를 전해드려요</p></div>
    <div class="mag-grid" style="margin-top:16px">${ARTICLES.map(magCard).join('')}</div>
  </div>`;
}
function viewArticle(route) {
  const id = route.split('/')[2];
  const a = ARTICLES.find((x) => x.id === id);
  if (!a) return `<div class="container"><div class="empty" style="margin-top:24px"><div class="big">📄</div>글을 찾을 수 없어요.</div></div>`;
  const others = ARTICLES.filter((x) => x.id !== id).slice(0, 3);
  return `
  <div class="container">
    <div class="article-body">
      <div class="mag-tag">${esc(a.tag)}</div>
      <h1>${esc(a.title)}</h1>
      <div class="meta">${a.date} · ${a.readTime}분 읽기</div>
      ${a.body.map((pg) => `<p>${esc(pg)}</p>`).join('')}
    </div>
    <section class="section">
      <div class="section-head"><h2 class="section-title">다른 글 더보기</h2></div>
      <div class="mag-grid">${others.map(magCard).join('')}</div>
    </section>
  </div>`;
}

/* ============================================================
 * 뷰: 찜한 브랜드
 * ============================================================ */
function viewFavorites() {
  const items = state.favs.map(brandOf).filter(Boolean);
  return `
  <div class="container">
    <div class="page-head"><h2>찜한 브랜드</h2><p>관심 브랜드를 모아두고 천천히 비교해보세요</p></div>
    ${items.length
      ? `<div class="brand-grid" style="margin-top:16px">${items.map(brandCard).join('')}</div>`
      : `<div class="empty" style="margin-top:16px"><div class="big">💙</div>아직 찜한 브랜드가 없어요.<br>마음에 드는 브랜드에 ♥를 눌러보세요.<br><br><a class="btn btn-primary btn-sm" href="#/brands">브랜드 보러가기</a></div>`}
  </div>`;
}

/* ============================================================
 * 라우터
 * ============================================================ */
const routes = [
  { match: /^\/?$/, view: viewHome, mount: mountHome },
  { match: /^\/brands/, view: viewBrands, mount: mountBrands },
  { match: /^\/brand\//, view: viewBrandDetail, mount: mountBrandDetail },
  { match: /^\/compare/, view: viewCompare, mount: mountCompare },
  { match: /^\/calculator/, view: viewCalculator, mount: mountCalculator },
  { match: /^\/magazine\/.+/, view: viewArticle },
  { match: /^\/magazine/, view: viewMagazine },
  { match: /^\/favorites/, view: viewFavorites },
];
function currentRoute() {
  return location.hash.replace(/^#/, '') || '/';
}
function render() {
  const route = currentRoute();
  const r = routes.find((r) => r.match.test(route)) || routes[0];
  const root = $('#app');
  root.innerHTML = `<div class="view">${r.view(route)}</div>`;
  closeModal();
  $('#sheet-back')?.remove();
  $('#filter-sheet')?.remove();
  if (r.mount) r.mount(route);
  refreshBrandButtons();
  markActiveNav(route);
  window.scrollTo({ top: 0 });
}

/* 카드 안 찜/비교 버튼: 카드 링크 이동을 막고 동작 (이벤트 위임) */
document.addEventListener('click', (e) => {
  const fav = e.target.closest('[data-fav]');
  if (fav) { e.preventDefault(); e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
  const cmp = e.target.closest('[data-cmp]');
  if (cmp) { e.preventDefault(); e.stopPropagation(); toggleCompare(cmp.dataset.cmp); return; }
});

window.addEventListener('hashchange', render);
window.addEventListener('DOMContentLoaded', () => {
  renderHeaderState();
  render();
});
