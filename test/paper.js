/**
 * 출장신고서 서류 HTML 생성 함수
 * @param {Object} r 출장신고서 데이터
 * @returns {string} A4 페이지 HTML 문자열 번들 (.pg 객체들의 연속)
 */
window.renderPaper = function (r) {
  if (!r) r = {};

  function esc(s) {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateShort(dStr) {
    if (!dStr) return '';
    var parts = String(dStr).split('-');
    if (parts.length < 3) return esc(dStr);
    return parseInt(parts[1], 10) + '/' + parseInt(parts[2], 10);
  }

  function getWeekDay(dStr) {
    if (!dStr) return '';
    var parts = String(dStr).split('-').map(Number);
    if (parts.length < 3) return '';
    var date = new Date(parts[0], parts[1] - 1, parts[2]);
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    return days[date.getDay()] || '';
  }

  function formatDateFull(dStr) {
    if (!dStr) return '';
    var parts = String(dStr).split('-').map(Number);
    if (parts.length < 3) return esc(dStr);
    return parts[0] + '년 ' + parts[1] + '월 ' + parts[2] + '일';
  }

  function formatHours(h) {
    if (h === null || h === undefined) return '0';
    var num = Number(h);
    return isNaN(num) ? '0' : String(Math.round(num * 10) / 10);
  }

  var company = r.company || {};
  var compName = esc(company.name);
  var compBizno = esc(company.bizno);
  var compRoom = esc(company.room);
  var compPerson = esc(company.person);
  var compPhone = esc(company.phone);

  var times = Array.isArray(r.times) ? r.times : [];
  var dateRange = '';
  if (times.length > 0) {
    var sDate = formatDateShort(times[0].date);
    var eDate = formatDateShort(times[times.length - 1].date);
    dateRange = (times.length === 1 || sDate === eDate) ? sDate : (sDate + '~' + eDate);
  } else if (r.start) {
    dateRange = formatDateShort(r.start);
  }

  var timeDetailsHTML = '';
  if (times.length > 0) {
    var lines = times.map(function (t) {
      var d = formatDateShort(t.date);
      var s = esc(t.s);
      var e = esc(t.e);
      var h = formatHours(t.hours);
      return d + ' ' + s + '~' + e + ' (' + h + '시간)';
    });
    timeDetailsHTML = lines.join('<br>');
    var totalH = formatHours(r.total);
    timeDetailsHTML += '<br><b>총 ' + totalH + '시간</b>';
  } else if (r.total) {
    timeDetailsHTML = '<b>총 ' + formatHours(r.total) + '시간</b>';
  }

  var place = esc(r.place);
  var rawPurpose = r.purpose || '';
  var purposeHTML = esc(rawPurpose).replace(/\r?\n/g, '<br>');
  var purposeFirstLine = esc(rawPurpose.split(/\r?\n/)[0] || '');

  var applyDateStr = formatDateFull(r.applyDate || r.start);

  var signHTML = '';
  if (r.sign) {
    signHTML = '<img src="' + esc(r.sign) + '" alt="서명" style="height:50px; max-width:130px; vertical-align:middle; margin-left:8px;" />';
  } else {
    signHTML = '<span style="color:#888; font-size:14px; margin-left:8px;">(서명)</span>';
  }

  var pgStyle = "width:794px; height:1123px; background:#fff; color:#000; box-sizing:border-box; padding:60px 56px; position:relative; overflow:hidden; font-family:'Noto Sans KR','Malgun Gothic',sans-serif;";

  // Page 1: 출장신고서
  var page1 = '<div class="pg" style="' + pgStyle + '">' +
    '<h1 style="text-align:center; font-size:38px; font-weight:700; letter-spacing:14px; margin:10px 0 30px 0; font-family:\'Noto Sans KR\',\'Malgun Gothic\',sans-serif;">출장신고서</h1>' +
    '<table style="width:100%; border-collapse:collapse; border:2px solid #000; font-size:15px; table-layout:fixed;">' +
      '<tr>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; width:18%; background:#fcfcfc;">기 업 명</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; width:32%;">' + compName + '</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; width:18%; background:#fcfcfc;">사업자번호</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; width:32%;">' + compBizno + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc;">입주호실</td>' +
        '<td colspan="3" style="border:1px solid #000; padding:14px 6px; text-align:center;">서울특별시남부여성발전센터 창업보육센터 ( ' + compRoom + ' )호</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc;">성&nbsp;&nbsp;&nbsp;&nbsp;명</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center;">' + compPerson + '</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc;">휴대전화</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center;">' + compPhone + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc;">출장일시</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center;">' + dateRange + '</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc;">출장시간</td>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; line-height:1.6;">' + timeDetailsHTML + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc;">출장장소</td>' +
        '<td colspan="3" style="border:1px solid #000; padding:14px 6px; text-align:center;">' + place + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1px solid #000; padding:14px 6px; text-align:center; font-weight:bold; background:#fcfcfc; height:160px; vertical-align:middle;">출장목적</td>' +
        '<td colspan="3" style="border:1px solid #000; padding:14px 12px; text-align:left; vertical-align:top; line-height:1.6;">' + purposeHTML + '</td>' +
      '</tr>' +
    '</table>' +
    '<div style="border:2px solid #000; border-top:none; padding:24px 16px; text-align:center; line-height:2.2; font-size:15px;">' +
      '<div>상기 본인은 위와 같이 출장신고서 및 증빙을 제출합니다.</div>' +
      '<div>' + applyDateStr + '</div>' +
      '<div style="text-align:right; padding-right:20px; margin-top:8px; display:flex; align-items:center; justify-content:flex-end;">' +
        '<span>신 청 인 : ' + compPerson + '</span>' +
        signHTML +
      '</div>' +
      '<div style="font-weight:bold; font-size:18px; margin-top:16px; letter-spacing:1px;">서울특별시남부여성발전센터소장 귀하</div>' +
    '</div>' +
    '<div style="font-size:12px; margin-top:10px; color:#111;">※출장일과 출장시간 입증이 가능한 증빙 제출 필수.</div>' +
  '</div>';

  // ---------- 첨부 쪽: 가로·세로에 따라 크고 작게, 테트리스처럼 A4를 채우는 배치 (12-08) ----------
  // 사진을 둘씩 묶어 '옆으로 붙이기 / 위아래 붙이기'를 반복하는 모든 조합을 시험해서
  // ① 쪽을 많이 채우고 ② 사진이 덜 잘리고 ③ 크기가 너무 차이 나지 않는 배치를 고른다
  function perms(a) {
    if (a.length < 2) return [a.slice()];
    var out = [];
    a.forEach(function (x, i) {
      perms(a.slice(0, i).concat(a.slice(i + 1))).forEach(function (r) { out.push([x].concat(r)); });
    });
    return out;
  }
  function trees(list) { // 순서대로 놓인 사진들로 만들 수 있는 모든 붙이기 모양
    if (list.length === 1) return [{ leaf: list[0], a: list[0].a }];
    var out = [];
    for (var k = 1; k < list.length; k++) {
      trees(list.slice(0, k)).forEach(function (L) {
        trees(list.slice(k)).forEach(function (R) {
          out.push({ dir: 'h', L: L, R: R, a: L.a + R.a });                 // 옆으로
          out.push({ dir: 'v', L: L, R: R, a: 1 / (1 / L.a + 1 / R.a) });  // 위아래
        });
      });
    }
    return out;
  }
  function placeCells(t, x, y, w, h, g, out) {
    if (t.leaf) { out.push({ it: t.leaf, x: x, y: y, w: w, h: h }); return; }
    if (t.dir === 'h') {
      var w1 = (w - g) * t.L.a / (t.L.a + t.R.a);
      placeCells(t.L, x, y, w1, h, g, out); placeCells(t.R, x + w1 + g, y, w - w1 - g, h, g, out);
    } else {
      var h1 = (h - g) * (1 / t.L.a) / (1 / t.L.a + 1 / t.R.a);
      placeCells(t.L, x, y, w, h1, g, out); placeCells(t.R, x, y + h1 + g, w, h - h1 - g, g, out);
    }
  }
  var MAX_CROP = 0.22; // 사진 끝이 최대 22%까지만 잘리게
  function packHTML(items, W, H, g) {
    if (!items.length) return '';
    var best = null;
    perms(items).forEach(function (ord) {
      trees(ord).forEach(function (t) {
        // 쪽을 꽉 채울 수 있으면 채우고(조금 잘림), 아니면 비율대로 줄여 가운데 둔다
        var boxA = W / H, pick = null;
        [1 + MAX_CROP, 1.15, 1.08, 1].some(function (st) {
          var fw = W, fh = H;
          if (t.a > boxA * st) fh = W / t.a * st; else if (t.a < boxA / st) fw = H * t.a * st;
          var cells = []; placeCells(t, 0, 0, fw, fh, g, cells);
          var crop = 0, areas = [];
          cells.forEach(function (c) {
            var ca = c.w / c.h; crop = Math.max(crop, Math.max(ca / c.it.a, c.it.a / ca) - 1);
            areas.push(c.w * c.h);
          });
          if (crop > MAX_CROP + 0.02 && st > 1) return false;
          pick = { fw: fw, fh: fh, cells: cells, crop: crop, areas: areas }; return true;
        });
        var fw = pick.fw, fh = pick.fh, cells = pick.cells, crop = pick.crop, areas = pick.areas;
        var even = Math.min.apply(null, areas) / Math.max.apply(null, areas);
        var score = Math.pow((fw * fh) / (W * H), 2) * Math.pow(even, 0.25) * (1 - crop * 0.6);
        if (!best || score > best.score + 1e-6) best = { score: score, cells: cells, w: fw, h: fh };
      });
    });
    return '<div style="position:relative; margin:0 auto; width:' + Math.round(best.w) + 'px; height:' + Math.round(best.h) + 'px;">' +
      best.cells.map(function (c) {
        // 칸을 꽉 채우도록 사진 크기를 계산하고 넘치는 부분은 가운데 기준으로 잘라냄
        var iw, ih;
        if (c.it.a > c.w / c.h) { ih = c.h; iw = c.h * c.it.a; } else { iw = c.w; ih = c.w / c.it.a; }
        return '<div style="position:absolute; overflow:hidden; left:' + Math.round(c.x) + 'px; top:' + Math.round(c.y) + 'px; width:' + Math.round(c.w) + 'px; height:' + Math.round(c.h) + 'px;">' +
          '<img src="' + esc(c.it.src) + '" alt="" style="position:absolute; display:block; max-width:none; left:' + Math.round((c.w - iw) / 2) + 'px; top:' + Math.round((c.h - ih) / 2) + 'px; width:' + Math.round(iw) + 'px; height:' + Math.round(ih) + 'px;" />' +
        '</div>';
      }).join('') + '</div>';
  }
  function attachPage(title, items) {
    var BOX_W = 682, BOX_H = 1003 - 84, PAD = 8, GAP = 6;
    var info = [];
    if (place_) info.push('<span style="font-weight:800; color:#14204A;">출장 장소</span>&nbsp; ' + place_);
    if (purposeFirstLine) info.push('<span style="font-weight:800; color:#14204A;">출장 목적</span>&nbsp; ' + purposeFirstLine);
    return '<div class="pg" style="' + pgStyle + '">' +
      '<div style="border-bottom:2.5px solid #14204A; padding-bottom:8px; margin-bottom:12px;">' +
        '<div style="font-size:20px; font-weight:800; color:#14204A;">' + title + '</div>' +
        '<div style="font-size:14px; color:#222; margin-top:6px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + info.join('<span style="color:#999;">&nbsp;&nbsp;|&nbsp;&nbsp;</span>') + '</div>' +
      '</div>' +
      '<div style="border:1.5px solid #14204A; border-radius:6px; padding:' + PAD + 'px; background:#F3F5FA;">' +
        packHTML(items, BOX_W - PAD * 2 - 3, BOX_H - PAD * 2 - 3, GAP) +
      '</div>' +
    '</div>';
  }
  var place_ = place;
  function ratio(w, h) { return w > 0 && h > 0 ? w / h : 4 / 3; }

  var photos = Array.isArray(r.photos) ? r.photos : [];
  var photoItems = [], capItems = [];
  photos.forEach(function (p) {
    if (!p) return;
    if (p.img) photoItems.push({ src: p.img, a: ratio(p.w, p.h) });
    if (p.capture) capItems.push({ src: p.capture, a: ratio(p.cw, p.ch) });
  });
  var page2 = attachPage('[첨부1] 증빙 사진', photoItems);
  var page3 = capItems.length ? attachPage('[첨부2] 촬영정보 캡처', capItems) : '';

  return page1 + page2 + page3;
};