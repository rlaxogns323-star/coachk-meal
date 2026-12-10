/* COACH K 식단 기록 — 화면과 계산
   기록은 이 휴대폰(브라우저) 안에만 저장됩니다. 저장 이름: coachk_meal_v1 */
(function () {
  'use strict';

  const KEY = 'coachk_meal_v1';
  const MEALS = [['b', '아침'], ['l', '점심'], ['d', '저녁'], ['s', '간식']];
  const MEAL_NAME = Object.fromEntries(MEALS);
  const MAC = [['c', '탄수화물', '탄', 4], ['p', '단백질', '단', 4], ['f', '지방', '지', 9]];
  const PRESETS = [
    { id: 'balance', name: '균형', r: [50, 20, 30], d: '일반적인 건강 식단' },
    { id: 'diet', name: '다이어트', r: [40, 30, 30], d: '단백질 늘리고 감량' },
    { id: 'bulk', name: '근육 증가', r: [50, 25, 25], d: '운동 에너지 + 단백질' },
    { id: 'lowcarb', name: '저탄수', r: [25, 35, 40], d: '탄수화물 줄이기' }
  ];
  const ACT = [[30, '활동 적음', '앉아서 일함'], [33, '보통', '주 3회 운동'], [36, '많음', '거의 매일 운동']];
  const GOAL = [[-500, '감량'], [0, '유지'], [300, '증량']];
  const WEEK = '일월화수목금토';
  const FOODS = window.FOODS || [];
  const CATS = window.FOOD_CATS || [];

  const $ = (id) => document.getElementById(id);
  const viewEl = $('view');
  const sheetWrap = $('sheetWrap');
  const sheetEl = $('sheet');

  /* ───── 저장 ───── */
  function fill(s) {
    s = s && typeof s === 'object' ? s : {};
    s.settings = Object.assign({ target: 2000, ratio: [50, 20, 30], preset: 'balance', weight: '', act: 1, goal: 1 }, s.settings || {});
    s.days = s.days && typeof s.days === 'object' ? s.days : {};
    s.custom = Array.isArray(s.custom) ? s.custom : [];
    s.recent = Array.isArray(s.recent) ? s.recent : [];
    return s;
  }
  function load() {
    try { return fill(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return fill({}); }
  }
  let S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('저장 공간이 부족합니다'); }
  }

  /* ───── 계산 ───── */
  const kcalOf = (b) => (b.k != null ? b.k : b.c * 4 + b.p * 4 + b.f * 9);
  const factor = (e) => (e.mode === 'g' ? (e.g ? e.qty / e.g : 0) : e.qty);
  function totalOf(e) {
    const x = factor(e);
    return { k: kcalOf(e) * x, c: e.c * x, p: e.p * x, f: e.f * x };
  }
  function sum(list) {
    const t = { k: 0, c: 0, p: 0, f: 0 };
    (list || []).forEach((e) => { const v = totalOf(e); t.k += v.k; t.c += v.c; t.p += v.p; t.f += v.f; });
    return t;
  }
  function goals() {
    const st = S.settings, r = st.ratio;
    return { k: st.target, c: st.target * r[0] / 100 / 4, p: st.target * r[1] / 100 / 4, f: st.target * r[2] / 100 / 9 };
  }
  // 탄·단·지가 칼로리에서 차지하는 비율(%)
  function shareOf(t) {
    const a = [t.c * 4, t.p * 4, t.f * 9], s = a[0] + a[1] + a[2];
    if (s <= 0) return null;
    const pct = a.map((v) => Math.round(v / s * 100));
    pct[2] = 100 - pct[0] - pct[1];
    return { pct, raw: a.map((v) => v / s * 100) };
  }

  /* ───── 글자 모양 ───── */
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const kc = (n) => Math.round(n).toLocaleString('ko-KR');
  const gr = (n) => (n < 10 ? String(Math.round(n * 10) / 10) : String(Math.round(n)));
  const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function keyOf(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dateOf(k) { const a = k.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2]); }
  const todayKey = () => keyOf(new Date());
  function addDays(k, n) { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); }
  function dayLabel(k) { const d = dateOf(k); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEK[d.getDay()] + ')'; }
  function amountText(e) {
    if (e.mode === 'g') return gr(e.qty) + (e.gu || 'g');
    const q = e.qty;
    const qs = q === 0.5 ? '½' : q === 1 ? '' : gr(q) + ' × ';
    return q === 0.5 ? e.u + ' 절반' : qs + e.u;
  }
  const macLine = (t) => '탄 ' + gr(t.c) + 'g · 단 ' + gr(t.p) + 'g · 지 ' + gr(t.f) + 'g';

  function stackHTML(sh, cls, labels) {
    if (!sh) return '<div class="stack ' + (cls || '') + '"></div>';
    return '<div class="stack ' + (cls || '') + '">' + MAC.map((m, i) => {
      const w = sh.raw[i];
      if (w <= 0) return '';
      const lab = labels && w >= 13 ? m[2] + ' ' + sh.pct[i] + '%' : '';
      return '<div class="seg ' + m[0] + '" style="flex:0 0 calc(' + w.toFixed(2) + '% - 2px)">' + lab + '</div>';
    }).join('') + '</div>';
  }

  /* ───── 화면 상태 ───── */
  let view = 'today';
  let day = todayKey();
  let weekOff = 0;

  function render() {
    document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === view));
    $('topTitle').textContent = view === 'today' ? (day === todayKey() ? '오늘 식단' : '식단 기록') : view === 'history' ? '지난 기록' : '목표 설정';
    viewEl.innerHTML = view === 'today' ? viewToday() : view === 'history' ? viewHistory() : viewSettings();
  }

  /* ───── 오늘 식단 ───── */
  function viewToday() {
    const list = S.days[day] || [];
    const t = sum(list), g = goals();
    const isToday = day === todayKey();

    const R = 56, C = 2 * Math.PI * R;
    const pct = g.k > 0 ? Math.min(t.k / g.k, 1) : 0;
    const over = t.k > g.k;
    const left = g.k - t.k;

    const macs = MAC.map((m) => {
      const v = t[m[0]], goal = g[m[0]], w = goal > 0 ? Math.min(v / goal * 100, 100) : 0;
      const diff = v - goal;
      const note = diff > 0.5 ? '<div class="mac-note over">목표보다 ' + gr(diff) + 'g 많아요</div>'
        : '<div class="mac-note">' + (v > 0 ? gr(-diff) + 'g 더 드셔도 돼요' : '목표 ' + gr(goal) + 'g') + '</div>';
      return '<div class="mac"><div class="mac-top"><span class="nm"><i class="dot ' + m[0] + '"></i>' + m[1] + '</span>' +
        '<span class="val num"><b>' + gr(v) + '</b> / ' + gr(goal) + 'g</span></div>' +
        '<div class="track"><div class="fill ' + m[0] + '" style="width:' + w.toFixed(1) + '%"></div></div>' + note + '</div>';
    }).join('');

    const sh = shareOf(t);
    const r = S.settings.ratio;
    const goalSh = { pct: r, raw: r };
    const share = sh
      ? stackHTML(sh, '', true) + stackHTML(goalSh, 'goal') +
        '<div class="legend">' + MAC.map((m, i) =>
          '<div><span class="l1"><i class="dot ' + m[0] + '"></i>' + m[1] + ' ' + sh.pct[i] + '%</span><span class="l2">목표 ' + r[i] + '%</span></div>').join('') + '</div>'
      : '<div class="empty-share">음식을 기록하면 탄·단·지 비율이 여기에 보입니다</div>';

    const meals = MEALS.map(([id, name]) => {
      const items = list.filter((e) => e.meal === id);
      const mt = sum(items);
      return '<section class="card meal"><div class="meal-h"><h3>' + name + '</h3>' +
        '<span class="mk num' + (items.length ? '' : ' zero') + '">' + (items.length ? kc(mt.k) + ' kcal' : '아직 없음') + '</span></div>' +
        (items.length ? '<div class="meal-mac">' + macLine(mt) + '</div><ul class="items">' + items.map((e) => {
          const v = totalOf(e);
          return '<li><button type="button" class="item" data-act="edit" data-id="' + e.id + '"><span class="it-main"><span class="it-name">' + esc(e.n) + '</span>' +
            '<span class="it-sub">' + esc(amountText(e)) + ' · ' + macLine(v) + '</span></span><span class="it-k num">' + kc(v.k) + '<small>kcal</small></span></button></li>';
        }).join('') + '</ul>' : '') +
        '<button type="button" class="add-btn" data-act="add" data-meal="' + id + '">＋ ' + name + ' 추가</button></section>';
    }).join('');

    return '<div class="datebar">' +
      '<button type="button" class="arrow" data-act="prev-day" aria-label="전날"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button>' +
      '<div class="date-mid"><strong>' + dayLabel(day) + '</strong>' +
      (isToday ? '<span class="is-today">오늘</span>' : '<button type="button" class="to-today" data-act="go-today">오늘로 가기 ›</button>') + '</div>' +
      '<button type="button" class="arrow" data-act="next-day" aria-label="다음 날"' + (isToday ? ' disabled' : '') + '><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></div>' +

      '<section class="card"><div class="sum">' +
      '<div class="ring-box"><svg class="ring" viewBox="0 0 136 136" aria-hidden="true"><circle class="ring-bg" cx="68" cy="68" r="' + R + '"/>' +
      '<circle class="ring-fg' + (over ? ' is-over' : '') + '" cx="68" cy="68" r="' + R + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '" transform="rotate(-90 68 68)"' + (t.k <= 0 ? ' style="display:none"' : '') + '/></svg>' +
      '<div class="ring-mid"><strong class="num">' + kc(t.k) + '</strong><span class="u">/ ' + kc(g.k) + ' kcal</span>' +
      '<span class="left' + (over ? ' over' : '') + '">' + (over ? kc(-left) + ' 초과' : kc(left) + ' 남음') + '</span></div></div>' +
      '<div class="macs">' + macs + '</div></div>' +
      '<div class="share"><div class="share-h"><h3>칼로리 비율 (탄·단·지)</h3><span>위: 오늘 · 아래: 목표</span></div>' + share + '</div></section>' +

      '<div class="meals">' + meals + '</div>';
  }

  /* ───── 지난 기록 ───── */
  function viewHistory() {
    const g = goals();
    const now = dateOf(todayKey());
    const mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7) + weekOff * 7);
    const keys = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); return keyOf(d); });
    const tot = keys.map((k) => sum(S.days[k]));
    const tk = todayKey();

    // 막대 그래프
    const W = 340, H = 190, top = 26, bot = 30, ch = H - top - bot;
    const max = Math.max(g.k * 1.25, ...tot.map((t) => t.k), 1);
    const bw = 26, gap = W / 7;
    const ty = top + ch - g.k / max * ch;
    const bars = keys.map((k, i) => {
      const t = tot[i], h = Math.max(t.k / max * ch, t.k > 0 ? 3 : 0);
      const x = gap * i + (gap - bw) / 2, y = top + ch - h;
      const d = dateOf(k), future = k > tk;
      return (t.k > 0 ? '<rect class="bar' + (t.k > g.k ? ' is-over' : '') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '" rx="6"/>' +
        '<text class="v" x="' + (x + bw / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle">' + kc(t.k) + '</text>'
        : '<rect class="bar zero" x="' + x.toFixed(1) + '" y="' + (top + ch - 3) + '" width="' + bw + '" height="3" rx="1.5"/>') +
        '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle"' + (k === tk ? ' style="fill:var(--gold);font-weight:700"' : '') + '>' + WEEK[d.getDay()] + ' ' + d.getDate() + '</text>' +
        (future ? '' : '<rect class="hit" data-act="open-day" data-day="' + k + '" x="' + (gap * i).toFixed(1) + '" y="0" width="' + gap.toFixed(1) + '" height="' + H + '"/>');
    }).join('');
    const chart = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="이번 주 하루 칼로리 막대 그래프">' +
      '<line class="tline" x1="0" x2="' + W + '" y1="' + ty.toFixed(1) + '" y2="' + ty.toFixed(1) + '"/>' +
      '<text x="' + W + '" y="' + (ty - 5).toFixed(1) + '" text-anchor="end">목표 ' + kc(g.k) + '</text>' + bars + '</svg>';

    const rec = tot.filter((t) => t.k > 0);
    const n = rec.length;
    const avg = n ? rec.reduce((a, t) => ({ k: a.k + t.k / n, c: a.c + t.c / n, p: a.p + t.p / n, f: a.f + t.f / n }), { k: 0, c: 0, p: 0, f: 0 }) : null;
    const s0 = dateOf(keys[0]), s6 = dateOf(keys[6]);
    const wlabel = weekOff === 0 ? '이번 주' : weekOff === -1 ? '지난주' : (s0.getMonth() + 1) + '/' + s0.getDate() + ' ~ ' + (s6.getMonth() + 1) + '/' + s6.getDate();

    const days = Object.keys(S.days).filter((k) => (S.days[k] || []).length).sort().reverse().slice(0, 30);
    const list = days.length ? days.map((k) => {
      const t = sum(S.days[k]);
      return '<button type="button" class="day-row" data-act="open-day" data-day="' + k + '"><span class="d">' + dayLabel(k) + '</span>' +
        '<span class="k num' + (t.k > g.k ? ' over' : '') + '">' + kc(t.k) + ' kcal</span>' + stackHTML(shareOf(t)) +
        '<span class="m">' + macLine(t) + '</span></button>';
    }).join('') : '<div class="empty">아직 기록이 없습니다.<br>오늘 식단에서 첫 음식을 추가해 보세요.</div>';

    return '<section class="card"><div class="week-h">' +
      '<button type="button" class="icon-btn" data-act="week-prev" aria-label="이전 주"><svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg></button>' +
      '<strong>' + wlabel + '</strong>' +
      '<button type="button" class="icon-btn" data-act="week-next" aria-label="다음 주"' + (weekOff >= 0 ? ' disabled style="opacity:.3"' : '') + '><svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg></button></div>' +
      '<div class="chart">' + chart + '</div>' +
      (avg ? '<div class="avg"><div><span>하루 평균</span><b class="num">' + kc(avg.k) + '</b></div>' +
        MAC.map((m) => '<div><span>' + m[1] + '</span><b class="num">' + gr(avg[m[0]]) + 'g</b></div>').join('') + '</div>' +
        '<p class="note" style="margin-top:8px">기록한 ' + n + '일 기준 평균입니다. 막대를 누르면 그날 식단으로 이동합니다.</p>'
        : '<p class="note" style="margin-top:8px">이 주에는 기록이 없습니다.</p>') +
      '</section>' +
      '<div class="sec"><div class="sec-h"><h2>날짜별 기록</h2><span class="muted small">최근 30일</span></div><section class="card" style="padding:4px 16px">' + list + '</section></div>';
  }

  /* ───── 목표 설정 ───── */
  function viewSettings() {
    const st = S.settings, g = goals();
    const w = num(st.weight);
    const recK = w ? Math.round((w * ACT[st.act][0] + GOAL[st.goal][0]) / 50) * 50 : 0;
    const isPreset = PRESETS.some((p) => p.id === st.preset);

    const mine = S.custom.length ? S.custom.map((f, i) =>
      '<div class="mine-row"><span class="f-main"><b>' + esc(f.n) + '</b><span class="f-sub">' + esc(f.u) + ' · ' + kc(kcalOf(f)) + 'kcal · ' + macLine(f) + '</span></span>' +
      '<button type="button" class="btn sm danger" data-act="del-mine" data-i="' + i + '">삭제</button></div>').join('')
      : '<p class="note">음식을 직접 입력할 때 "내 음식에 저장"을 켜 두면 여기에 모입니다.</p>';

    return '<section class="card"><h2 style="font-size:18px;font-weight:900">하루 목표 칼로리</h2>' +
      '<div class="big-in" style="margin-top:10px"><input class="field num" id="tgtIn" type="number" inputmode="numeric" min="800" max="6000" step="50" value="' + st.target + '"><span class="muted">kcal</span></div>' +
      '<div class="rec"><b style="font-size:15px">체중으로 추천받기</b>' +
      '<label class="lbl" for="wIn" style="margin-top:8px">체중 <small>(kg)</small></label>' +
      '<input class="field num" id="wIn" type="number" inputmode="decimal" min="30" max="200" placeholder="예: 65" value="' + esc(st.weight) + '">' +
      '<span class="lbl">활동량</span><div class="seg-tog c3">' + ACT.map((a, i) =>
        '<button type="button" data-act="set-act" data-i="' + i + '" class="' + (st.act === i ? 'on' : '') + '">' + a[1] + '<br><small style="font-weight:400">' + a[2] + '</small></button>').join('') + '</div>' +
      '<span class="lbl">목표</span><div class="seg-tog c3">' + GOAL.map((a, i) =>
        '<button type="button" data-act="set-goal" data-i="' + i + '" class="' + (st.goal === i ? 'on' : '') + '">' + a[1] + '</button>').join('') + '</div>' +
      '<div class="rec-out"><span>' + (recK ? '추천 <strong class="num">' + kc(recK) + '</strong> kcal' : '<span class="muted small">체중을 넣으면 추천 칼로리가 나옵니다</span>') + '</span>' +
      (recK ? '<button type="button" class="btn sm" data-act="apply-rec" data-k="' + recK + '">목표로 정하기</button>' : '') + '</div>' +
      '<p class="note" style="margin-top:8px">체중 × 활동 계수(30·33·36) 에 감량 −500, 증량 +300 kcal를 더한 대략적인 기준입니다.</p></div></section>' +

      '<section class="card"><h2 style="font-size:18px;font-weight:900">탄·단·지 비율</h2>' +
      '<div class="presets">' + PRESETS.map((p) =>
        '<button type="button" class="preset' + (st.preset === p.id ? ' on' : '') + '" data-act="preset" data-id="' + p.id + '"><b>' + p.name + '</b><span class="r">' + p.r.join(' : ') + '</span><span class="d">' + p.d + '</span></button>').join('') + '</div>' +
      '<span class="lbl">직접 정하기 <small>(합계 100%)</small></span><div class="grid3">' + MAC.map((m, i) =>
        '<div><label class="lbl" for="r' + i + '"><i class="dot ' + m[0] + '"></i>' + m[1] + '</label><div class="in-unit"><input class="field num" id="r' + i + '" data-ratio="' + i + '" type="number" inputmode="numeric" min="0" max="100" value="' + st.ratio[i] + '"><span>%</span></div></div>').join('') + '</div>' +
      '<p class="err" id="ratioErr">' + (isPreset ? '' : '') + '</p>' +
      '<div class="goal-g">' + MAC.map((m) => '<div><span><i class="dot ' + m[0] + '"></i>' + m[1] + '</span><b class="num">' + gr(g[m[0]]) + 'g</b></div>').join('') + '</div>' +
      '<p class="note" style="margin-top:8px">하루 목표량입니다. 1g당 탄수화물·단백질 4kcal, 지방 9kcal로 계산합니다.</p></section>' +

      '<section class="card"><h2 style="font-size:18px;font-weight:900">내 음식</h2><div style="margin-top:6px">' + mine + '</div></section>' +

      '<section class="card"><h2 style="font-size:18px;font-weight:900">기록 백업</h2>' +
      '<p class="note" style="margin-top:6px">기록은 이 휴대폰 안에만 저장됩니다. 휴대폰을 바꾸거나 브라우저 데이터를 지우기 전에 파일로 저장해 두세요.</p>' +
      '<div class="btn-row" style="margin-top:12px"><button type="button" class="btn dark" data-act="export">파일로 저장</button><button type="button" class="btn dark" data-act="import">불러오기</button></div>' +
      '<button type="button" class="btn danger" style="margin-top:10px" data-act="wipe">모든 기록 지우기</button></section>' +
      '<p class="note" style="margin:16px 4px 0">음식 칼로리·영양 값은 일반적인 평균값입니다. 브랜드와 조리법에 따라 차이가 있을 수 있어요.</p>';
  }

  /* ───── 음식 추가 창 ───── */
  let SH = null;

  function openSheet(state) {
    SH = state;
    sheetWrap.hidden = false;
    document.body.classList.add('lock');
    renderSheet();
    requestAnimationFrame(() => requestAnimationFrame(() => sheetWrap.classList.add('on')));
  }
  function closeSheet() {
    sheetWrap.classList.remove('on');
    document.body.classList.remove('lock');
    setTimeout(() => { if (!sheetWrap.classList.contains('on')) { sheetWrap.hidden = true; sheetEl.innerHTML = ''; SH = null; } }, 230);
  }
  const ICON_X = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const ICON_BACK = '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>';

  function renderSheet() {
    if (!SH) return;
    if (SH.mode === 'pick') sheetEl.innerHTML = sheetPick();
    else if (SH.mode === 'amount') sheetEl.innerHTML = sheetAmount();
    else sheetEl.innerHTML = sheetCustom();
    updatePreview();
  }

  function mealChips() {
    return '<div class="chips even">' + MEALS.map(([id, n]) =>
      '<button type="button" class="chip' + (SH.meal === id ? ' on' : '') + '" data-act="sh-meal" data-meal="' + id + '">' + n + '</button>').join('') + '</div>';
  }

  function sheetPick() {
    return '<div class="sh-head"><h2>무엇을 드셨나요?</h2><button type="button" class="icon-btn" data-act="close-sheet" aria-label="닫기">' + ICON_X + '</button></div>' +
      '<div class="sh-body" id="shBody">' + mealChips() +
      '<div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
      '<input id="q" type="search" placeholder="음식 이름 검색 (예: 닭가슴살)" autocomplete="off" value="' + esc(SH.q) + '"></div>' +
      '<div id="pickList">' + pickList() + '</div></div>';
  }

  function foodRow(f, src, i) {
    return '<button type="button" class="food" data-act="pick" data-src="' + src + '" data-i="' + i + '"><span class="f-main"><span class="f-name">' + esc(f.n) +
      (src === 'm' ? '<span class="tag-mine">내 음식</span>' : '') + '</span><span class="f-sub">' + esc(f.u) + (f.g ? ' (' + f.g + (f.gu || 'g') + ')' : '') + ' · ' + macLine(f) + '</span></span>' +
      '<span class="f-k num">' + kc(kcalOf(f)) + '<small>kcal</small></span></button>';
  }
  const norm = (s) => String(s).replace(/\s|\(|\)/g, '').toLowerCase();

  function pickList() {
    const q = norm(SH.q || '');
    if (q) {
      const mine = S.custom.map((f, i) => [f, 'm', i]).filter((x) => norm(x[0].n).includes(q));
      const db = FOODS.map((f, i) => [f, 'd', i]).filter((x) => norm(x[0].n).includes(q) || norm(x[0].cat).includes(q));
      const all = mine.concat(db);
      return (all.length ? all.map((x) => foodRow(x[0], x[1], x[2])).join('')
        : '<div class="no-result">"' + esc(SH.q) + '"을(를) 찾지 못했습니다.</div>') +
        '<button type="button" class="btn ghost direct" data-act="custom">＋ "' + esc(SH.q) + '" 직접 입력하기</button>';
    }
    let h = '<button type="button" class="btn ghost direct" data-act="custom">＋ 목록에 없는 음식 직접 입력</button>';
    if (S.recent.length) h += '<div class="list-h">최근 먹은 음식</div>' + S.recent.slice(0, 6).map((f, i) => foodRow(f, 'r', i)).join('');
    if (S.custom.length) h += '<div class="list-h">내 음식</div>' + S.custom.map((f, i) => foodRow(f, 'm', i)).join('');
    h += '<div class="list-h">음식 목록</div><div class="chips">' + CATS.map((c) =>
      '<button type="button" class="chip' + (SH.cat === c ? ' on' : '') + '" data-act="sh-cat" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('') + '</div>';
    h += FOODS.map((f, i) => [f, i]).filter((x) => x[0].cat === SH.cat).map((x) => foodRow(x[0], 'd', x[1])).join('');
    return h;
  }

  function sheetAmount() {
    const f = SH.food, gOK = !!f.g, isG = SH.unit === 'g';
    const quick = isG ? [50, 100, 150, 200] : [0.5, 1, 1.5, 2];
    return '<div class="sh-head">' + (SH.editId ? '' : '<button type="button" class="icon-btn" data-act="sh-back" aria-label="뒤로">' + ICON_BACK + '</button>') +
      '<h2>' + esc(f.n) + '</h2><button type="button" class="icon-btn" data-act="close-sheet" aria-label="닫기">' + ICON_X + '</button></div>' +
      '<div class="sh-body">' + mealChips() +
      '<p class="amt-food" style="margin-top:12px">기준: ' + esc(f.u) + (gOK ? ' = ' + f.g + (f.gu || 'g') : '') + ' · ' + kc(kcalOf(f)) + 'kcal</p>' +
      (gOK ? '<div class="unit-tog"><button type="button" data-act="unit" data-u="s" class="' + (isG ? '' : 'on') + '">' + esc(f.u) + ' 단위</button>' +
        '<button type="button" data-act="unit" data-u="g" class="' + (isG ? 'on' : '') + '">' + (f.gu || 'g') + ' 단위</button></div>' : '') +
      '<div class="stepper"><button type="button" data-act="step" data-d="-1" aria-label="줄이기">−</button>' +
      '<label class="amt-in"><input id="qty" class="num" type="number" inputmode="decimal" min="0" step="' + (isG ? 10 : 0.5) + '" value="' + gr(SH.qty) + '">' +
      '<span class="amt-u">' + (isG ? (f.gu || 'g') : '× ' + esc(f.u)) + '</span></label>' +
      '<button type="button" data-act="step" data-d="1" aria-label="늘리기">＋</button></div>' +
      '<div class="chips even quick">' + quick.map((v) =>
        '<button type="button" class="chip' + (SH.qty === v ? ' on' : '') + '" data-act="quick" data-v="' + v + '">' + (isG ? v + (f.gu || 'g') : v === 0.5 ? '½' : v === 1.5 ? '1½' : v) + '</button>').join('') + '</div>' +
      '<div id="pv"></div><p class="err" id="shErr"></p></div>' +
      '<div class="sh-foot">' + (SH.editId
        ? '<div class="btn-row"><button type="button" class="btn danger" data-act="del-entry">삭제</button><button type="button" class="btn" data-act="save-amount" style="flex:2">수정하기</button></div>'
        : '<button type="button" class="btn" data-act="save-amount">' + MEAL_NAME[SH.meal] + '에 기록하기</button>') + '</div>';
  }

  function sheetCustom() {
    const c = SH.cu;
    return '<div class="sh-head"><button type="button" class="icon-btn" data-act="sh-back" aria-label="뒤로">' + ICON_BACK + '</button>' +
      '<h2>직접 입력</h2><button type="button" class="icon-btn" data-act="close-sheet" aria-label="닫기">' + ICON_X + '</button></div>' +
      '<div class="sh-body">' + mealChips() +
      '<label class="lbl" for="cuN">음식 이름</label><input class="field" id="cuN" data-cu="n" placeholder="예: 엄마표 잡채" value="' + esc(c.n) + '" autocomplete="off">' +
      '<label class="lbl" for="cuU">먹은 양 <small>(메모용, 예: 1그릇)</small></label><input class="field" id="cuU" data-cu="u" placeholder="1회" value="' + esc(c.u) + '">' +
      '<span class="lbl">영양 성분 <small>(포장지 뒷면을 보고 적어 주세요)</small></span><div class="grid3">' + MAC.map((m) =>
        '<div><label class="lbl" for="cu' + m[0] + '"><i class="dot ' + m[0] + '"></i>' + m[1] + '</label><div class="in-unit"><input class="field num" id="cu' + m[0] + '" data-cu="' + m[0] + '" type="number" inputmode="decimal" min="0" placeholder="0" value="' + esc(c[m[0]]) + '"><span>g</span></div></div>').join('') + '</div>' +
      '<label class="lbl" for="cuK">칼로리 <small>(비워 두면 자동 계산)</small></label><div class="in-unit"><input class="field num" id="cuK" data-cu="k" type="number" inputmode="numeric" min="0" placeholder="자동" value="' + esc(c.k) + '"><span>kcal</span></div>' +
      '<label class="check"><input type="checkbox" id="cuSave" data-cu="save"' + (c.save ? ' checked' : '') + '>내 음식에 저장 (다음에 검색해서 바로 사용)</label>' +
      '<div id="pv"></div><p class="err" id="shErr"></p></div>' +
      '<div class="sh-foot"><button type="button" class="btn" data-act="save-custom">' + MEAL_NAME[SH.meal] + '에 기록하기</button></div>';
  }

  // 지금 입력한 내용으로 만든 기록(저장 전)
  function draft() {
    if (!SH) return null;
    if (SH.mode === 'amount') return Object.assign({}, SH.food, { qty: SH.qty, mode: SH.unit });
    if (SH.mode === 'custom') {
      const c = SH.cu, k = num(c.k);
      return { n: c.n.trim(), u: c.u.trim() || '1회', g: null, gu: 'g', c: num(c.c), p: num(c.p), f: num(c.f), k: k ? k : null, qty: 1, mode: 's' };
    }
    return null;
  }

  function updatePreview() {
    const box = document.getElementById('pv');
    if (!box || !SH) return;
    const e = draft(), t = totalOf(e);
    const others = (S.days[day] || []).filter((x) => x.id !== SH.editId);
    const dayK = sum(others).k + t.k, g = goals();
    const autoK = SH.mode === 'custom' && e.k == null;
    box.innerHTML = '<div class="pv"><div class="pv-top"><span class="t">' + (autoK ? '자동 계산된 칼로리' : '이만큼 먹으면') + '</span>' +
      '<span class="pv-k"><strong class="num">' + kc(t.k) + '</strong><span>kcal</span></span></div>' +
      '<div class="pv-macs">' + MAC.map((m) => '<div class="pv-mac"><span class="a"><i class="dot ' + m[0] + '"></i>' + m[1] + '</span><b class="num">' + gr(t[m[0]]) + 'g</b></div>').join('') + '</div>' +
      stackHTML(shareOf(t)) +
      '<p class="pv-day">' + (day === todayKey() ? '오늘' : dayLabel(day)) + ' 합계 <b class="num' + (dayK > g.k ? ' over' : '') + '">' + kc(dayK) + '</b> / ' + kc(g.k) + ' kcal' +
      (dayK > g.k ? ' · <span class="over">' + kc(dayK - g.k) + ' 초과</span>' : ' · ' + kc(g.k - dayK) + ' 남음') + '</p>' +
      (autoK ? '<p class="pv-note">탄수화물·단백질 1g = 4kcal, 지방 1g = 9kcal 로 계산했습니다.</p>' : '') +
      (e.k != null && SH.mode === 'amount' && e.k > kcalOf({ c: e.c, p: e.p, f: e.f, k: null }) + 20 ? '<p class="pv-note">술은 알코올 칼로리가 있어 탄·단·지 합보다 칼로리가 높습니다.</p>' : '') +
      '</div>';
    document.querySelectorAll('.quick .chip').forEach((b) => b.classList.toggle('on', parseFloat(b.dataset.v) === SH.qty));
  }

  function pushRecent(f) {
    const base = { n: f.n, u: f.u, g: f.g, gu: f.gu || 'g', c: f.c, p: f.p, f: f.f, k: f.k == null ? null : f.k };
    S.recent = [base].concat(S.recent.filter((x) => x.n !== f.n || x.u !== f.u)).slice(0, 12);
  }

  function saveEntry(e) {
    const list = S.days[day] || (S.days[day] = []);
    if (SH.editId) {
      const i = list.findIndex((x) => x.id === SH.editId);
      if (i >= 0) list[i] = Object.assign(list[i], e, { meal: SH.meal });
    } else {
      list.push(Object.assign({ id: uid(), meal: SH.meal, at: Date.now() }, e));
    }
    pushRecent(e);
    save();
    const t = totalOf(e), edit = !!SH.editId;
    closeSheet();
    render();
    toast(edit ? '수정했습니다' : MEAL_NAME[e.meal || list[list.length - 1].meal] + ' · ' + kc(t.k) + 'kcal 기록했습니다');
  }

  /* ───── 확인 창 / 알림 ───── */
  function confirmBox(title, text, okText, danger) {
    return new Promise((res) => {
      $('dlgTitle').textContent = title;
      $('dlgText').textContent = text;
      $('dlgBtns').innerHTML = '<button type="button" class="btn dark" data-r="0">취소</button><button type="button" class="btn' + (danger ? ' danger' : '') + '" data-r="1">' + esc(okText) + '</button>';
      $('dialogWrap').hidden = false;
      $('dlgBtns').onclick = (ev) => {
        const b = ev.target.closest('[data-r]');
        if (!b) return;
        $('dialogWrap').hidden = true;
        res(b.dataset.r === '1');
      };
    });
  }
  let toastT;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 1900);
  }

  /* ───── 누르기 ───── */
  document.addEventListener('click', async (ev) => {
    const tab = ev.target.closest('[data-tab]');
    if (tab) {
      view = tab.dataset.tab;
      if (view === 'today' && ev.isTrusted) { /* 지금 보던 날짜 유지 */ }
      render(); window.scrollTo(0, 0); return;
    }
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    const st = S.settings;

    switch (act) {
      // 날짜
      case 'prev-day': day = addDays(day, -1); render(); break;
      case 'next-day': if (day < todayKey()) { day = addDays(day, 1); render(); } break;
      case 'go-today': day = todayKey(); render(); break;
      case 'open-day': day = b.dataset.day; view = 'today'; render(); window.scrollTo(0, 0); break;
      case 'week-prev': weekOff--; render(); break;
      case 'week-next': if (weekOff < 0) { weekOff++; render(); } break;

      // 추가 창
      case 'add': openSheet({ mode: 'pick', meal: b.dataset.meal, q: '', cat: CATS[0] }); break;
      case 'close-sheet': closeSheet(); break;
      case 'sh-meal':
        SH.meal = b.dataset.meal;
        sheetEl.querySelectorAll('[data-act="sh-meal"]').forEach((x) => x.classList.toggle('on', x === b));
        { const sv = sheetEl.querySelector('[data-act="save-amount"]:not(.danger), [data-act="save-custom"]'); if (sv && !SH.editId) sv.textContent = MEAL_NAME[SH.meal] + '에 기록하기'; }
        break;
      case 'sh-cat': SH.cat = b.dataset.cat; $('pickList').innerHTML = pickList(); break;
      case 'sh-back': SH = { mode: 'pick', meal: SH.meal, q: SH.q || '', cat: SH.cat || CATS[0] }; renderSheet(); break;
      case 'pick': {
        const src = b.dataset.src, i = +b.dataset.i;
        const f = src === 'm' ? S.custom[i] : src === 'r' ? S.recent[i] : FOODS[i];
        if (!f) break;
        Object.assign(SH, { mode: 'amount', food: Object.assign({ gu: 'g' }, f), qty: 1, unit: 's' });
        renderSheet();
        break;
      }
      case 'custom':
        Object.assign(SH, { mode: 'custom', cu: { n: SH.q || '', u: '', c: '', p: '', f: '', k: '', save: true } });
        renderSheet();
        setTimeout(() => { const el = $(SH.cu.n ? 'cuc' : 'cuN'); if (el) el.focus(); }, 260);
        break;
      case 'unit': {
        const u = b.dataset.u;
        if (u === SH.unit) break;
        const g = SH.food.g;
        SH.qty = u === 'g' ? Math.round(SH.qty * g) : Math.round(SH.qty / g * 10) / 10;
        SH.unit = u;
        renderSheet();
        break;
      }
      case 'step': {
        const step = SH.unit === 'g' ? 10 : 0.5;
        SH.qty = Math.max(0, Math.round((SH.qty + step * +b.dataset.d) * 10) / 10);
        $('qty').value = gr(SH.qty);
        updatePreview();
        break;
      }
      case 'quick': SH.qty = parseFloat(b.dataset.v); $('qty').value = gr(SH.qty); updatePreview(); break;
      case 'save-amount':
        if (!(SH.qty > 0)) { $('shErr').textContent = '먹은 양을 0보다 크게 넣어 주세요.'; break; }
        saveEntry(draft());
        break;
      case 'save-custom': {
        const e = draft();
        if (!e.n) { $('shErr').textContent = '음식 이름을 적어 주세요.'; $('cuN').focus(); break; }
        if (!(e.c || e.p || e.f || e.k)) { $('shErr').textContent = '탄수화물·단백질·지방 또는 칼로리 중 하나는 적어 주세요.'; break; }
        if (SH.cu.save) {
          const base = { n: e.n, u: e.u, g: null, gu: 'g', c: e.c, p: e.p, f: e.f, k: e.k };
          S.custom = [base].concat(S.custom.filter((x) => x.n !== e.n));
        }
        saveEntry(e);
        break;
      }
      case 'edit': {
        const e = (S.days[day] || []).find((x) => x.id === b.dataset.id);
        if (!e) break;
        openSheet({ mode: 'amount', meal: e.meal, editId: e.id, food: e, qty: e.qty, unit: e.mode === 'g' && e.g ? 'g' : 's' });
        break;
      }
      case 'del-entry': {
        const ok = await confirmBox('이 음식을 지울까요?', '"' + SH.food.n + '" 기록이 삭제됩니다.', '삭제', true);
        if (!ok) break;
        S.days[day] = (S.days[day] || []).filter((x) => x.id !== SH.editId);
        if (!S.days[day].length) delete S.days[day];
        save(); closeSheet(); render(); toast('삭제했습니다');
        break;
      }

      // 목표
      case 'set-act': st.act = +b.dataset.i; save(); render(); break;
      case 'set-goal': st.goal = +b.dataset.i; save(); render(); break;
      case 'apply-rec': st.target = +b.dataset.k; save(); render(); toast('목표를 ' + kc(st.target) + 'kcal로 정했습니다'); break;
      case 'preset': {
        const p = PRESETS.find((x) => x.id === b.dataset.id);
        st.preset = p.id; st.ratio = p.r.slice(); save(); render(); toast(p.name + ' 비율로 정했습니다');
        break;
      }
      case 'del-mine': {
        const f = S.custom[+b.dataset.i];
        if (!f) break;
        const ok = await confirmBox('내 음식에서 지울까요?', '"' + f.n + '"이(가) 목록에서 빠집니다. 이미 기록한 식단은 그대로 남습니다.', '삭제', true);
        if (!ok) break;
        S.custom.splice(+b.dataset.i, 1); save(); render();
        break;
      }
      case 'export': {
        const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '코치K_식단기록_' + todayKey().replace(/-/g, '') + '.json';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        toast('백업 파일을 저장했습니다');
        break;
      }
      case 'import': $('importFile').value = ''; $('importFile').click(); break;
      case 'wipe': {
        const n = Object.keys(S.days).length;
        const ok = await confirmBox('모든 기록을 지울까요?', n + '일치 식단 기록과 목표, 내 음식이 모두 삭제되고 되돌릴 수 없습니다. 먼저 "파일로 저장"을 권해 드립니다.', '모두 지우기', true);
        if (!ok) break;
        S = fill({}); save(); day = todayKey(); render(); toast('모두 지웠습니다');
        break;
      }
    }
  });

  /* ───── 입력하는 즉시 반영 ───── */
  document.addEventListener('input', (ev) => {
    const el = ev.target;
    if (SH && el.id === 'q') { SH.q = el.value; $('pickList').innerHTML = pickList(); return; }
    if (SH && el.id === 'qty') { SH.qty = num(el.value); updatePreview(); return; }
    if (SH && el.dataset.cu) {
      SH.cu[el.dataset.cu] = el.type === 'checkbox' ? el.checked : el.value;
      updatePreview(); $('shErr').textContent = '';
      return;
    }
    if (el.id === 'wIn') {
      S.settings.weight = el.value; save();
      const pos = el.selectionStart;
      render();
      const w = $('wIn'); w.focus(); try { w.setSelectionRange(pos, pos); } catch (e) { /* 숫자 칸은 커서 위치 지정 불가 */ }
    }
  });
  document.addEventListener('change', (ev) => {
    const el = ev.target, st = S.settings;
    if (el.id === 'tgtIn') {
      const v = Math.round(num(el.value));
      if (v < 800 || v > 6000) { toast('800 ~ 6,000 kcal 사이로 넣어 주세요'); el.value = st.target; return; }
      st.target = v; save(); render(); toast('목표를 ' + kc(v) + 'kcal로 정했습니다');
    }
    if (el.dataset.ratio != null) {
      const r = [0, 1, 2].map((i) => Math.round(num($('r' + i).value)));
      const s = r[0] + r[1] + r[2];
      if (s !== 100) { $('ratioErr').textContent = '지금 합계 ' + s + '% 입니다. 세 칸의 합이 100%가 되면 저장됩니다.'; return; }
      st.ratio = r;
      const p = PRESETS.find((x) => x.r.join() === r.join());
      st.preset = p ? p.id : 'custom';
      save(); render(); toast('비율을 저장했습니다');
    }
  });

  $('importFile').addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch (e) { toast('파일을 읽지 못했습니다'); return; }
    if (!data || typeof data.days !== 'object') { toast('식단 기록 파일이 아닙니다'); return; }
    const n = Object.keys(data.days).length;
    const ok = await confirmBox('기록을 불러올까요?', n + '일치 기록이 들어 있습니다. 지금 이 휴대폰의 기록은 이 파일 내용으로 바뀝니다.', '불러오기');
    if (!ok) return;
    S = fill(data); save(); render(); toast('불러왔습니다');
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && SH && $('dialogWrap').hidden) closeSheet();
    if (ev.key === 'Enter' && SH && SH.mode !== 'pick' && ev.target.tagName === 'INPUT' && ev.target.type !== 'checkbox') {
      ev.preventDefault();
      const sv = sheetEl.querySelector('[data-act="save-amount"]:not(.danger), [data-act="save-custom"]');
      if (sv) sv.click();
    }
  });

  // 자정이 지나 앱을 다시 열면 오늘 날짜로
  let lastToday = todayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && todayKey() !== lastToday) {
      if (day === lastToday) day = todayKey();
      lastToday = todayKey();
      if (!SH) render();
    }
  });

  render();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
