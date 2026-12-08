/* 출장신고서 앱 - 동작 부분
   - 신고서는 폰 브라우저 저장소(IndexedDB)에 여러 장 저장
   - 회사 정보는 localStorage 에 따로 저장해 새 신고서에 자동 입력
   - 서류 모양은 paper.js 의 renderPaper(r) 가 만든다 */
(function () {
  'use strict';

  // ---------- 기본 도구 ----------
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var STEP_NAMES = ['기업 정보', '날짜와 시간', '장소와 목적', '증빙 사진 4장', '확인하고 서명', '완성'];
  var KINDS = ['본인', '장소', '날짜', '활동'];
  var SLOT_TITLE = ['① 본인 사진', '② 장소 간판', '③ 날짜 보이는 사진', '④ 활동 사진'];
  var SLOT_DESC = ['출장 간 본인이 나온 사진', '기관 이름이나 간판이 보이는 사진', '시계·달력·현수막 등 날짜가 보이는 사진', '강의·회의하는 모습이 보이는 사진'];
  var WEEK = '일월화수목금토';
  var CO_KEY = 'chuljang_company';

  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function parseD(s) { var p = (s || '').split('-'); return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : null; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(s, n) { var d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); }
  function md(s) { var d = parseD(s); return d ? (d.getMonth() + 1) + '/' + d.getDate() : ''; }
  function mdw(s) { var d = parseD(s); return d ? md(s) + '(' + WEEK[d.getDay()] + ')' : ''; }
  function mdKor(s) { var d = parseD(s); return d ? (d.getMonth() + 1) + '월' + d.getDate() + '일' : ''; }
  function hoursOf(t) {
    if (!t || !t.s || !t.e) return 0;
    var a = t.s.split(':'), b = t.e.split(':');
    var m = (+b[0] * 60 + +b[1]) - (+a[0] * 60 + +a[1]);
    return m > 0 ? Math.round(m / 6) / 10 : 0;
  }
  function numTxt(n) { return String(Math.round(n * 10) / 10); }
  function onlyNum(s) { return (s || '').replace(/\D/g, ''); }
  function fmtBiz(s) { var d = onlyNum(s).slice(0, 10); return d.length > 5 ? d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5) : d.length > 3 ? d.slice(0, 3) + '-' + d.slice(3) : d; }
  function fmtPhone(s) {
    var d = onlyNum(s).slice(0, 11);
    if (d.length < 4) return d;
    if (d.length < 8) return d.slice(0, 3) + '-' + d.slice(3);
    var mid = d.length === 11 ? 4 : 3;
    return d.slice(0, 3) + '-' + d.slice(3, 3 + mid) + '-' + d.slice(3 + mid);
  }
  function loadCompany() { try { return JSON.parse(localStorage.getItem(CO_KEY)) || null; } catch (e) { return null; } }
  function saveCompany(c) { try { localStorage.setItem(CO_KEY, JSON.stringify(c)); } catch (e) {} }

  // ---------- 저장소 (IndexedDB) ----------
  var dbp = new Promise(function (ok, no) {
    var q = indexedDB.open('chuljang', 1);
    q.onupgradeneeded = function () { q.result.createObjectStore('reports', { keyPath: 'id' }); };
    q.onsuccess = function () { ok(q.result); };
    q.onerror = function () { no(q.error); };
  });
  function tx(mode, fn) {
    return dbp.then(function (db) {
      return new Promise(function (ok, no) {
        var t = db.transaction('reports', mode), st = t.objectStore('reports'), r = fn(st);
        t.oncomplete = function () { ok(r && r.result); };
        t.onerror = function () { no(t.error); };
      });
    });
  }
  var dbAll = function () { return tx('readonly', function (s) { return s.getAll(); }); };
  var dbPut = function (r) { return tx('readwrite', function (s) { return s.put(r); }); };
  var dbDel = function (id) { return tx('readwrite', function (s) { return s.delete(id); }); };

  // ---------- 상태 ----------
  var cur = null, step = 1, pdfBlob = null, slot = 0, saveT = null;

  function blankReport(from) {
    var today = ymd(new Date());
    var r = {
      id: 'r' + Date.now(), status: 'draft', updated: Date.now(), saved: false,
      company: loadCompany() || { name: '', bizno: '', room: '', person: '', phone: '' },
      start: today, days: 1, times: [{ s: '09:00', e: '18:00' }],
      place: '', purpose: '',
      photos: [0, 1, 2, 3].map(function () { return { img: null, taken: null, capture: null, accepted: false }; }),
      sign: null, applyDate: today
    };
    if (from) { r.place = from.place; r.purpose = from.purpose; r.days = from.days; r.times = JSON.parse(JSON.stringify(from.times)); }
    return r;
  }
  function tripDates(r) { var a = []; for (var i = 0; i < r.days; i++) a.push(addDays(r.start, i)); return a; }

  // 고친 내용 자동 저장 (0.5초 뒤)
  function touch() {
    if (!cur) return;
    cur.updated = Date.now(); cur.saved = true;
    if (cur.status === 'done') { cur.status = 'draft'; pdfBlob = null; }
    clearTimeout(saveT);
    saveT = setTimeout(function () { dbPut(cur).catch(function () { toast('저장 공간이 부족해요. 지난 신고서를 지워 주세요.'); }); }, 500);
  }
  function saveNow() { clearTimeout(saveT); return cur && cur.saved ? dbPut(cur) : Promise.resolve(); }

  // ---------- 화면 전환 ----------
  function show(id) { ['#scr-list', '#scr-edit'].forEach(function (s) { $(s).hidden = s !== id; }); }

  // ---------- 목록 ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rangeTxt(r) { return r.days > 1 ? md(r.start) + '~' + md(addDays(r.start, r.days - 1)) : md(r.start); }

  function renderList() {
    return dbAll().then(function (all) {
      all.sort(function (a, b) { return b.updated - a.updated; });
      $('#cnt').textContent = all.length;
      $('#empty').hidden = all.length > 0;
      var co = loadCompany();
      $('#co-badge').textContent = co && co.name ? '🏢 ' + co.name + ' · ' + (co.person || '') : '회사 정보는 첫 신고서에서 입력해요';
      $('#list').innerHTML = all.map(function (r) {
        var done = r.status === 'done';
        return '<div class="item" data-id="' + esc(r.id) + '">' +
          '<div class="it-top"><span class="it-date">' + esc(rangeTxt(r)) + '</span>' +
          '<span class="badge ' + (done ? 'done">✅ 완성' : 'draft">✏ 작성중') + '</span></div>' +
          '<div class="it-place">' + esc(r.place || '(장소 미입력)') + '</div>' +
          '<div class="it-btns">' +
          (done ? '<button data-act="pdf">📧 보내기</button><button data-act="open">고치기</button>'
                : '<button data-act="open">이어쓰기</button>') +
          '<button data-act="copy">복사</button><button data-act="del">삭제</button></div></div>';
      }).join('');
      $('#list')._all = all;
    }).catch(function () { $('#empty').hidden = false; toast('이 브라우저에서는 저장이 안 돼요. 다른 브라우저로 열어 주세요.'); });
  }

  $('#list').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-act]'); if (!b) return;
    var id = b.closest('.item').getAttribute('data-id');
    var r = ($('#list')._all || []).filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var act = b.getAttribute('data-act');
    if (act === 'open') openReport(r, 1);
    else if (act === 'pdf') openReport(r, 6);
    else if (act === 'copy') { var n = blankReport(r); n.saved = true; dbPut(n).then(function () { openReport(n, 2); toast('장소·목적을 복사했어요. 날짜와 사진을 새로 넣어 주세요.'); }); }
    else if (act === 'del') ask('이 신고서를 삭제할까요?\n(' + rangeTxt(r) + ' ' + (r.place || '') + ')', function () { dbDel(id).then(renderList).then(function () { toast('삭제했어요'); }); });
  });

  $('#btn-new').addEventListener('click', function () {
    var r = blankReport(); openReport(r, 1);
    $('#saved-msg').hidden = !loadCompany();
  });

  // 확인 창
  var askFn = null;
  function ask(msg, fn) { $('#cf-msg').textContent = msg; askFn = fn; $('#confirm').hidden = false; }
  $('#cf-no').addEventListener('click', function () { $('#confirm').hidden = true; });
  $('#cf-yes').addEventListener('click', function () { $('#confirm').hidden = true; if (askFn) askFn(); });

  // ---------- 신고서 열기 ----------
  function openReport(r, st) {
    cur = r; pdfBlob = null;
    $('#saved-msg').hidden = true;
    $('#co-name').value = r.company.name; $('#co-bizno').value = r.company.bizno; $('#co-room').value = r.company.room;
    $('#co-person').value = r.company.person; $('#co-phone').value = r.company.phone;
    $('#start').value = r.start; $('#place').value = r.place; $('#purpose').value = r.purpose;
    $('#apply-date').value = r.applyDate;
    $$('.inp').forEach(function (i) { i.classList.remove('err'); });
    show('#scr-edit');
    go(st === 6 && r.status !== 'done' ? 1 : st);
  }

  function go(n) {
    step = n;
    $$('.step').forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    $$('#steps i').forEach(function (i, k) { i.classList.toggle('on', k < n); });
    $('#stepname').textContent = n + ' / 6 · ' + STEP_NAMES[n - 1];
    $('#foot-nav').hidden = n === 6; $('#foot-done').hidden = n !== 6;
    $('#btn-prev').textContent = n === 1 ? '◀ 목록' : '◀ 이전';
    $('#btn-next').textContent = n === 5 ? '신고서 만들기 ▶' : '다음 ▶';
    $('#scr-edit .body').scrollTop = 0;
    if (n === 2) renderDays();
    if (n === 4) renderPhotos();
    if (n === 5) { renderChecks(); setupSign(); }
    if (n === 6) enterDone();
  }

  // ---------- 1단계: 회사 정보 ----------
  var coMap = { 'co-name': 'name', 'co-bizno': 'bizno', 'co-room': 'room', 'co-person': 'person', 'co-phone': 'phone' };
  Object.keys(coMap).forEach(function (id) {
    $('#' + id).addEventListener('input', function (e) {
      var el = e.target;
      if (id === 'co-bizno') el.value = fmtBiz(el.value);
      if (id === 'co-phone') el.value = fmtPhone(el.value);
      if (id === 'co-room') el.value = onlyNum(el.value);
      el.classList.remove('err');
      cur.company[coMap[id]] = el.value.trim();
      saveCompany(cur.company); touch();
    });
  });

  // ---------- 2단계: 날짜·시간 ----------
  $('#start').addEventListener('change', function (e) {
    cur.start = e.target.value; e.target.classList.remove('err');
    if (!cur.applyDate || cur.applyDate !== cur.start) { cur.applyDate = cur.start; $('#apply-date').value = cur.start; }
    renderDays(); touch();
  });
  $('#chips').addEventListener('click', function (e) {
    var c = e.target.closest('.chip'); if (!c) return;
    var n = +c.getAttribute('data-days');
    while (cur.times.length < n) { var last = cur.times[cur.times.length - 1] || { s: '09:00', e: '18:00' }; cur.times.push({ s: last.s, e: last.e }); }
    cur.times = cur.times.slice(0, n); cur.days = n;
    renderDays(); touch();
  });
  function renderDays() {
    $$('#chips .chip').forEach(function (c) { c.classList.toggle('on', +c.getAttribute('data-days') === cur.days); });
    if (!cur.start) { $('#days').innerHTML = ''; $('#total').textContent = '0시간'; return; }
    $('#days').innerHTML = cur.times.map(function (t, i) {
      return '<div class="day" data-i="' + i + '"><span class="d">' + mdw(addDays(cur.start, i)) + '</span>' +
        '<span class="tms"><input type="time" class="tm" data-k="s" value="' + t.s + '"> ~ <input type="time" class="tm" data-k="e" value="' + t.e + '"></span>' +
        '<span class="h">' + numTxt(hoursOf(t)) + '시간</span></div>';
    }).join('');
    updateTotal();
  }
  function updateTotal() {
    var tot = cur.times.reduce(function (a, t) { return a + hoursOf(t); }, 0);
    $('#total').textContent = numTxt(tot) + '시간';
  }
  $('#days').addEventListener('input', function (e) {
    var inp = e.target.closest('.tm'); if (!inp) return;
    var row = inp.closest('.day'), i = +row.getAttribute('data-i');
    cur.times[i][inp.getAttribute('data-k')] = inp.value;
    var h = hoursOf(cur.times[i]);
    $('.h', row).textContent = numTxt(h) + '시간';
    row.classList.toggle('bad', h <= 0);
    updateTotal(); touch();
  });

  // ---------- 3단계: 장소·목적 ----------
  ['place', 'purpose'].forEach(function (k) {
    $('#' + k).addEventListener('input', function (e) { cur[k] = e.target.value; e.target.classList.remove('err'); touch(); });
  });

  // ---------- 4단계: 사진 ----------
  function photoState(p) {
    if (!p.img) return { cls: '', tag: '', tcls: '' };
    if (p.capture) return { cls: 'fill', tag: '✔ 촬영정보 캡처 첨부', tcls: 'ok' };
    if (!p.taken) return { cls: 'fill bad', tag: p.accepted ? '⚠ 정보 없음 (그냥 사용)' : '⚠ 날짜·위치 정보 없음', tcls: 'bad' };
    if (tripDates(cur).indexOf(p.taken) < 0) return { cls: 'fill bad', tag: '⚠ ' + md(p.taken) + ' 촬영 (출장일 아님)', tcls: 'bad' };
    return { cls: 'fill', tag: '✔ ' + md(p.taken) + ' 촬영', tcls: 'ok' };
  }
  function renderPhotos() {
    $$('#photos .ph').forEach(function (el, i) {
      var p = cur.photos[i], st = photoState(p);
      el.className = 'ph ' + st.cls;
      $('img', el).src = p.img || '';
      if (!p.img) $('img', el).removeAttribute('src');
      var tag = $('.tag', el); tag.textContent = st.tag; tag.className = 'tag ' + st.tcls;
    });
  }
  $('#photos').addEventListener('click', function (e) {
    var el = e.target.closest('.ph'); if (!el) return;
    slot = +el.getAttribute('data-slot');
    var p = cur.photos[slot];
    $('#sheet-title').textContent = SLOT_TITLE[slot] + (p.img ? ' 바꾸기' : ' 넣기');
    $('#sheet-desc').textContent = SLOT_DESC[slot];
    $('#sh-remove').hidden = !p.img;
    $('#sh-guide').hidden = !(p.img && /bad/.test(photoState(p).cls));
    $('#sheet').hidden = false;
  });
  $('#sh-close').addEventListener('click', function () { $('#sheet').hidden = true; });
  $('#sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') $('#sheet').hidden = true; });
  $('#sh-camera').addEventListener('click', function () { $('#sheet').hidden = true; $('#in-camera').click(); });
  $('#sh-gallery').addEventListener('click', function () { $('#sheet').hidden = true; $('#in-gallery').click(); });
  $('#sh-remove').addEventListener('click', function () {
    $('#sheet').hidden = true;
    cur.photos[slot] = { img: null, taken: null, capture: null, accepted: false };
    renderPhotos(); touch();
  });
  $('#sh-guide').addEventListener('click', function () { $('#sheet').hidden = true; showNoExif(); });

  // 사진을 줄여서 저장 (긴 쪽 1600px)
  function shrink(file, max) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82));
      };
      im.onerror = function () { URL.revokeObjectURL(url); no(new Error('img')); };
      im.src = url;
    });
  }
  function readTaken(file) {
    if (!window.exifr) return Promise.resolve(null);
    return window.exifr.parse(file, ['DateTimeOriginal', 'CreateDate']).then(function (x) {
      var d = x && (x.DateTimeOriginal || x.CreateDate);
      return d instanceof Date && !isNaN(d) ? ymd(d) : null;
    }).catch(function () { return null; });
  }
  function onPicked(file, fromCamera) {
    if (!file) return;
    busy('사진 넣는 중…');
    Promise.all([readTaken(file), shrink(file, 1600)]).then(function (res) {
      var taken = res[0] || (fromCamera ? ymd(new Date()) : null);
      cur.photos[slot] = { img: res[1], taken: taken, capture: null, accepted: false };
      busy(false); renderPhotos(); touch();
      if (/bad/.test(photoState(cur.photos[slot]).cls)) showNoExif();
    }).catch(function () { busy(false); toast('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.'); });
  }
  $('#in-camera').addEventListener('change', function (e) { onPicked(e.target.files[0], true); e.target.value = ''; });
  $('#in-gallery').addEventListener('change', function (e) { onPicked(e.target.files[0], false); e.target.value = ''; });

  // 촬영정보 없음 / 날짜 다름 안내
  function showNoExif() {
    var p = cur.photos[slot];
    $('#nx-sub').textContent = SLOT_TITLE[slot] + (p.taken ? ' · 출장일과 날짜가 달라요' : ' · 촬영 정보 없음');
    $('#nx-msg').innerHTML = p.taken
      ? '이 사진은 <b>' + md(p.taken) + '</b>에 찍혔어요. 출장일(<b>' + esc(rangeTxt(cur)) + '</b>)에 찍은 사진으로 <b>바꾸거나</b>,<br>맞는 사진이면 <b>상세정보 화면을 캡처</b>해서 한 장 더 넣어 주세요.'
      : '이 사진에는 <b>촬영 날짜·위치 정보가 없어요.</b><br>사진의 <b>상세정보 화면을 캡처</b>해서 한 장 더 넣어 주세요.';
    var pv = $('#nx-cap-preview'); pv.hidden = !p.capture; if (p.capture) pv.src = p.capture;
    $('#scr-noexif').hidden = false;
  }
  $('#nx-capture').addEventListener('click', function () { $('#in-capture').click(); });
  $('#nx-skip').addEventListener('click', function () { cur.photos[slot].accepted = true; $('#scr-noexif').hidden = true; renderPhotos(); touch(); });
  $('#in-capture').addEventListener('change', function (e) {
    var f = e.target.files[0]; e.target.value = ''; if (!f) return;
    busy('캡처 넣는 중…');
    shrink(f, 1400).then(function (d) {
      cur.photos[slot].capture = d; busy(false);
      $('#scr-noexif').hidden = true; renderPhotos(); touch(); toast('캡처를 넣었어요');
    }).catch(function () { busy(false); toast('이 그림은 열 수 없어요.'); });
  });

  // ---------- 5단계: 확인·서명 ----------
  function problems() {
    var c = cur.company, out = [];
    var coOk = c.name && c.person && c.phone && c.room;
    var timeOk = cur.start && cur.times.every(function (t) { return hoursOf(t) > 0; });
    var n = cur.photos.filter(function (p) { return p.img; }).length;
    out.push({ ok: !!coOk, txt: coOk ? '✔ 기업 정보' : '✘ 기업 정보 빠짐', go: 1 });
    out.push({ ok: !!timeOk, txt: timeOk ? '✔ ' + rangeTxt(cur) + ' · 총 ' + numTxt(cur.times.reduce(function (a, t) { return a + hoursOf(t); }, 0)) + '시간' : '✘ 날짜·시간 확인', go: 2 });
    var poOk = cur.place.trim() && cur.purpose.trim();
    out.push({ ok: !!poOk, txt: poOk ? '✔ 장소 · 목적' : '✘ 장소·목적 빠짐', go: 3 });
    out.push({ ok: n === 4, txt: n === 4 ? '✔ 사진 4장' : '✘ 사진 ' + n + '장 / 4장', go: 4 });
    return out;
  }
  function renderChecks() {
    $('#checklist').innerHTML = problems().map(function (p) {
      return '<div class="' + (p.ok ? '' : 'no') + '" data-go="' + p.go + '">' + esc(p.txt) + (p.ok ? '' : ' → <u>' + p.go + '단계로</u>') + '</div>';
    }).join('');
    if (!cur.applyDate) { cur.applyDate = cur.start; $('#apply-date').value = cur.start; }
  }
  $('#checklist').addEventListener('click', function (e) { var d = e.target.closest('.no'); if (d) go(+d.getAttribute('data-go')); });
  $('#apply-date').addEventListener('change', function (e) { cur.applyDate = e.target.value; touch(); });

  // 손가락 서명
  var sc = $('#sign'), sx = sc.getContext('2d'), drawing = false, inked = false;
  function setupSign() {
    var r = sc.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    sc.width = Math.round(r.width * dpr); sc.height = Math.round(r.height * dpr);
    sx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sx.lineWidth = 3.2; sx.lineCap = 'round'; sx.lineJoin = 'round'; sx.strokeStyle = '#14204A';
    inked = !!cur.sign; $('#sign-hint').hidden = inked;
    if (cur.sign) { var im = new Image(); im.onload = function () { sx.drawImage(im, 0, 0, r.width, r.height); }; im.src = cur.sign; }
  }
  function pt(e) { var r = sc.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  sc.addEventListener('pointerdown', function (e) { drawing = true; sc.setPointerCapture(e.pointerId); var p = pt(e); sx.beginPath(); sx.moveTo(p.x, p.y); $('#sign-hint').hidden = true; });
  sc.addEventListener('pointermove', function (e) { if (!drawing) return; var p = pt(e); sx.lineTo(p.x, p.y); sx.stroke(); inked = true; });
  function endSign() { if (!drawing) return; drawing = false; if (inked) { cur.sign = sc.toDataURL('image/png'); touch(); } }
  sc.addEventListener('pointerup', endSign); sc.addEventListener('pointercancel', endSign);
  $('#sign-clear').addEventListener('click', function () { sx.clearRect(0, 0, sc.width, sc.height); inked = false; cur.sign = null; $('#sign-hint').hidden = false; touch(); });

  // ---------- 단계 이동 ----------
  function need(ids) {
    var bad = ids.filter(function (id) { var el = $('#' + id); var empty = !el.value.trim(); el.classList.toggle('err', empty); return empty; });
    return bad.length === 0;
  }
  $('#btn-prev').addEventListener('click', function () {
    if (step === 1) { saveNow().then(function () { show('#scr-list'); renderList(); }); } else go(step - 1);
  });
  $('#btn-next').addEventListener('click', function () {
    if (step === 1 && !need(['co-name', 'co-room', 'co-person', 'co-phone'])) return toast('빨간 칸을 채워 주세요');
    if (step === 2) {
      if (!need(['start'])) return toast('첫날을 골라 주세요');
      if (!cur.times.every(function (t) { return hoursOf(t) > 0; })) return toast('끝나는 시간이 시작보다 늦어야 해요');
    }
    if (step === 3 && !need(['place', 'purpose'])) return toast('장소와 목적을 써 주세요');
    if (step === 4 && cur.photos.some(function (p) { return !p.img; })) toast('사진이 아직 덜 들어갔어요. 나중에 넣어도 돼요');
    if (step === 5) {
      var bad = problems().filter(function (p) { return !p.ok; });
      if (bad.length) return toast('빨간 항목을 먼저 채워 주세요');
      if (!cur.sign) return toast('서명을 해 주세요');
      if (!cur.applyDate) return toast('신청일을 골라 주세요');
      cur.saved = true;
      return makePdf().then(function () {
        cur.status = 'done'; cur.updated = Date.now();
        return dbPut(cur);
      }).then(function () { go(6); }).catch(function (err) { busy(false); toast('PDF를 만들지 못했어요. 다시 눌러 주세요.'); console.error(err); });
    }
    go(step + 1);
  });
  $('#btn-home').addEventListener('click', function () { saveNow().then(function () { show('#scr-list'); renderList(); }); });
  $('#btn-back5').addEventListener('click', function () { go(5); });

  // 폰의 '뒤로가기' = 열린 창 닫기 → 이전 단계 → 목록 (앱 밖으로 나가지 않게)
  function editing() { return !$('#scr-edit').hidden; }
  function guard() { try { history.pushState({ app: 1 }, ''); } catch (e) {} }
  window.addEventListener('popstate', function () {
    if (!$('#confirm').hidden) { $('#confirm').hidden = true; guard(); return; }
    if (!$('#sheet').hidden) { $('#sheet').hidden = true; guard(); return; }
    if (!$('#scr-noexif').hidden) { $('#scr-noexif').hidden = true; guard(); return; }
    if (!$('#busy').hidden) { guard(); return; }
    if (editing()) {
      if (step > 1) { go(step - 1); guard(); }
      else { saveNow().then(function () { show('#scr-list'); renderList(); }); }
    }
  });
  var _show = show;
  show = function (id) { _show(id); if (id === '#scr-edit' && !(history.state && history.state.app)) guard(); };
  $('#btn-list').addEventListener('click', function () { show('#scr-list'); renderList(); });

  // ---------- PDF ----------
  // 파일 이름: 해당월_호실_회사명_출장신고서 (월은 출장 시작일 기준)
  var MAIL_TO = 'nbchangbo@scup.or.kr';
  function baseName() {
    var nm = (cur.company.name || '기업').replace(/[\\/:*?"<>|\s]/g, '');
    var d = parseD(cur.start), mon = d ? (d.getMonth() + 1) + '월' : '';
    var room = cur.company.room ? cur.company.room + '호' : '';
    return [mon, room, nm, '출장신고서'].filter(Boolean).join('_');
  }
  function pdfName() { return baseName() + '.pdf'; }
  function paperData() {
    var times = cur.times.map(function (t, i) { return { date: addDays(cur.start, i), s: t.s, e: t.e, hours: hoursOf(t) }; });
    return {
      company: cur.company, start: cur.start, days: cur.days, times: times,
      total: times.reduce(function (a, t) { return a + t.hours; }, 0),
      place: cur.place, purpose: cur.purpose,
      photos: cur.photos.map(function (p, i) { return { kind: KINDS[i], img: p.img, taken: p.taken, capture: p.capture }; }),
      sign: cur.sign, applyDate: cur.applyDate
    };
  }
  function busy(msg) { $('#busy').hidden = !msg; if (msg) $('#busy-msg').textContent = msg; }
  function makePdf() {
    busy('PDF 만드는 중…');
    var host = $('#paper-host'), pd0 = paperData();
    // 사진마다 가로·세로 크기를 재서 서류 배치에 넘김
    function size(src) {
      return new Promise(function (ok) {
        if (!src) return ok(null);
        var im = new Image(); im.onload = function () { ok([im.naturalWidth, im.naturalHeight]); }; im.onerror = function () { ok(null); }; im.src = src;
      });
    }
    return Promise.all(pd0.photos.map(function (p) {
      return Promise.all([size(p.img), size(p.capture)]).then(function (z) {
        if (z[0]) { p.w = z[0][0]; p.h = z[0][1]; }
        if (z[1]) { p.cw = z[1][0]; p.ch = z[1][1]; }
      });
    })).then(function () {
    host.innerHTML = window.renderPaper(pd0);
    var imgs = $$('img', host).map(function (im) { return im.complete ? Promise.resolve() : new Promise(function (ok) { im.onload = im.onerror = ok; }); });
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    return Promise.all(imgs.concat([fonts])).then(function () {
      var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      // 출퇴근 보고 프로그램이 읽을 수 있게 호실·날짜·시간·장소·목적을 파일 정보에 넣음 (전화·사업자번호는 넣지 않음)
      var pd = paperData();
      pdf.setProperties({ title: 'Trip report', subject: 'SJSTRIP1:' + encodeURIComponent(JSON.stringify({
        room: pd.company.room || '', name: pd.company.name || '', place: pd.place || '', purpose: pd.purpose || '',
        times: pd.times.map(function (t) { return { date: t.date, s: t.s, e: t.e, h: Math.round(t.hours * 100) / 100 }; })
      })) });
      var pages = $$('.pg', host), chain = Promise.resolve();
      pages.forEach(function (pg, i) {
        chain = chain.then(function () {
          return window.html2canvas(pg, { scale: 2, backgroundColor: '#ffffff', logging: false }).then(function (cv) {
            if (i > 0) pdf.addPage();
            pdf.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
          });
        });
      });
      return chain.then(function () { pdfBlob = pdf.output('blob'); host.innerHTML = ''; busy(false); });
    });
    });
  }
  function enterDone() {
    $('#pdf-name').innerHTML = esc(pdfName()) + '<br>(1쪽 신고서 + 증빙사진)';
    if (!pdfBlob) makePdf().catch(function () { busy(false); toast('PDF를 만들지 못했어요.'); });
  }
  function download() {
    var a = document.createElement('a'); a.href = URL.createObjectURL(pdfBlob); a.download = pdfName();
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  $('#btn-save').addEventListener('click', function () {
    if (!pdfBlob) return toast('PDF를 만드는 중이에요. 잠시 뒤 눌러 주세요.');
    download(); toast('PDF를 저장했어요 (다운로드 폴더)');
  });
  // 메일로 보내기: 받는 주소를 복사해 두고 폰 공유 창을 열어 PDF를 메일 앱에 자동 첨부
  function copyMail() {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(MAIL_TO).catch(function () {});
    var t = document.createElement('textarea'); t.value = MAIL_TO; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) {} t.remove(); return Promise.resolve();
  }
  function openMailto() {
    location.href = 'mailto:' + MAIL_TO + '?subject=' + encodeURIComponent(baseName()) +
      '&body=' + encodeURIComponent('출장신고서를 보내드립니다.\n(다운로드 폴더의 ' + pdfName() + ' 파일을 첨부해 주세요)');
  }
  $('#btn-share').addEventListener('click', function () {
    if (!pdfBlob) return toast('PDF를 만드는 중이에요. 잠시 뒤 눌러 주세요.');
    var file = new File([pdfBlob], pdfName(), { type: 'application/pdf' });
    copyMail();
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      toast('받는 주소를 복사했어요. 메일 앱의 받는 사람 칸에 붙여넣기 하세요.');
      navigator.share({ files: [file], title: baseName(), text: baseName() }).catch(function (e) {
        if (e && e.name !== 'AbortError') { download(); openMailto(); toast('PDF를 저장했어요. 메일에 직접 첨부해 주세요.'); }
      });
    } else { download(); openMailto(); toast('PDF를 저장했어요. 열린 메일에 다운로드 폴더의 PDF를 첨부해 주세요.'); }
  });

  // 카톡으로 보내기: 폰 공유 창에서 카카오톡 선택 → PDF 파일 그대로 전송
  $('#btn-kakao').addEventListener('click', function () {
    if (!pdfBlob) return toast('PDF를 만드는 중이에요. 잠시 뒤 눌러 주세요.');
    var file = new File([pdfBlob], pdfName(), { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      toast('공유 창에서 카카오톡을 골라 주세요');
      navigator.share({ files: [file], title: baseName() }).catch(function (e) { if (e && e.name !== 'AbortError') { download(); toast('PDF를 저장했어요. 카톡에서 파일로 보내 주세요.'); } });
    } else { download(); toast('이 화면에선 바로 공유가 안 돼요. 저장된 PDF를 카톡에서 파일로 보내 주세요.'); }
  });

  // Gmail·네이버 메일(웹): PDF 저장 + 주소 복사 + 메일 쓰기 화면 열기 (첨부는 직접)
  function webMail(kind) {
    if (!pdfBlob) return toast('PDF를 만드는 중이에요. 잠시 뒤 눌러 주세요.');
    download(); copyMail();
    var url = kind === 'gmail'
      ? 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(MAIL_TO) + '&su=' + encodeURIComponent(baseName()) +
        '&body=' + encodeURIComponent('출장신고서를 보내드립니다.')
      : 'https://mail.naver.com/v2/new';
    window.open(url, '_blank');
    toast(kind === 'gmail' ? 'PDF를 저장했어요. Gmail에서 📎로 PDF를 첨부해 주세요.'
      : 'PDF 저장·주소 복사 완료! 받는 사람 칸에 붙여넣고 📎로 PDF를 첨부해 주세요.');
  }
  $('#btn-gmail').addEventListener('click', function () { webMail('gmail'); });
  $('#btn-naver').addEventListener('click', function () { webMail('naver'); });

  // 카톡·네이버 등 앱 안 브라우저면 크롬·사파리로 다시 열기 (파일 공유가 되도록)
  function inApp() { return /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent); }
  if (/KAKAOTALK/i.test(navigator.userAgent)) {
    location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
  }

  // ---------- 시작 ----------
  show('#scr-list'); renderList();
  window.addEventListener('pagehide', function () { saveNow(); });
})();
