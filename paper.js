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

  // Page 2: 증빙 사진
  var photos = Array.isArray(r.photos) ? r.photos : [];
  var defaultKinds = ['본인', '장소', '날짜', '활동'];
  var circles = ['①', '②', '③', '④'];

  var photoCardsHTML = '';
  for (var i = 0; i < 4; i++) {
    var p = photos[i] || {};
    var kind = esc(p.kind || defaultKinds[i]);
    var circ = circles[i];

    var takenText = '촬영정보 없음';
    if (p.taken) {
      var dShort = formatDateShort(p.taken);
      var wDay = getWeekDay(p.taken);
      takenText = wDay ? dShort + '(' + wDay + ') 촬영' : dShort + ' 촬영';
    }
    var caption = circ + ' ' + kind + ' · ' + takenText;

    var imgTag = '<div style="color:#aaa; font-size:14px; font-weight:bold;">사진 없음</div>';
    if (p.img) {
      imgTag = '<img src="' + esc(p.img) + '" alt="' + kind + '" style="max-width:100%; max-height:398px; display:block;" />';
    }

    photoCardsHTML += '<div style="border:1px solid #000; height:440px; display:flex; flex-direction:column; box-sizing:border-box;">' +
      '<div style="height:398px; background:#fff; display:flex; align-items:center; justify-content:center; overflow:hidden;">' +
        imgTag +
      '</div>' +
      '<div style="border-top:1px solid #000; padding:10px 4px; text-align:center; font-size:13px; font-weight:bold; background:#fafafa;">' +
        caption +
      '</div>' +
    '</div>';
  }

  var page2 = '<div class="pg" style="' + pgStyle + '">' +
    '<div style="font-weight:bold; font-size:16px; margin-bottom:16px;">[첨부1] 증빙 사진 — ' + purposeFirstLine + '</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">' +
      photoCardsHTML +
    '</div>' +
  '</div>';

  // Page 3: 촬영정보 캡처 (Optional)
  var captureList = [];
  for (var j = 0; j < photos.length; j++) {
    var itemPhoto = photos[j];
    if (itemPhoto && itemPhoto.capture) {
      captureList.push({
        photo: itemPhoto,
        index: j
      });
    }
  }

  var page3 = '';
  if (captureList.length > 0) {
    var captureCardsHTML = '';
    for (var k = 0; k < captureList.length; k++) {
      var cpItem = captureList[k];
      var cp = cpItem.photo;
      var cIdx = cpItem.index;
      var cKind = esc(cp.kind || defaultKinds[cIdx] || '');
      var cCirc = circles[cIdx] || '';
      var cCaption = cCirc + ' ' + cKind + ' 사진의 촬영정보';

      captureCardsHTML += '<div style="border:1px solid #000; height:440px; display:flex; flex-direction:column; box-sizing:border-box;">' +
        '<div style="height:398px; background:#fff; display:flex; align-items:center; justify-content:center; overflow:hidden;">' +
          '<img src="' + esc(cp.capture) + '" alt="' + cKind + ' 촬영정보" style="max-width:100%; max-height:398px; display:block;" />' +
        '</div>' +
        '<div style="border-top:1px solid #000; padding:10px 4px; text-align:center; font-size:13px; font-weight:bold; background:#fafafa;">' +
          cCaption +
        '</div>' +
      '</div>';
    }

    page3 = '<div class="pg" style="' + pgStyle + '">' +
      '<div style="font-weight:bold; font-size:16px; margin-bottom:16px;">[첨부2] 촬영정보 캡처 화면</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:16px;">' +
        captureCardsHTML +
      '</div>' +
    '</div>';
  }

  return page1 + page2 + page3;
};