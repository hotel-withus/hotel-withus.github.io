/**
 * ============================================================================
 *  호텔위더스 정동진 — 회원/바우처 예약센터 백엔드 (Google Apps Script)
 * ============================================================================
 *  · 이 파일 하나를 스프레드시트에 연결된 Apps Script 편집기에 붙여넣고
 *    웹앱으로 배포하면 아래 3개 스프레드시트를 직접 열어 읽고 씁니다.
 *      1) 통합관리 허브        : 1PhXFJGQyewLQlosU2tVJNvGBTlCdDc1KEcVm_k7hnuQ
 *      2) 오너쉽 회원관리       : 1fmoDDbEnSZRTVq0n1KgaTZZJy84ALG6LqMj7XW4cdoc (gid 1594298429)
 *      3) 바우처/쿠폰 관리대장  : 1HFGCRlBaCrzCI2LvDy90Z6rcEJIydNbvPa0LjV8rxGQ (gid 1485963883)
 *      4) 예약요청 리스트       : 126Uq3g5ZdOizJ8WlowylvfQYYh4tcdO47RiulSkytHI (gid 0)
 *  · 새 홈페이지에서 접수된 예약은 예약요청 시트의 `Bookings` 탭에 쌓입니다.
 *    (없으면 setup() 또는 첫 접수 시 자동으로 만들고 서식을 지정합니다.)
 *  · 실제 회원 개인정보는 이 파일이나 index-v2.html에 절대 넣지 마세요.
 *    모든 개인정보는 위 구글 시트에만 있습니다.
 *
 *  [배포 순서]
 *   1. 스프레드시트 → 확장 프로그램 → Apps Script → 이 코드 전체 붙여넣기
 *   2. (선택) setup() 실행 → Bookings / Coupons 탭 생성 및 서식 확인
 *   3. diagnose() 실행 → 로그에서 시트/컬럼 인식 결과 확인
 *   4. 배포 → 새 배포 → 웹앱 / 실행: 나 / 액세스: 모든 사용자
 *   5. 배포 URL을 index-v2.html 의 CONFIG.APPS_SCRIPT_URL 에 입력
 * ============================================================================
 */

/* ----------------------------- 설정 ----------------------------- */
var CONFIG = {
  HUB_SHEET_ID: '1PhXFJGQyewLQlosU2tVJNvGBTlCdDc1KEcVm_k7hnuQ',

  MEMBER_SHEET_ID: '1fmoDDbEnSZRTVq0n1KgaTZZJy84ALG6LqMj7XW4cdoc',
  MEMBER_SHEET_GID: 1594298429,
  MEMBER_2026_GID: 1594298429,
  MEMBER_2027_GID: 1372215478,
  DELUXE_RATE_GID: 271586763,
  SUITE_RATE_GID: 695877391,

  VOUCHER_SHEET_ID: '1HFGCRlBaCrzCI2LvDy90Z6rcEJIydNbvPa0LjV8rxGQ',
  VOUCHER_SHEET_GID: 1485963883,

  BOOKING_SHEET_ID: '126Uq3g5ZdOizJ8WlowylvfQYYh4tcdO47RiulSkytHI',

  BOOKING_TAB: 'Bookings',     /* 새 접수분이 쌓이는 탭 (없으면 자동 생성) */
  COUPON_TAB: 'Coupons',       /* 업그레이드 쿠폰 탭 (없으면 CU2600000 단일 쿠폰으로 동작) */

  /* 관리자 PIN — index-v2.html 의 CONFIG.ADMIN_PIN 과 반드시 동일하게 */
  ADMIN_PIN: '270888',
  DELETE_PIN: '270888',

  /* 알림 발송 설정 */
  NOTIFY_EMAIL: 'hotelwithus@naver.com',
  HOTEL_NAME: '호텔위더스 정동진',
  HOTEL_PHONE: '0507-1457-9911',
  SITE_URL: 'https://hotelwithus.kro.kr',

  TIMEZONE: 'Asia/Seoul',
  DEBUG: false
};

/* 박수 정책 · 연휴 · 성수기 (index-v2.html 과 동일하게 유지) */
var HOLIDAYS = {
  '2026-01-01': 1, '2026-02-16': 1, '2026-02-17': 1, '2026-02-18': 1,
  '2026-03-01': 1, '2026-05-05': 1, '2026-05-24': 1, '2026-06-06': 1,
  '2026-08-15': 1, '2026-09-24': 1, '2026-09-25': 1, '2026-09-26': 1,
  '2026-10-03': 1, '2026-10-09': 1, '2026-12-25': 1,
  '2027-01-01': 1, '2027-02-06': 1, '2027-02-07': 1, '2027-02-08': 1,
  '2027-03-01': 1, '2027-05-05': 1, '2027-05-13': 1, '2027-06-06': 1,
  '2027-08-15': 1, '2027-09-14': 1, '2027-09-15': 1, '2027-09-16': 1,
  '2027-10-03': 1, '2027-10-09': 1, '2027-12-25': 1
};

/* 객실 타입 9종 (index-v2.html 과 동일) */
var ROOM_TYPES = [
  { id: 'deluxeDouble', name: '디럭스 더블', min: 2, max: 2, group: 'deluxe' },
  { id: 'deluxeTwin', name: '디럭스 트윈', min: 2, max: 3, group: 'deluxe' },
  { id: 'deluxeOndol', name: '디럭스 온돌', min: 3, max: 4, group: 'deluxe' },
  { id: 'deluxeFamily', name: '그랜드 패밀리 트윈', min: 2, max: 4, group: 'grand' },
  { id: 'petDouble', name: '그랜드 펫 더블', min: 2, max: 2, group: 'pet' },
  { id: 'petTwin', name: '그랜드 펫 트윈', min: 2, max: 3, group: 'pet' },
  { id: 'premiumDoubleTwin', name: '프리미엄 더블 트윈', min: 2, max: 4, group: 'premium' },
  { id: 'juniorSuite', name: '주니어 스위트', min: 3, max: 4, group: 'junior' },
  { id: 'juniorSuiteOcean', name: '주니어 스위트 오션뷰', min: 3, max: 4, group: 'junior' }
];
var ALL_ROOM_IDS = ROOM_TYPES.map(function (r) { return r.id; });
var DELUXE_IDS = ['deluxeDouble', 'deluxeTwin', 'deluxeOndol', 'deluxeFamily', 'petDouble', 'petTwin'];

/* 바우처 등급별 신청 가능 객실 (호텔 정책에 맞게 조정) */
var VOUCHER_ROOM_ALLOW = {
  '일반 바우처': DELUXE_IDS.concat(['premiumDoubleTwin']),
  'VIP 바우처': ALL_ROOM_IDS.slice()
};

/* ----------------------------- 웹앱 진입점 ----------------------------- */
function doGet(e) {
  return handle_(e, (e && e.parameter) || {});
}

function doPost(e) {
  var params = {};
  try {
    if (e && e.postData && e.postData.contents) {
      var raw = e.postData.contents;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        params = parsed;
        if (parsed.payload && typeof parsed.payload === 'object') {
          params = merge_(params, parsed.payload);
        }
      }
    }
  } catch (err) {
    /* JSON이 아니면 form 파라미터로 처리 */
    if (e && e.parameter) params = merge_(params, e.parameter);
  }
  if (e && e.parameter) params = merge_(params, e.parameter);
  return handle_(e, params);
}

function handle_(e, params) {
  var action = String(params.action || '').trim();
  var result;
  try {
    result = route_(action, params);
  } catch (err) {
    result = { ok: false, error: '서버 오류: ' + (err && err.message ? err.message : err), code: 'server_error' };
    if (CONFIG.DEBUG) console.error(err);
  }
  result.version = '1.0.0';
  var callback = params.callback;
  if (callback && /^[A-Za-z0-9_$.]+$/.test(String(callback))) {
    return ContentService
      .createTextOutput(String(callback) + '(' + JSON.stringify(result) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

function route_(action, p) {
  switch (action) {
    case 'ping': return { ok: true, data: { pong: true, time: nowIso_() } };
    case 'verifyMember': return verifyMember_(p);
    case 'verifyVouchers': return verifyVouchers_(p);
    case 'verifyCoupon': return verifyCoupon_(p);
    case 'createBooking': return createBooking_(p);
    case 'lookup': return lookup_(p);
    case 'adminList': return adminList_(p);
    case 'adminUpdate': return adminUpdate_(p);
    case 'adminDelete': return adminDelete_(p);
    case 'adminClearAll': return adminClearAll_(p);
    case 'testEmail': return testEmailApi_(p);
    default: return { ok: false, error: '알 수 없는 요청입니다.', code: 'unknown_action' };
  }
}

/* ----------------------------- 공통 유틸 ----------------------------- */
function merge_(a, b) {
  var out = {};
  var k;
  for (k in a) if (a.hasOwnProperty(k)) out[k] = a[k];
  for (k in b) if (b.hasOwnProperty(k)) out[k] = b[k];
  return out;
}
function nowIso_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
}
function today_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}
function pad_(n) { return (n < 10 ? '0' : '') + n; }
function fmtDateTime_(d) {
  if (!d) return '';
  if (typeof d === 'string') return d;
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd HH:mm');
}
function digits_(v) { return String(v == null ? '' : v).replace(/[^0-9]/g, ''); }
function normName_(v) { return String(v == null ? '' : v).replace(/\s+/g, '').toLowerCase(); }
function normKey_(v) { return String(v == null ? '' : v).replace(/[\s\-_]/g, '').toLowerCase(); }
function str_(v) { return v == null ? '' : String(v).trim(); }
function fail_(msg, code) { return { ok: false, error: msg, code: code || 'error' }; }
function ok_(data) { return { ok: true, data: data }; }

function dayPolicy_(dateStr) {
  var parts = String(dateStr).split('-');
  var y = Number(parts[0]), m = Number(parts[1]), d = Number(parts[2]);
  var dow = new Date(y, m - 1, d).getDay();
  var isPeak = (m === 7 || m === 8) || (m === 12 && d === 31);
  var isWeekend = (dow === 5 || dow === 6);
  var isHoliday = !!HOLIDAYS[dateStr] || isWeekend;
  var key = isPeak ? 'peak' : (isHoliday ? 'holiday' : 'weekday');
  var maxNights = y <= 2026 ? (key === 'peak' ? 1 : 2) : 5;
  return {
    key: key, maxNights: maxNights, year: y,
    label: key === 'peak' ? '성수기' : (key === 'holiday' ? '주말·연휴' : '비수기 주중')
  };
}

function voucherRule_(type, dateStr) {
  var p = dayPolicy_(dateStr);
  var vip = String(type).indexOf('VIP') >= 0;
  var isLastDay = String(dateStr).slice(5) === '12-31';
  if (vip) {
    if (isLastDay) return { ok: false, reason: 'VIP바우처는 12월 31일에는 사용할 수 없습니다.', surchargePer: 0, policy: p };
    return { ok: true, surchargePer: 0, policy: p };
  }
  if (p.key === 'peak') return { ok: false, reason: '일반바우처는 성수기(7~8월, 12/31)에는 사용할 수 없습니다. VIP바우처로 문의해 주세요.', surchargePer: 0, policy: p };
  return { ok: true, surchargePer: p.key === 'holiday' ? 50000 : 0, policy: p };
}

function roomById_(id) {
  for (var i = 0; i < ROOM_TYPES.length; i++) if (ROOM_TYPES[i].id === id) return ROOM_TYPES[i];
  return null;
}

/* ----------------------------- 시트 읽기 ----------------------------- */
function ssById_(id) {
  return SpreadsheetApp.openById(id);
}

function sheetByGid_(ss, gid) {
  if (gid === undefined || gid === null || gid === '') return null;
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (String(sheets[i].getSheetId()) === String(gid)) return sheets[i];
  }
  return null;
}

function sheetByHints_(ss, hints, fallbackFirst) {
  var sheets = ss.getSheets();
  for (var h = 0; h < hints.length; h++) {
    var hint = String(hints[h]).replace(/\s/g, '');
    for (var i = 0; i < sheets.length; i++) {
      var nm = String(sheets[i].getName()).replace(/\s/g, '');
      if (nm.indexOf(hint) >= 0) return sheets[i];
    }
  }
  return fallbackFirst ? sheets[0] : null;
}

/** 헤더 행을 찾아 {sheet, headerRow, headers[], rows[][], map{}} 반환 */
function readTable_(sheet, headerKeywords) {
  var values = sheet.getDataRange().getValues();
  if (!values.length) return { sheet: sheet, headerRow: 0, headers: [], rows: [], map: {} };
  var headerRow = -1;
  var limit = Math.min(values.length, 12);
  for (var r = 0; r < limit; r++) {
    var row = values[r];
    for (var c = 0; c < row.length; c++) {
      var cell = normKey_(row[c]);
      for (var k = 0; k < headerKeywords.length; k++) {
        if (cell === normKey_(headerKeywords[k])) { headerRow = r; break; }
      }
      if (headerRow >= 0) break;
    }
    if (headerRow >= 0) break;
  }
  if (headerRow < 0) headerRow = 0;   /* 헤더를 못 찾으면 1행을 헤더로 간주 */
  var headers = values[headerRow] || [];
  var rows = values.slice(headerRow + 1);
  var map = {};
  for (var i = 0; i < headers.length; i++) map[normKey_(headers[i])] = i;
  return { sheet: sheet, headerRow: headerRow, headers: headers, rows: rows, map: map };
}

/** 헤더 이름 후보들로 컬럼 인덱스 찾기 (없으면 -1) */
function col_(table, names, fallbackIndex) {
  for (var i = 0; i < names.length; i++) {
    var key = normKey_(names[i]);
    if (table.map[key] !== undefined) return table.map[key];
  }
  /* 부분 일치 */
  for (var h = 0; h < table.headers.length; h++) {
    var hk = normKey_(table.headers[h]);
    for (var j = 0; j < names.length; j++) {
      if (hk && hk.indexOf(normKey_(names[j])) >= 0) return h;
    }
  }
  return (fallbackIndex === undefined ? -1 : fallbackIndex);
}

/* ----------------------------- 회원 시트 ----------------------------- */
function memberTable_(year) {
  var ss = ssById_(CONFIG.MEMBER_SHEET_ID);
  var y = Number(year) >= 2027 ? 2027 : 2026;
  var gid = y >= 2027 ? CONFIG.MEMBER_2027_GID : CONFIG.MEMBER_2026_GID;
  var hint = y >= 2027 ? ['2027', '오너쉽', '회원'] : ['2026', '오너쉽', '회원'];
  var sheet = sheetByGid_(ss, gid) || sheetByHints_(ss, hint, true);
  var t = readTable_(sheet, ['회원번호', '회원 명', '성명']);
  t.ss = ss;
  t.year = y;
  return t;
}

function memberFields_(t) {
  var y = t.year || 2026;
  var is27 = y >= 2027;
  return {
    no: col_(t, ['회원번호', '회원 번호'], 1),
    name: col_(t, ['회원명', '성명', '이름'], 2),
    phone: col_(t, ['연락처', '휴대폰', '전화번호'], 3),
    room: col_(t, ['소유호실', '호실'], is27 ? 19 : 9),
    memo: col_(t, ['비고', '메모'], is27 ? 20 : 10),
    usage: col_(t, ['주중1', '주중 1'], 4),
    is27: is27
  };
}

function cleanMemberName_(v) {
  var s = String(v == null ? '' : v).replace(/\s+\d+\s*\/\s*\d+\s*$/, '').trim();
  /* (주), ㈜ 법인 표기 통일 */
  s = s.replace(/^\(주\)/, '㈜').replace(/\(주\)$/, '');
  return s;
}

function normName_(v) {
  return String(v == null ? '' : v)
    .replace(/\s+/g, '')
    .replace(/^\(주\)/, '㈜')
    .replace(/\(주\)$/, '')
    .toLowerCase();
}

function memberObjects_(t) {
  var f = memberFields_(t);
  var out = [];
  var uKeys = f.is27
    ? ['weekday1', 'weekday2', 'weekday3', 'weekday4', 'weekday5',
       'holiday1', 'holiday2', 'holiday3', 'holiday4', 'holiday5',
       'peak1', 'peak2', 'peak3', 'peak4', 'peak5']
    : ['weekday1', 'weekday2', 'holiday1', 'holiday2', 'peak1'];
  for (var i = 0; i < t.rows.length; i++) {
    var row = t.rows[i];
    var no = str_(row[f.no]);
    if (!no) continue;
    if (/^\d+$/.test(no)) no = 'OS' + no;
    var usage = {};
    for (var u = 0; u < uKeys.length; u++) {
      var idx = f.usage >= 0 ? f.usage + u : -1;
      usage[uKeys[u]] = idx >= 0 ? fmtCell_(row[idx]) : '';
    }
    var memo = f.memo >= 0 ? str_(row[f.memo]) : '';
    var rawName = str_(row[f.name]);
    out.push({
      _row: i + t.headerRow + 2,
      no: no,
      name: cleanMemberName_(rawName),
      rawName: rawName,
      phone: str_(row[f.phone]),
      roomOwned: f.room >= 0 ? str_(row[f.room]) : '',
      memo: memo,
      osTier: memo.indexOf('스위트') >= 0 ? 'suite' : 'deluxe',
      usage: usage,
      year: t.year || 2026
    });
  }
  return out;
}

function fmtCell_(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, CONFIG.TIMEZONE, 'yyyy-MM-dd');
  }
  return String(v).trim();
}

function memberRemainForYear_(m, year) {
  var y = Number(year) || 2026;
  var u = m ? m.usage : null;
  var maxW = y >= 2027 ? 5 : 2, maxH = y >= 2027 ? 5 : 2, maxP = y >= 2027 ? 5 : 1;
  var usedW = 0, usedH = 0, usedP = 0;
  if (u) {
    for (var i = 1; i <= maxW; i++) if (u['weekday' + i]) usedW++;
    for (var j = 1; j <= maxH; j++) if (u['holiday' + j]) usedH++;
    for (var k = 1; k <= maxP; k++) if (u['peak' + k]) usedP++;
  }
  return {
    weekday: Math.max(0, maxW - usedW),
    holiday: Math.max(0, maxH - usedH),
    peak: Math.max(0, maxP - usedP)
  };
}

function checkMemberQuota_(m26, m27, desiredDate, nights) {
  var need = {};
  for (var i = 0; i < nights; i++) {
    var d = addDays_(desiredDate, i);
    var p = dayPolicy_(d);
    if (!need[p.year]) need[p.year] = { weekday: 0, holiday: 0, peak: 0 };
    need[p.year][p.key]++;
  }
  var labels = { weekday: '비수기 주중', holiday: '주말·연휴', peak: '성수기' };
  var years = Object.keys(need);
  for (var yi = 0; yi < years.length; yi++) {
    var yr = Number(years[yi]);
    var rem = memberRemainForYear_(yr >= 2027 ? m27 : m26, yr);
    var keys = ['weekday', 'holiday', 'peak'];
    for (var ki = 0; ki < keys.length; ki++) {
      var k = keys[ki];
      if (need[yr][k] > rem[k]) {
        return {
          ok: false,
          error: yr + '년 ' + labels[k] + ' 제공 박수를 초과하여 예약할 수 없습니다. (잔여 ' + rem[k] + '박 / 신청 ' + need[yr][k] + '박)'
        };
      }
    }
  }
  return { ok: true };
}

function usageText_(u, year) {
  if (!u) return '';
  var is27 = Number(year) >= 2027 || ('weekday3' in u);
  var max = is27 ? 5 : 2;
  var pMax = is27 ? 5 : 1;
  var c = { weekday: 0, holiday: 0, peak: 0 };
  for (var i = 1; i <= max; i++) {
    if (u['weekday' + i]) c.weekday++;
    if (u['holiday' + i]) c.holiday++;
  }
  for (var j = 1; j <= pMax; j++) {
    if (u['peak' + j]) c.peak++;
  }
  return '주중 ' + c.weekday + '/' + max + ' · 주말연휴 ' + c.holiday + '/' + max + ' · 성수기 ' + c.peak + '/' + pMax + ' 사용';
}

function normMemberNo_(v) {
  return String(v || '').replace(/[\s\-_]/g, '').toUpperCase().replace(/^(OS|JS)/, '');
}

function findMember_(no, name, phone, year) {
  var t = memberTable_(year || 2026);
  var list = memberObjects_(t);
  var n = normMemberNo_(no);
  var targetName = normName_(cleanMemberName_(name));
  for (var i = 0; i < list.length; i++) {
    var m = list[i];
    if (normMemberNo_(m.no) === n &&
        normName_(m.name) === targetName &&
        digits_(m.phone) === digits_(phone)) {
      return m;
    }
  }
  return null;
}

var DEFAULT_OS_RATES = {
  deluxe: {
    deluxeDouble:     { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    deluxeTwin:       { weekday: 44000, holiday: 66000, high_weekday: 99000,  high_holiday: 110000, peak: 210000 },
    deluxeOndol:      { weekday: 50000, holiday: 70000, high_weekday: 99000,  high_holiday: 110000, peak: 220000 },
    deluxeFamily:     { weekday: 55000, holiday: 77000, high_weekday: 110000, high_holiday: 132000, peak: 230000 },
    petDouble:        { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    petTwin:          { weekday: 44000, holiday: 66000, high_weekday: 99000,  high_holiday: 110000, peak: 210000 },
    premiumDoubleTwin:{ weekday: 55000, holiday: 77000, high_weekday: 110000, high_holiday: 132000, peak: 230000 },
    juniorSuite:      { weekday: 77000, holiday: 99000, high_weekday: 149000, high_holiday: 199000, peak: 300000 },
    juniorSuiteOcean: { weekday: 99000, holiday: 132000,high_weekday: 189000, high_holiday: 249000, peak: 330000 }
  },
  suite: {
    deluxeDouble:     { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    deluxeTwin:       { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    deluxeOndol:      { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    deluxeFamily:     { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    petDouble:        { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    petTwin:          { weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    premiumDoubleTwin:{ weekday: 33000, holiday: 55000, high_weekday: 99000,  high_holiday: 110000, peak: 190000 },
    juniorSuite:      { weekday: 44000, holiday: 66000, high_weekday: 119000, high_holiday: 169000, peak: 249000 },
    juniorSuiteOcean: { weekday: 66000, holiday: 99000, high_weekday: 159000, high_holiday: 219000, peak: 295000 }
  },
  extras: { pet1: 40000, pet2: 70000, mat: 15000, person: 5000 }
};

function parseOsRateSheet_(ss, gid, fallbackTier) {
  var out = JSON.parse(JSON.stringify(fallbackTier));
  try {
    var sheet = sheetByGid_(ss, gid);
    if (!sheet) return out;
    var values = sheet.getDataRange().getValues();
    var mapName = function (label) {
      var s = normKey_(label);
      if (s.indexOf('디럭스더블') >= 0) return 'deluxeDouble';
      if (s.indexOf('디럭스트윈') >= 0) return 'deluxeTwin';
      if (s.indexOf('디럭스온돌') >= 0) return 'deluxeOndol';
      if (s.indexOf('디럭스패밀리') >= 0 || s.indexOf('슈페리어패밀리') >= 0 || s.indexOf('그랜드패밀리') >= 0) return 'deluxeFamily';
      if (s.indexOf('그랜드펫더블') >= 0 || s.indexOf('슈페리어펫더블') >= 0 || s.indexOf('펫룸더블') >= 0) return 'petDouble';
      if (s.indexOf('그랜드펫트윈') >= 0 || s.indexOf('슈페리어펫트윈') >= 0 || s.indexOf('펫룸트윈') >= 0) return 'petTwin';
      if (s.indexOf('프리미엄') >= 0) return 'premiumDoubleTwin';
      if (s.indexOf('주니어스위트오션') >= 0) return 'juniorSuiteOcean';
      if (s.indexOf('주니어스위트') >= 0) return 'juniorSuite';
      return '';
    };
    var num = function (v) { return Number(String(v == null ? '' : v).replace(/[^0-9]/g, '')) || 0; };
    for (var r = 0; r < values.length; r++) {
      var rid = mapName(values[r][1] || values[r][0]);
      if (!rid) continue;
      var w = num(values[r][2]), h = num(values[r][3]), hw = num(values[r][4]), hh = num(values[r][5]), pk = num(values[r][6]);
      if (w && h) {
        out[rid] = { weekday: w, holiday: h, high_weekday: hw || w, high_holiday: hh || h, peak: pk || hh || h };
      }
    }
    if (out.deluxeDouble) out.petDouble = out.deluxeDouble;
    if (out.deluxeTwin) out.petTwin = out.deluxeTwin;
  } catch (e) { if (CONFIG.DEBUG) console.error(e); }
  return out;
}

function readOsRates_() {
  try {
    var ss = ssById_(CONFIG.MEMBER_SHEET_ID);
    return {
      deluxe: parseOsRateSheet_(ss, CONFIG.DELUXE_RATE_GID, DEFAULT_OS_RATES.deluxe),
      suite: parseOsRateSheet_(ss, CONFIG.SUITE_RATE_GID, DEFAULT_OS_RATES.suite),
      extras: DEFAULT_OS_RATES.extras
    };
  } catch (e) {
    return DEFAULT_OS_RATES;
  }
}

/* ----------------------------- 바우처/쿠폰 시트 ----------------------------- */
function voucherTable_() {
  var ss = ssById_(CONFIG.VOUCHER_SHEET_ID);
  var sheet = sheetByGid_(ss, CONFIG.VOUCHER_SHEET_GID) ||
    sheetByHints_(ss, ['바우쳐', '바우처'], true);
  var t = readTable_(sheet, ['바우처번호', '바우쳐번호', '바우처 번호', '쿠폰번호']);
  t.ss = ss;
  return t;
}

function voucherFields_(t) {
  return {
    no: col_(t, ['바우처번호', '바우쳐번호', '바우처 번호', '번호'], 0),
    name: col_(t, ['구매자명', '고객명', '성명', '이름', '회원명'], 2),
    phone: col_(t, ['연락처', '휴대폰', '전화번호'], -1),
    type: col_(t, ['구분', '등급', '종류', '유형'], -1),
    confirmed: col_(t, ['확정일'], 4),
    used: col_(t, ['회수일', '사용여부', '사용 여부', '사용'], 5),
    until: col_(t, ['유효기간', '만료일', '사용기한'], -1),
    usedAt: col_(t, ['확정일', '회수일', '사용일', '사용일자'], 4),
    bookingId: col_(t, ['예약번호'], 6),
    memo: col_(t, ['비고', '메모'], -1)
  };
}

function normIssuedDate_(v) {
  var s = fmtCell_(v).replace(/\./g, '-').replace(/\//g, '-');
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return '';
  var p = function (n) { return (n < 10 ? '0' : '') + n; };
  return m[1] + '-' + p(Number(m[2])) + '-' + p(Number(m[3]));
}

function addYearsStr_(iso, years) {
  if (!iso) return '';
  var p = iso.split('-');
  return (Number(p[0]) + years) + '-' + p[1] + '-' + p[2];
}

function isUsed_(v) {
  var s = normKey_(v);
  if (!s) return false;
  if (s === 'n' || s === 'no' || s === '미사용' || s === 'false' || s === '0') return false;
  if (s === 'y' || s === 'yes' || s === 'o' || s === 'true' || s === '1') return true;
  if (s.indexOf('사용') >= 0) return s.indexOf('미사용') < 0;
  return true;   /* 날짜나 예약번호가 적혀 있으면 사용한 것으로 간주 */
}

function normVoucherType_(v, no, colIdx) {
  var uNo = String(no || '').trim().toUpperCase();
  if (/^VP/i.test(uNo) || /^V\d/i.test(uNo)) return 'VIP 바우처';
  var s = String(v == null ? '' : v);
  if (s.toUpperCase().indexOf('VIP') >= 0) return 'VIP 바우처';
  if (colIdx >= 10) return 'VIP 바우처';
  return '일반 바우처';
}

function voucherObjects_(t) {
  var out = [];
  var blocks = [];
  for (var c = 0; c < t.headers.length; c++) {
    var hk = normKey_(t.headers[c]);
    if (hk === '바우쳐번호' || hk === '바우처번호') {
      /* 각 가로 블록(일반/VIP/소유자)의 열 오프셋 계산 */
      var findRel = function (names, fallback) {
        for (var k = 0; k < 12 && c + k < t.headers.length; k++) {
          var sub = normKey_(t.headers[c + k]);
          for (var n = 0; n < names.length; n++) if (sub === normKey_(names[n])) return c + k;
        }
        return fallback >= 0 && c + fallback < t.headers.length ? c + fallback : -1;
      };
      blocks.push({
        noCol: c,
        roomCol: findRel(['룸타입'], 1),
        buyerCol: findRel(['구매자명', '성명', '이름'], 2),
        issuedCol: findRel(['발행일'], 3),
        confirmedCol: findRel(['확정일'], 4),
        returnedCol: findRel(['회수일', '사용여부', '사용'], 5),
        bookingCol: findRel(['예약번호'], 6),
        guestCol: findRel(['고객명', '이용자', '투숙객'], 7),
        receiverCol: findRel(['수령자'], 8),
        checkerCol: findRel(['확인자'], 9),
        untilCol: findRel(['유효기간', '만료일'], -1),
        typeCol: findRel(['구분', '등급'], -1)
      });
    }
  }
  if (!blocks.length) {
    var f = voucherFields_(t);
    blocks.push({
      noCol: f.no, roomCol: -1, buyerCol: f.name, issuedCol: -1,
      confirmedCol: f.confirmed, returnedCol: f.used, bookingCol: f.bookingId, guestCol: -1, untilCol: f.until, typeCol: f.type
    });
  }

  for (var i = 0; i < t.rows.length; i++) {
    var row = t.rows[i];
    for (var b = 0; b < blocks.length; b++) {
      var bl = blocks[b];
      var no = str_(row[bl.noCol]);
      if (!no) continue;
      var confirmed = bl.confirmedCol >= 0 ? str_(row[bl.confirmedCol]) : '';
      var returned = bl.returnedCol >= 0 ? str_(row[bl.returnedCol]) : '';
      var bookingId = bl.bookingCol >= 0 ? str_(row[bl.bookingCol]) : '';
      var issued = bl.issuedCol >= 0 ? normIssuedDate_(row[bl.issuedCol]) : '';
      var explicitUntil = bl.untilCol >= 0 ? normIssuedDate_(row[bl.untilCol]) : '';
      var until = explicitUntil || (issued ? addYearsStr_(issued, 2) : '');
      var buyer = bl.buyerCol >= 0 ? str_(row[bl.buyerCol]) : '';
      var guest = bl.guestCol >= 0 ? str_(row[bl.guestCol]) : '';
      var roomType = bl.roomCol >= 0 ? str_(row[bl.roomCol]) : '';
      var vType = normVoucherType_(bl.typeCol >= 0 ? row[bl.typeCol] : '', no, bl.noCol);
      out.push({
        _row: i + t.headerRow + 2,
        _cols: bl,
        no: no,
        name: guest || buyer,
        buyer: buyer,
        phone: '',
        roomType: roomType,
        issued: issued,
        confirmed: confirmed,
        returned: returned,
        type: vType,
        typeRaw: vType,
        used: isUsed_(confirmed) || isUsed_(returned) || !!bookingId,
        bookingId: bookingId,
        until: until,
        memo: ''
      });
    }
  }
  return out;
}

function findVouchers_(nos) {
  var t = voucherTable_();
  var list = voucherObjects_(t);
  var found = [], bad = [];
  for (var i = 0; i < nos.length; i++) {
    var want = String(nos[i] || '').trim().toUpperCase();
    if (!want) continue;
    var hit = null;
    for (var j = 0; j < list.length; j++) {
      if (String(list[j].no).toUpperCase() === want) { hit = list[j]; break; }
    }
    if (!hit) { bad.push(want + ' — 등록되지 않은 바우처 번호입니다.'); continue; }
    if (hit.used) { bad.push(want + ' — 이미 사용된 바우처입니다.'); continue; }
    if (!hit.until) { bad.push(want + ' — 발행일(유효기간)이 등록되지 않은 미발행 바우처입니다.'); continue; }
    if (hit.until < today_()) { bad.push(want + ' — 유효기간이 지났습니다. (' + hit.until + '까지)'); continue; }
    found.push(hit);
  }
  return { found: found, bad: bad, table: t };
}

function couponTable_() {
  var ss = ssById_(CONFIG.VOUCHER_SHEET_ID);
  var sheet = sheetByGid_(ss, 1886827679) || ss.getSheetByName('쿠폰') || ss.getSheetByName(CONFIG.COUPON_TAB) || sheetByHints_(ss, ['쿠폰'], false);
  if (!sheet) return null;
  var t = readTable_(sheet, ['쿠폰번호', '쿠폰 번호']);
  t.ss = ss;
  return t;
}

function couponFields_(t) {
  return {
    no: col_(t, ['쿠폰번호', '쿠폰 번호'], 1),
    name: col_(t, ['수령자', '성명', '이름', '회원명', '소지자'], 5),
    type: col_(t, ['타입', '종류', '구분', '등급'], 2),
    used: col_(t, ['회수일', '사용여부', '사용'], -1),
    confirmed: col_(t, ['확정일', '예약확정일'], -1),
    until: col_(t, ['유효기간', '만료일'], -1)
  };
}

function couponObjects_(t) {
  var out = [];
  var blocks = [];
  for (var c = 0; c < t.headers.length; c++) {
    if (normKey_(t.headers[c]) === '쿠폰번호') {
      function findRel(names, defOff) {
        for (var off = 1; off <= 8; off++) {
          if (c + off >= t.headers.length) break;
          var key = normKey_(t.headers[c + off]);
          if (key === '쿠폰번호') break;
          for (var ni = 0; ni < names.length; ni++) {
            if (key.indexOf(normKey_(names[ni])) >= 0) return c + off;
          }
        }
        return defOff >= 0 && (c + defOff < t.headers.length) ? c + defOff : -1;
      }
      blocks.push({
        noCol: c,
        typeCol: findRel(['타입', '종류', '구분'], 1),
        issuedCol: findRel(['발행일'], 2),
        confirmedCol: findRel(['확정일', '예약확정일'], -1),
        returnedCol: findRel(['회수일', '사용여부', '사용'], 3),
        receiverCol: findRel(['수령자', '성명', '이름', '투숙객'], 4)
      });
    }
  }
  if (!blocks.length) {
    var f = couponFields_(t);
    blocks.push({ noCol: f.no, typeCol: f.type, issuedCol: -1, confirmedCol: f.confirmed, returnedCol: f.used, receiverCol: f.name });
  }
  for (var i = 0; i < t.rows.length; i++) {
    var row = t.rows[i];
    for (var b = 0; b < blocks.length; b++) {
      var bl = blocks[b];
      var no = str_(row[bl.noCol]);
      if (!no) continue;
      var issued = bl.issuedCol >= 0 ? normIssuedDate_(row[bl.issuedCol]) : '';
      var confirmedVal = bl.confirmedCol >= 0 ? str_(row[bl.confirmedCol]) : '';
      var returnedVal = bl.returnedCol >= 0 ? str_(row[bl.returnedCol]) : '';
      var isUsed = isUsed_(returnedVal) || isUsed_(confirmedVal);
      out.push({
        _row: i + t.headerRow + 2,
        _cols: bl,
        no: no,
        name: bl.receiverCol >= 0 ? str_(row[bl.receiverCol]) : '',
        type: bl.typeCol >= 0 ? str_(row[bl.typeCol]) : '',
        confirmed: confirmedVal,
        used: isUsed,
        until: issued ? addYearsStr_(issued, 2) : ''
      });
    }
  }
  return out;
}

/* ----------------------------- 예약 접수 시트 ----------------------------- */
var BOOKING_HEADERS = [
  '접수번호', '접수일시', '유형', '인증번호', '바우처', '바우처등급', '예약자', '연락처', '이메일',
  '투숙희망일', '박수', '체크아웃', '인원', '객실타입', '객실ID', '쿠폰사용', '쿠폰종류', '쿠폰번호',
  '뷰차지', '연휴추가금', '추가객실수', '추가객실타입', '요청사항', '개인정보동의', '상태', '관리자메모', '처리일시'
];

function bookingSheet_() {
  var ss = ssById_(CONFIG.BOOKING_SHEET_ID);
  var sheet = ss.getSheetByName(CONFIG.BOOKING_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.BOOKING_TAB);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, BOOKING_HEADERS.length).setValues([BOOKING_HEADERS]);
    sheet.getRange(1, 1, 1, BOOKING_HEADERS.length).setFontWeight('bold').setBackground('#f1e6d4');
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, BOOKING_HEADERS.length, 120);
  }
  return sheet;
}

function bookingCell_(b, key) {
  switch (key) {
    case '접수번호': return b.id;
    case '접수일시': return fmtDateTime_(b.createdAtIso || b.createdAt || nowIso_());
    case '유형': return b.type === 'voucher' ? '바우처' : '멤버십';
    case '인증번호': return b.credential;
    case '바우처': return (b.vouchers || []).join(', ');
    case '바우처등급': return (b.voucherTypes || []).join(', ');
    case '예약자': return b.name;
    case '연락처': return b.phone;
    case '이메일': return b.email;
    case '투숙희망일': return b.desiredDate;
    case '박수': return b.nights;
    case '체크아웃': return b.checkout;
    case '인원': return b.guests;
    case '객실타입': return b.roomName;
    case '객실ID': return b.roomId;
    case '쿠폰사용': return b.couponUsed ? 'Y' : 'N';
    case '쿠폰종류': return b.couponUsed ? (b.couponKind === 'junior' ? '주니어 스위트 업그레이드' : '객실 업그레이드') : '';
    case '쿠폰번호': return b.couponNo || '';
    case '뷰차지': return b.viewCharge || 0;
    case '연휴추가금': return b.holidaySurcharge || 0;
    case '추가객실수': return b.extraRooms || 0;
    case '추가객실타입': return b.extraRoomType || '';
    case '요청사항':
    case 'Remark':
      return b.requests || '';
    case '개인정보동의': return b.consent ? 'Y' : 'N';
    case '상태': return b.status || '접수대기';
    case '관리자메모': return b.memo || '';
    case '처리일시': return b.updatedAt || '';
    default: return '';
  }
}

function bookingFromRow_(row, map) {
  function v(name, fallbackIndex) {
    var idx = map[normKey_(name)];
    if (idx === undefined) idx = fallbackIndex;
    return idx === undefined || idx < 0 ? '' : row[idx];
  }
  var vouchers = str_(v('바우처', 4));
  var types = str_(v('바우처등급', 5));
  return {
    id: str_(v('접수번호', 0)),
    createdAt: fmtCell_(v('접수일시', 1)),
    type: str_(v('유형', 2)) === '바우처' ? 'voucher' : 'member',
    credential: str_(v('인증번호', 3)),
    vouchers: vouchers ? vouchers.split(',').map(function (s) { return s.trim(); }) : [],
    voucherTypes: types ? types.split(',').map(function (s) { return s.trim(); }) : [],
    name: str_(v('예약자', 6)),
    phone: str_(v('연락처', 7)),
    email: str_(v('이메일', 8)),
    desiredDate: fmtCell_(v('투숙희망일', 9)),
    nights: Number(v('박수', 10)) || 0,
    checkout: fmtCell_(v('체크아웃', 11)),
    guests: Number(v('인원', 12)) || 0,
    roomName: str_(v('객실타입', 13)),
    roomId: str_(v('객실ID', 14)),
    couponUsed: str_(v('쿠폰사용', 15)) === 'Y',
    couponNo: str_(v('쿠폰번호', 17)),
    viewCharge: Number(v('뷰차지', 18)) || 0,
    holidaySurcharge: Number(v('연휴추가금', 19)) || 0,
    extraRooms: Number(v('추가객실수', 20)) || 0,
    extraRoomType: str_(v('추가객실타입', 21)),
    requests: str_(v('요청사항', -1) || v('Remark', 22)),
    status: str_(v('상태', 24)) || '접수대기',
    memo: str_(v('관리자메모', 25))
  };
}

function bookingRows_(sheet) {
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return { map: {}, rows: [] };
  var headers = values[0];
  var map = {};
  for (var i = 0; i < headers.length; i++) map[normKey_(headers[i])] = i;
  var out = [];
  for (var r = 1; r < values.length; r++) {
    if (!str_(values[r][map[normKey_('접수번호')]])) continue;
    out.push({ rowIndex: r + 1, data: bookingFromRow_(values[r], map) });
  }
  return { map: map, rows: out };
}

/* ----------------------------- API: 검증 ----------------------------- */
function verifyMember_(p) {
  var no = str_(p.memberNo);
  var name = str_(p.name);
  var phone = str_(p.phone);
  if (!no || !name || digits_(phone).length < 9) {
    return fail_('회원번호·이름·연락처를 모두 입력해 주세요.', 'invalid_input');
  }
  var m26 = findMember_(no, name, phone, 2026);
  var m27 = null;
  try { m27 = findMember_(no, name, phone, 2027); } catch (e) {}
  var m = m26 || m27;
  if (!m) return fail_('입력하신 정보와 일치하는 회원을 찾을 수 없습니다.', 'not_found');
  var osTier = (m27 && m27.osTier === 'suite') || (m26 && m26.osTier === 'suite') ? 'suite' : 'deluxe';
  return ok_({
    kind: 'member', memberNo: m.no, name: m.name, phone: m.phone,
    roomOwned: m.roomOwned,
    osTier: osTier,
    usage: m26 ? m26.usage : m.usage,
    usageText: m26 ? usageText_(m26.usage, 2026) : '',
    usage2026: m26 ? m26.usage : null,
    usageText2026: m26 ? usageText_(m26.usage, 2026) : '',
    usage2027: m27 ? m27.usage : null,
    usageText2027: m27 ? usageText_(m27.usage, 2027) : '',
    rates: readOsRates_(),
    rooms: ALL_ROOM_IDS.slice()
  });
}

function voucherAllowedRooms_(v) {
  return ALL_ROOM_IDS.slice();
}

function verifyVouchers_(p) {
  var nos = p.voucherNos;
  if (typeof nos === 'string') nos = nos.split(',');
  nos = (nos || []).map(function (v) { return str_(v); }).filter(Boolean).slice(0, 3);
  if (!nos.length) return fail_('바우처 번호를 입력해 주세요.', 'empty');
  var res = findVouchers_(nos);
  if (res.bad.length) return fail_(res.bad.join(' / '), 'invalid_voucher');
  var allow = [];
  var out = res.found.map(function (v) {
    voucherAllowedRooms_(v).forEach(function (id) { if (allow.indexOf(id) < 0) allow.push(id); });
    return { no: v.no, ownerName: v.name, type: v.type, roomType: v.roomType || '', issued: v.issued || '', until: v.until || '' };
  });
  return ok_({ kind: 'voucher', vouchers: out, rooms: allow });
}

function verifyCoupon_(p) {
  var cno = str_(p.couponNo).toUpperCase();
  if (!/^CU[0-9]{7}$/.test(cno)) return fail_('쿠폰번호 형식을 확인해 주세요. (예: CU2600000)', 'format');
  var t = couponTable_();
  if (!t) {
    /* 쿠폰 탭이 없을 때: 안내된 단일 쿠폰번호만 허용 */
    if (cno === 'CU2600000') return ok_({ coupon: { no: cno, type: '주니어 스위트 업그레이드', until: '' } });
    return fail_('등록되지 않은 쿠폰번호입니다.', 'not_found');
  }
  var list = couponObjects_(t);
  var hit = null;
  for (var i = 0; i < list.length; i++) if (String(list[i].no).toUpperCase() === cno) { hit = list[i]; break; }
  if (!hit) return fail_('등록되지 않은 쿠폰번호입니다.', 'not_found');
  if (hit.used) return fail_('이미 사용된 쿠폰입니다.', 'used');
  if (!hit.until) return fail_('발행일(유효기간)이 등록되지 않은 미발행 쿠폰입니다.', 'unissued');
  if (hit.until < today_()) return fail_('유효기간이 지난 쿠폰입니다. (' + hit.until + '까지)', 'expired');
  if (hit.type.indexOf('업그레이드') < 0 && hit.type.indexOf('주니어') < 0) {
    return fail_('객실 업그레이드용 쿠폰만 사용할 수 있습니다. (입력된 쿠폰: ' + (hit.type || '기타') + ')', 'type');
  }
  return ok_({ coupon: { no: hit.no, type: hit.type, until: hit.until } });
}

/* ----------------------------- API: 예약 접수 ----------------------------- */
function createBooking_(p) {
  var name = str_(p.name), phone = str_(p.phone), email = str_(p.email);
  if (!name) return fail_('예약자 이름을 입력해 주세요.', 'invalid_input');
  if (digits_(phone).length < 9) return fail_('연락처를 정확히 입력해 주세요.', 'invalid_input');
  if (!p.consent) return fail_('개인정보 수집·이용 및 예약 이용에 동의해 주세요.', 'consent');

  var verified;
  var voucherList = null;
  if (p.type === 'voucher') {
    var nos = p.vouchers;
    if (typeof nos === 'string') nos = nos.split(',');
    nos = (nos || []).map(function (v) { return str_(v); }).filter(Boolean).slice(0, 3);
    var vr = verifyVouchers_({ voucherNos: nos });
    if (!vr.ok) return vr;
    verified = vr.data;
    voucherList = vr.data.vouchers;
  } else {
    var reqYear = p.desiredDate ? Number(String(p.desiredDate).slice(0, 4)) : 2026;
    var mr = findMember_(p.credential, name, phone, reqYear) || findMember_(p.credential, name, phone, reqYear >= 2027 ? 2026 : 2027);
    if (!mr) return fail_('입력하신 정보와 일치하는 회원을 찾을 수 없습니다.', 'not_found');
    verified = { kind: 'member', memberNo: mr.no, name: mr.name, phone: mr.phone, roomOwned: mr.roomOwned, usage: mr.usage };
  }

  var check = validateBooking_(p, verified);
  if (!check.ok) return check;

  if (p.couponUsed) {
    var cr = verifyCoupon_({ couponNo: p.couponNo, kind: check.junior ? 'junior' : 'upgrade' });
    if (!cr.ok) return cr;
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = bookingSheet_();
    var existing = {};
    bookingRows_(sheet).rows.forEach(function (r) { existing[String(r.data.id).toUpperCase()] = 1; });
    var newId = newReceipt_();
    for (var t = 0; t < 10 && existing[String(newId).toUpperCase()]; t++) newId = newReceipt_();
    var b = {
      id: newId,
      createdAt: nowIso_(),
      type: p.type === 'voucher' ? 'voucher' : 'member',
      credential: str_(p.credential || (voucherList && voucherList[0] && voucherList[0].no)),
      vouchers: voucherList ? voucherList.map(function (v) { return v.no; }) : [],
      voucherTypes: voucherList ? voucherList.map(function (v) { return v.type; }) : [],
      name: name, phone: phone, email: email,
      desiredDate: str_(p.desiredDate),
      nights: check.nights,
      checkout: addDays_(str_(p.desiredDate), check.nights),
      guests: Number(p.guests) || 2,
      roomId: p.roomId,
      roomName: roomById_(p.roomId) ? roomById_(p.roomId).name : p.roomId,
      couponUsed: !!p.couponUsed,
      couponKind: p.couponUsed ? (check.junior ? 'junior' : 'upgrade') : null,
      couponNo: p.couponUsed ? str_(p.couponNo).toUpperCase() : '',
      viewCharge: (p.couponUsed && p.roomId === 'juniorSuiteOcean') ? 30000 : 0,
      holidaySurcharge: check.surcharge || 0,
      extraRooms: Number(p.extraRooms) || 0,
      extraRoomType: p.extraRooms ? str_(p.extraRoomType) : '',
      extraRoomName: p.extraRooms && roomById_(p.extraRoomType) ? roomById_(p.extraRoomType).name : '',
      requests: str_(p.requests),
      consent: true,
      status: '접수대기',
      memo: '',
      policyLabel: check.policy ? check.policy.label : '',
      updatedAt: ''
    };
    var row = BOOKING_HEADERS.map(function (h) { return bookingCell_(b, h); });
    sheet.appendRow(row);

    /* 이메일 자동 발송 (공용메일 접수알림 + 고객 접수안내) */
    sendBookingEmails_(b);

    return ok_({ booking: publicBooking_(b) });
  } finally {
    lock.releaseLock();
  }
}

function publicBooking_(b) {
  return {
    id: b.id, createdAt: b.createdAt, type: b.type, credential: b.credential, vouchers: b.vouchers,
    voucherTypes: b.voucherTypes, email: b.email, name: b.name, phone: b.phone,
    desiredDate: b.desiredDate, nights: b.nights, checkout: b.checkout, guests: b.guests,
    roomId: b.roomId, roomName: b.roomName, couponUsed: b.couponUsed, couponKind: b.couponKind,
    couponNo: b.couponNo, viewCharge: b.viewCharge, holidaySurcharge: b.holidaySurcharge,
    policyLabel: b.policyLabel || '', extraRooms: b.extraRooms, extraRoomType: b.extraRoomType,
    extraRoomName: b.extraRoomName, requests: b.requests, status: b.status, memo: b.memo
  };
}

function newReceipt_() {
  var d = new Date();
  var ymd = Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyMMdd');
  return 'HW-' + ymd + '-' + String(Math.floor(1000 + Math.random() * 9000));
}

function addDays_(dateStr, n) {
  var parts = String(dateStr).split('-');
  var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  d.setDate(d.getDate() + Number(n));
  return Utilities.formatDate(d, CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

function validateBooking_(p, verified) {
  var allow = [], surcharge = 0;
  if (p.type === 'voucher') {
    if (!verified || !verified.vouchers || !verified.vouchers.length) return fail_('바우처 확인이 필요합니다.', 'invalid_voucher');
    verified.vouchers.forEach(function (v) {
      voucherAllowedRooms_(v).forEach(function (id) { if (allow.indexOf(id) < 0) allow.push(id); });
    });
  } else {
    if (!verified) return fail_('회원 확인이 필요합니다.', 'not_found');
    allow = ALL_ROOM_IDS.slice();
  }

  var rt = roomById_(p.roomId);
  if (!rt) return fail_('객실 타입을 선택해 주세요.', 'room');
  if (allow.indexOf(rt.id) < 0) return fail_('선택하신 조건에서는 이 객실을 신청할 수 없습니다.', 'room');

  var date = str_(p.desiredDate);
  if (!date) return fail_('투숙희망일을 선택해 주세요.', 'date');
  if (date < today_()) return fail_('지난 날짜로는 예약할 수 없습니다.', 'date');

  var policy = dayPolicy_(date);
  var nights = Number(p.nights) || 0;
  if (nights < 1) return fail_('희망 박수를 선택해 주세요.', 'nights');
  if (p.type === 'voucher') {
    if (nights > 3) return fail_('바우처 예약은 최대 3박까지 신청할 수 있습니다.', 'nights');
  } else if (nights > policy.maxNights) {
    return fail_(policy.label + ' 정책상 최대 ' + policy.maxNights + '박까지 예약할 수 있습니다. (' + policy.year + '년 기준)', 'nights');
  }
  if (p.type === 'member') {
    var m26q = findMember_(p.credential, str_(p.name), str_(p.phone), 2026);
    var m27q = null;
    try { m27q = findMember_(p.credential, str_(p.name), str_(p.phone), 2027); } catch (e) {}
    var qRes = checkMemberQuota_(m26q, m27q, date, nights);
    if (!qRes.ok) return fail_(qRes.error, 'quota_exceeded');
  }

  if (p.type === 'voucher') {
    for (var i = 0; i < verified.vouchers.length; i++) {
      var vv = verified.vouchers[i];
      if (vv.until && date > vv.until) {
        return fail_(vv.no + ' — 바우처 유효기간(' + vv.until + '까지) 내 날짜만 예약 가능합니다.', 'voucher_date');
      }
      var rule = voucherRule_(vv.type, date);
      if (!rule.ok) return fail_(vv.no + ' — ' + rule.reason, 'voucher_date');
      surcharge += rule.surchargePer;
    }
  }

  var guests = Number(p.guests) || 2;
  if (guests < 1 || guests > 4) return fail_('투숙 인원은 1~4인까지 선택할 수 있습니다.', 'guests');
  if (guests < rt.min || guests > rt.max) return fail_(rt.name + '은(는) ' + rt.min + '~' + rt.max + '인 객실입니다.', 'guests');

  var junior = rt.group === 'junior';
  if (p.couponUsed) {
    var cno = str_(p.couponNo).toUpperCase();
    if (!/^CU[0-9]{7}$/.test(cno)) return fail_('쿠폰번호를 정확히 입력해 주세요. (예: CU2600000)', 'coupon');
  }

  if (p.extraRooms) {
    var cnt = Number(p.extraRooms);
    if (cnt < 1 || cnt > 4) return fail_('추가 객실 수는 1~4실까지 선택할 수 있습니다.', 'extra');
    var ext = roomById_(p.extraRoomType);
    if (!ext) return fail_('추가 객실 타입을 선택해 주세요.', 'extra');
    if (allow.indexOf(ext.id) < 0) return fail_('추가 객실로 신청할 수 없는 타입입니다.', 'extra');
  }

  return { ok: true, nights: nights, junior: junior, allow: allow, policy: policy, surcharge: surcharge };
}

/* ----------------------------- API: 조회 / 관리자 ----------------------------- */
function lookup_(p) {
  var sheet = bookingSheet_();
  var all = bookingRows_(sheet).rows;
  var wantId = str_(p.bookingId).toUpperCase();
  var phone = digits_(p.phone);
  var name = normName_(p.name);
  var hit = [];
  all.forEach(function (r) {
    var b = r.data;
    if (wantId) {
      if (String(b.id).toUpperCase() !== wantId) return;
      if (phone && digits_(b.phone) !== phone) return;
      hit.push(b);
    } else if (name && normName_(b.name) === name && digits_(b.phone) === phone) {
      hit.push(b);
    }
  });
  if (!hit.length) return fail_('조회되는 예약 내역이 없습니다. 이름과 연락처를 확인해 주세요.', 'not_found');
  hit.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  return ok_({ bookings: hit });
}

function adminList_(p) {
  if (String(p.pin) !== String(CONFIG.ADMIN_PIN)) return fail_('관리자 비밀번호가 올바르지 않습니다.', 'pin');
  var sheet = bookingSheet_();
  var rows = bookingRows_(sheet).rows.map(function (r) { return r.data; });
  rows.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });

  var members = [];
  try {
    members = memberObjects_(memberTable_()).map(function (m) {
      return { no: m.no, name: m.name, phone: m.phone, roomOwned: m.roomOwned, memo: m.memo, usage: m.usage, usageText: usageText_(m.usage) };
    });
  } catch (e) { if (CONFIG.DEBUG) console.error(e); }

  var vouchers = [];
  try {
    vouchers = voucherObjects_(voucherTable_()).map(function (v) {
      return { no: v.no, name: v.name, phone: v.phone, type: v.type, used: v.used, until: v.until };
    });
  } catch (e2) { if (CONFIG.DEBUG) console.error(e2); }

  var coupons = [];
  try {
    var ct = couponTable_();
    if (ct) coupons = couponObjects_(ct).map(function (c) {
      return { no: c.no, name: c.name, type: c.type, used: c.used, until: c.until };
    });
  } catch (e3) { if (CONFIG.DEBUG) console.error(e3); }

  return ok_({ bookings: rows, members: members, vouchers: vouchers, coupons: coupons });
}

function adminUpdate_(p) {
  if (String(p.pin) !== String(CONFIG.ADMIN_PIN)) return fail_('관리자 비밀번호가 올바르지 않습니다.', 'pin');
  var id = str_(p.id).toUpperCase();
  if (!id) return fail_('예약 접수번호가 필요합니다.', 'invalid_input');
  var status = str_(p.status);
  var allowed = ['접수대기', '예약확정', '취소', '반려'];
  if (status && allowed.indexOf(status) < 0) return fail_('변경할 수 없는 상태입니다.', 'invalid_status');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = bookingSheet_();
    var parsed = bookingRows_(sheet);
    var target = null;
    for (var i = 0; i < parsed.rows.length; i++) {
      if (String(parsed.rows[i].data.id).toUpperCase() === id) { target = parsed.rows[i]; break; }
    }
    if (!target) return fail_('해당 예약을 찾을 수 없습니다.', 'not_found');

    var map = parsed.map;
    function setCell(name, value) {
      var idx = map[normKey_(name)];
      if (idx === undefined) return;
      sheet.getRange(target.rowIndex, idx + 1).setValue(value);
    }
    if (status) setCell('상태', status);
    if (typeof p.memo === 'string') setCell('관리자메모', p.memo);
    setCell('처리일시', fmtDateTime_(new Date()));

    var booking = target.data;
    var prevStatus = booking.status;
    booking.status = status || booking.status;
    booking.memo = typeof p.memo === 'string' ? p.memo : booking.memo;
    booking.updatedAt = fmtDateTime_(new Date());

    if (booking.status === '예약확정' && prevStatus !== '예약확정') {
      markUsed_(booking);
      sendCustomerStatusEmail_(booking, '확정');
    } else if (booking.status === '예약확정' && prevStatus === '예약확정' && typeof p.memo === 'string') {
      syncVoucherResNo_(booking);
    } else if ((booking.status === '취소' || booking.status === '반려') && prevStatus !== booking.status) {
      if (prevStatus === '예약확정') unmarkUsed_(booking);
      sendCustomerStatusEmail_(booking, '취소');
    }
    return ok_({ booking: booking });
  } finally {
    lock.releaseLock();
  }
}

function actualGuestName_(b) {
  var req = str_(b && b.requests);
  var m = req.match(/\[실제 투숙자:\s*([^/\]]+)/);
  if (m && m[1] && m[1].trim()) return m[1].trim();
  return str_(b && b.name);
}

function extractHotelResNo_(memo) {
  var s = str_(memo);
  if (!s) return '';
  var m = s.match(/\d{6,}/);
  if (m) return m[0];
  return s.length <= 20 ? s : '';
}

function syncVoucherResNo_(b) {
  try {
    if (b.type !== 'voucher' || !b.vouchers || !b.vouchers.length) return;
    var resNo = extractHotelResNo_(b.memo);
    var vt = voucherTable_();
    var list = voucherObjects_(vt);
    for (var i = 0; i < b.vouchers.length; i++) {
      var want = String(b.vouchers[i]).toUpperCase();
      for (var j = 0; j < list.length; j++) {
        if (String(list[j].no).toUpperCase() !== want) continue;
        var cols = list[j]._cols;
        if (cols.confirmedCol >= 0) vt.sheet.getRange(list[j]._row, cols.confirmedCol + 1).setValue(today_());
        if (cols.confirmedCol >= 0 && cols.returnedCol >= 0) {
          var retVal = fmtCell_(vt.sheet.getRange(list[j]._row, cols.returnedCol + 1).getValue());
          if (retVal === today_()) vt.sheet.getRange(list[j]._row, cols.returnedCol + 1).setValue('');
        }
        if (cols.bookingCol >= 0) {
          if (resNo) vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).setValue(resNo);
          else {
            var curB = fmtCell_(vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).getValue());
            if (/^HW-/i.test(curB)) vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).setValue('');
          }
        }
      }
    }
  } catch (e) { if (CONFIG.DEBUG) console.error(e); }
}

/** 예약 확정 시 바우처/쿠폰/오너쉽 회원관리 대장 사용 처리 */
function markUsed_(b) {
  try {
    if (b.type === 'member' && b.credential && b.desiredDate) {
      var nights = Math.max(1, Number(b.nights) || 1);
      var targetNo = String(b.credential).trim().toUpperCase();
      var cache = {};
      for (var ni = 0; ni < nights; ni++) {
        var stayDate = addDays_(str_(b.desiredDate), ni);
        var y = Number(String(stayDate).slice(0, 4)) >= 2027 ? 2027 : 2026;
        if (!cache[y]) {
          var mt = memberTable_(y);
          var mf = memberFields_(mt);
          var mlist = memberObjects_(mt);
          var mRow = null;
          for (var mi = 0; mi < mlist.length; mi++) {
            if (String(mlist[mi].no).trim().toUpperCase() === targetNo) { mRow = mlist[mi]; break; }
          }
          cache[y] = { mt: mt, mf: mf, mRow: mRow };
        }
        var c = cache[y];
        if (!c.mRow || c.mf.usage < 0) continue;
        var pol = dayPolicy_(stayDate);
        var slots = y >= 2027
          ? { weekday: [0, 1, 2, 3, 4], holiday: [5, 6, 7, 8, 9], peak: [10, 11, 12, 13, 14] }
          : { weekday: [0, 1], holiday: [2, 3], peak: [4] };
        var idxs = slots[pol.key] || [];
        for (var si = 0; si < idxs.length; si++) {
          var cell = c.mt.sheet.getRange(c.mRow._row, c.mf.usage + idxs[si] + 1);
          if (!fmtCell_(cell.getValue())) {
            cell.setValue(stayDate);
            break;
          }
        }
      }
    }
    if (b.type === 'voucher' && b.vouchers && b.vouchers.length) {
      var vt = voucherTable_();
      var list = voucherObjects_(vt);
      var guestName = actualGuestName_(b);
      var hotelResNo = extractHotelResNo_(b.memo);
      for (var i = 0; i < b.vouchers.length; i++) {
        var want = String(b.vouchers[i]).toUpperCase();
        for (var j = 0; j < list.length; j++) {
          if (String(list[j].no).toUpperCase() !== want) continue;
          var cols = list[j]._cols;
          if (cols.confirmedCol >= 0) vt.sheet.getRange(list[j]._row, cols.confirmedCol + 1).setValue(today_());
          else if (cols.returnedCol >= 0) vt.sheet.getRange(list[j]._row, cols.returnedCol + 1).setValue(today_());
          if (cols.confirmedCol >= 0 && cols.returnedCol >= 0) {
            var retVal = fmtCell_(vt.sheet.getRange(list[j]._row, cols.returnedCol + 1).getValue());
            if (retVal === today_()) vt.sheet.getRange(list[j]._row, cols.returnedCol + 1).setValue('');
          }
          if (cols.bookingCol >= 0) {
            if (hotelResNo) vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).setValue(hotelResNo);
            else {
              var curB = fmtCell_(vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).getValue());
              if (/^HW-/i.test(curB)) vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).setValue('');
            }
          }
          if (cols.guestCol >= 0 && guestName) vt.sheet.getRange(list[j]._row, cols.guestCol + 1).setValue(guestName);
        }
      }
    }
    if (b.couponUsed && b.couponNo) {
      var ct = couponTable_();
      if (ct) {
        var cl = couponObjects_(ct);
        var cGuest = actualGuestName_(b);
        for (var k = 0; k < cl.length; k++) {
          if (String(cl[k].no).toUpperCase() !== String(b.couponNo).toUpperCase()) continue;
          var ccols = cl[k]._cols;
          if (ccols.confirmedCol >= 0) ct.sheet.getRange(cl[k]._row, ccols.confirmedCol + 1).setValue(today_());
          else if (ccols.returnedCol >= 0) ct.sheet.getRange(cl[k]._row, ccols.returnedCol + 1).setValue(today_());
          if (ccols.receiverCol >= 0 && cGuest) ct.sheet.getRange(cl[k]._row, ccols.receiverCol + 1).setValue(cGuest);
        }
      }
    }
  } catch (e) {
    if (CONFIG.DEBUG) console.error(e);
  }
}

/** 확정 취소/반려 시 바우처/오너쉽 회원관리 대장 원복 */
function unmarkUsed_(b) {
  try {
    if (b.type === 'member' && b.credential && b.desiredDate) {
      var nights = Math.max(1, Number(b.nights) || 1);
      var targetNo = String(b.credential).trim().toUpperCase();
      var byYear = {};
      for (var ni = 0; ni < nights; ni++) {
        var stayDate = addDays_(str_(b.desiredDate), ni);
        var y = Number(String(stayDate).slice(0, 4)) >= 2027 ? 2027 : 2026;
        if (!byYear[y]) byYear[y] = [];
        byYear[y].push(stayDate);
      }
      Object.keys(byYear).forEach(function (yk) {
        var y = Number(yk);
        var mt = memberTable_(y);
        var mf = memberFields_(mt);
        if (mf.usage < 0) return;
        var mlist = memberObjects_(mt);
        var mRow = null;
        for (var mi = 0; mi < mlist.length; mi++) {
          if (String(mlist[mi].no).trim().toUpperCase() === targetNo) { mRow = mlist[mi]; break; }
        }
        if (!mRow) return;
        var totalCols = y >= 2027 ? 15 : 5;
        var datesToClear = byYear[yk].slice();
        for (var ci = 0; ci < totalCols && datesToClear.length; ci++) {
          var cell = mt.sheet.getRange(mRow._row, mf.usage + ci + 1);
          var val = fmtCell_(cell.getValue());
          var hitIdx = datesToClear.indexOf(val);
          if (hitIdx >= 0) {
            cell.setValue('');
            datesToClear.splice(hitIdx, 1);
          }
        }
      });
    }
    if (b.type === 'voucher' && b.vouchers && b.vouchers.length) {
      var vt = voucherTable_();
      var list = voucherObjects_(vt);
      for (var i = 0; i < b.vouchers.length; i++) {
        var want = String(b.vouchers[i]).toUpperCase();
        for (var j = 0; j < list.length; j++) {
          if (String(list[j].no).toUpperCase() !== want) continue;
          var cols = list[j]._cols;
          if (cols.confirmedCol >= 0) vt.sheet.getRange(list[j]._row, cols.confirmedCol + 1).setValue('');
          if (cols.bookingCol >= 0) vt.sheet.getRange(list[j]._row, cols.bookingCol + 1).setValue('');
          if (cols.guestCol >= 0) vt.sheet.getRange(list[j]._row, cols.guestCol + 1).setValue('');
        }
      }
    }
    if (b.couponUsed && b.couponNo) {
      var ct2 = couponTable_();
      if (ct2) {
        var cl2 = couponObjects_(ct2);
        for (var k2 = 0; k2 < cl2.length; k2++) {
          if (String(cl2[k2].no).toUpperCase() !== String(b.couponNo).toUpperCase()) continue;
          var ccols2 = cl2[k2]._cols;
          if (ccols2.confirmedCol >= 0) ct2.sheet.getRange(cl2[k2]._row, ccols2.confirmedCol + 1).setValue('');
          else if (ccols2.returnedCol >= 0) ct2.sheet.getRange(cl2[k2]._row, ccols2.returnedCol + 1).setValue('');
          if (ccols2.receiverCol >= 0) ct2.sheet.getRange(cl2[k2]._row, ccols2.receiverCol + 1).setValue('');
        }
      }
    }
  } catch (e) {
    if (CONFIG.DEBUG) console.error(e);
  }
}

/* ----------------------------- 운영 도우미 ----------------------------- */
/** 예약 탭과 쿠폰 탭을 준비합니다. 편집기에서 직접 실행하세요. */
function setup() {
  var sheet = bookingSheet_();
  var log = ['예약 탭: ' + sheet.getName() + ' (' + sheet.getParent().getUrl() + ')'];
  var ct = couponTable_();
  log.push('쿠폰 탭: ' + (ct ? ct.sheet.getName() : '미확인'));
  log.push('회원 탭(2026): ' + memberTable_(2026).sheet.getName());
  log.push('회원 탭(2027): ' + memberTable_(2027).sheet.getName());
  log.push('바우처 탭: ' + voucherTable_().sheet.getName());
  Logger.log(log.join('\n'));
  return log.join('\n');
}

/** 시트·헤더 인식 결과를 로그로 확인합니다. (배포 후 문제 진단용) */
function diagnose() {
  var out = [];
  function dump(label, t, fields) {
    out.push('■ ' + label + ' — 탭: ' + t.sheet.getName() + ' · 헤더행: ' + (t.headerRow + 1));
    out.push('   헤더: ' + t.headers.map(function (h) { return str_(h); }).filter(Boolean).join(' | '));
    out.push('   데이터 행 수: ' + t.rows.length);
    if (fields) out.push('   인식된 컬럼: ' + JSON.stringify(fields));
  }
  try {
    var mt = memberTable_();
    dump('회원관리', mt, memberFields_(mt));
    var m = memberObjects_(mt);
    out.push('   회원 예시: ' + (m[0] ? JSON.stringify({ no: m[0].no, name: m[0].name, phone: m[0].phone, room: m[0].roomOwned }) : '없음'));
  } catch (e) { out.push('■ 회원관리 오류: ' + e.message); }
  try {
    var vt = voucherTable_();
    dump('바우처', vt, voucherFields_(vt));
    var v = voucherObjects_(vt);
    out.push('   바우처 예시: ' + (v[0] ? JSON.stringify({ no: v[0].no, type: v[0].type, used: v[0].used }) : '없음'));
  } catch (e2) { out.push('■ 바우처 오류: ' + e2.message); }
  try {
    var ct = couponTable_();
    if (ct) { dump('쿠폰', ct, couponFields_(ct)); } else { out.push('■ 쿠폰 탭 없음 → CU2600000 단일 쿠폰으로 동작'); }
  } catch (e3) { out.push('■ 쿠폰 오류: ' + e3.message); }
  try {
    var bs = bookingSheet_();
    var values = bs.getDataRange().getValues();
    out.push('■ 예약 탭: ' + bs.getName() + ' · 행 수: ' + values.length);
    out.push('   헤더: ' + (values[0] || []).join(' | '));
  } catch (e4) { out.push('■ 예약 탭 오류: ' + e4.message); }
  Logger.log(out.join('\n'));
  return out.join('\n');
}

/* ----------------------------- 이메일 자동 발송 ----------------------------- */
function escHtml_(s) {
  if (s == null) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function emailShellHtml_(title, bodyHtml) {
  return '<div style="background:#f6f3ec;padding:28px 14px;font-family:-apple-system,BlinkMacSystemFont,\'Apple SD Gothic Neo\',\'Pretendard\',sans-serif;">' +
    '<div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e3dccf;">' +
    '<div style="background:#0d0e11;padding:24px 28px;border-bottom:3px solid #b2925f;">' +
    '<div style="font-size:11px;letter-spacing:2px;color:#d8bd93;font-weight:bold;">HOTEL WITHUS · JEONGDONGJIN</div>' +
    '<div style="font-size:20px;color:#ffffff;font-weight:bold;margin-top:6px;">' + escHtml_(title) + '</div>' +
    '</div>' +
    '<div style="padding:28px;color:#14161a;">' + bodyHtml + '</div>' +
    '<div style="background:#faf8f3;padding:16px 28px;border-top:1px solid #e3dccf;font-size:12px;color:#878d96;text-align:center;">' +
    '호텔위더스 정동진 · 예약센터 문의 ' + escHtml_(CONFIG.HOTEL_PHONE) + ' · <a href="' + CONFIG.SITE_URL + '" style="color:#8a6d43;text-decoration:none;">' + CONFIG.SITE_URL + '</a>' +
    '</div></div></div>';
}

function bookingDetailTableHtml_(b) {
  var rows = [
    ['접수번호', '<b>' + escHtml_(b.id) + '</b>'],
    ['예약자', escHtml_(b.name) + ' (' + escHtml_(b.phone) + ')'],
    ['예약 유형', b.type === 'voucher' ? '숙박 바우처 (' + escHtml_((b.vouchers && b.vouchers.length) ? b.vouchers.join(', ') : b.credential) + ')' : '멤버십 회원 (' + escHtml_(b.credential) + ')'],
    ['투숙 일정', escHtml_(b.desiredDate) + ' ~ ' + escHtml_(b.checkout) + ' (' + b.nights + '박)'],
    ['객실 타입', escHtml_(b.roomName)],
    ['투숙 인원', b.guests + '인']
  ];
  if (b.couponUsed) rows.push(['업그레이드 쿠폰', escHtml_(b.couponNo || '사용') + (b.viewCharge ? ' (뷰차지 ' + Number(b.viewCharge).toLocaleString('ko-KR') + '원)' : '')]);
  if (b.holidaySurcharge) rows.push(['연휴 추가금', Number(b.holidaySurcharge).toLocaleString('ko-KR') + '원']);
  if (b.extraRooms) rows.push(['추가 객실', b.extraRooms + '실 · ' + escHtml_(b.extraRoomName || b.extraRoomType)]);
  if (b.requests) rows.push(['요청/안내사항', escHtml_(b.requests).replace(/\n/g, '<br>')]);
  return '<table style="width:100%;border-collapse:collapse;font-size:13px;border-top:2px solid #b2925f;">' +
    rows.map(function (r) {
      return '<tr><th style="width:120px;text-align:left;padding:10px 12px;background:#faf8f3;border-bottom:1px solid #e3dccf;color:#4c525a;font-weight:600;">' + r[0] + '</th>' +
        '<td style="padding:10px 12px;border-bottom:1px solid #e3dccf;color:#14161a;">' + r[1] + '</td></tr>';
    }).join('') + '</table>';
}

function sendBookingEmails_(b) {
  try {
    if (CONFIG.NOTIFY_EMAIL) {
      MailApp.sendEmail({
        to: CONFIG.NOTIFY_EMAIL,
        subject: '[신규 예약] ' + b.name + ' 님 (' + b.roomName + ' · ' + b.nights + '박) - ' + b.id,
        htmlBody: emailShellHtml_('신규 예약 접수 알림',
          '<p style="margin:0 0 16px;font-size:14px;color:#333;line-height:1.6;">홈페이지에서 새로운 예약 신청이 접수되었습니다. 관리자 페이지에서 확인 후 확정 처리해 주세요.</p>' +
          bookingDetailTableHtml_(b) +
          '<div style="margin-top:22px;text-align:center;">' +
          '<a href="' + CONFIG.SITE_URL + '/admin.html" style="display:inline-block;padding:11px 24px;background:#b2925f;color:#ffffff;text-decoration:none;font-weight:bold;border-radius:6px;font-size:14px;">관리자 페이지 바로가기</a>' +
          '</div>'
        ),
        name: CONFIG.HOTEL_NAME
      });
    }
  } catch (e1) { if (CONFIG.DEBUG) console.error(e1); }

  try {
    if (b.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) {
      MailApp.sendEmail({
        to: b.email,
        subject: '[호텔위더스 정동진] 예약 신청이 접수되었습니다 (' + b.id + ')',
        htmlBody: emailShellHtml_('객실 예약 접수 안내',
          '<p style="margin:0 0 12px;font-size:15px;color:#333;">안녕하세요, <b>' + escHtml_(b.name) + '</b> 고객님.</p>' +
          '<p style="margin:0 0 18px;font-size:14px;color:#555;line-height:1.6;">고객님의 객실 예약 신청이 정상 접수되었습니다. 담당자 확인 후 예약 확정 여부를 안내해 드립니다.</p>' +
          bookingDetailTableHtml_(b) +
          '<p style="margin:18px 0 0;font-size:13px;color:#666;line-height:1.6;">· 예약 현황은 <a href="' + CONFIG.SITE_URL + '" style="color:#8a6d43;">호텔위더스 예약센터</a>의 [예약 현황 조회]에서 접수번호(<b>' + escHtml_(b.id) + '</b>)로 확인하실 수 있습니다.</p>'
        ),
        name: CONFIG.HOTEL_NAME
      });
    }
  } catch (e2) { if (CONFIG.DEBUG) console.error(e2); }
}

function sendCustomerStatusEmail_(b, statusKind) {
  if (!b.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) return;
  try {
    if (statusKind === '확정') {
      MailApp.sendEmail({
        to: b.email,
        subject: '[호텔위더스 정동진] 예약이 확정되었습니다 (' + b.id + ')',
        htmlBody: emailShellHtml_('객실 예약 확정 안내',
          '<p style="margin:0 0 12px;font-size:15px;color:#333;">안녕하세요, <b>' + escHtml_(b.name) + '</b> 고객님.</p>' +
          '<p style="margin:0 0 18px;font-size:14px;color:#2c6a4d;font-weight:bold;">신청하신 객실 예약이 최종 확정되었습니다.</p>' +
          bookingDetailTableHtml_(b) +
          '<div style="margin-top:18px;padding:14px 16px;background:#faf8f3;border-radius:8px;font-size:13px;color:#444;line-height:1.7;">' +
          '<b style="color:#8a6d43;">[이용 안내]</b><br>' +
          '· 체크인 15:00 / 체크아웃 11:00<br>' +
          (b.type === 'voucher' ? '· 지류 바우처 소지 시 체크인 당일 프런트에 실물 제출이 필요합니다. 바우쳐 미지참시 정상요금이 적용됩니다.<br>' : '') +
          '· 문의 전화: ' + escHtml_(CONFIG.HOTEL_PHONE) + '</div>'
        ),
        name: CONFIG.HOTEL_NAME
      });
    } else if (statusKind === '취소') {
      var memoBox = b.memo ? '<div style="margin:0 0 16px;padding:12px 14px;background:#fef2f2;border-left:4px solid #dc2626;color:#991b1b;font-size:13px;"><b>안내 사유:</b> ' + escHtml_(b.memo) + '</div>' : '';
      MailApp.sendEmail({
        to: b.email,
        subject: '[호텔위더스 정동진] 예약이 취소되었습니다 (' + b.id + ')',
        htmlBody: emailShellHtml_('객실 예약 취소 안내',
          '<p style="margin:0 0 12px;font-size:15px;color:#333;">안녕하세요, <b>' + escHtml_(b.name) + '</b> 고객님.</p>' +
          '<p style="margin:0 0 16px;font-size:14px;color:#555;">요청하신 예약(<b>' + escHtml_(b.id) + '</b>)이 취소 처리되었습니다.</p>' +
          memoBox + bookingDetailTableHtml_(b)
        ),
        name: CONFIG.HOTEL_NAME
      });
    }
  } catch (e) { if (CONFIG.DEBUG) console.error(e); }
}

/** 브라우저/에디터에서 메일 발송 권한 및 실제 발송 테스트 */
function testEmail() {
  var quota = MailApp.getRemainingDailyQuota();
  Logger.log('남은 일일 메일 발송 한도: ' + quota);
  MailApp.sendEmail({
    to: CONFIG.NOTIFY_EMAIL,
    subject: '[호텔위더스 정동진] 메일 발송 테스트 (' + nowIso_() + ')',
    htmlBody: '<p>구글 Apps Script 메일 발송이 정상 작동하고 있습니다.<br>남은 일일 한도: ' + quota + '통</p>',
    name: CONFIG.HOTEL_NAME
  });
  Logger.log('발송 완료: ' + CONFIG.NOTIFY_EMAIL);
}

function testEmailApi_(p) {
  if (String(p.pin || '') !== CONFIG.ADMIN_PIN) return fail_('PIN이 올바르지 않습니다.', 'auth');
  try {
    var quota = MailApp.getRemainingDailyQuota();
    MailApp.sendEmail({
      to: CONFIG.NOTIFY_EMAIL,
      subject: '[호텔위더스 정동진] 웹앱 메일 발송 테스트 (' + nowIso_() + ')',
      htmlBody: '<p>웹앱에서 메일 발송이 정상 작동하고 있습니다.<br>남은 일일 한도: ' + quota + '통</p>',
      name: CONFIG.HOTEL_NAME
    });
    return ok_({ sentTo: CONFIG.NOTIFY_EMAIL, remainingQuota: quota });
  } catch (err) {
    return fail_('메일 발송 실패: ' + (err && err.message ? err.message : err), 'mail_error');
  }
}

/** 브라우저에서 바로 확인할 수 있는 상태 점검 */
function test() {
  var res = [];
  res.push('ping: ' + JSON.stringify(route_('ping', {})));
  try {
    res.push('mailQuota: ' + MailApp.getRemainingDailyQuota());
  } catch (em) { res.push('mail error: ' + em.message); }
  try {
    var mt = memberTable_();
    res.push('member tab: ' + mt.sheet.getName() + ' / rows ' + mt.rows.length);
  } catch (e) { res.push('member error: ' + e.message); }
  try {
    var vt = voucherTable_();
    res.push('voucher tab: ' + vt.sheet.getName() + ' / rows ' + vt.rows.length);
  } catch (e2) { res.push('voucher error: ' + e2.message); }
  Logger.log(res.join('\n'));
  return res.join('\n');
}

/** 체크아웃 후 1개월이 지난 예약을 시트(Bookings)에서 자동 삭제 (트리거 연동용) */
function cleanupExpiredBookings() {
  var sheet = bookingSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var coIdx = headers.indexOf('체크아웃');
  if (coIdx < 0) return 0;

  var cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 1);
  var cutoffStr = Utilities.formatDate(cutoff, CONFIG.TIMEZONE, 'yyyy-MM-dd');

  var vals = sheet.getRange(2, coIdx + 1, lastRow - 1, 1).getValues();
  var deleted = 0;
  for (var i = vals.length - 1; i >= 0; i--) {
    var raw = vals[i][0];
    var coStr = '';
    if (raw instanceof Date && !isNaN(raw.getTime())) {
      coStr = Utilities.formatDate(raw, CONFIG.TIMEZONE, 'yyyy-MM-dd');
    } else if (raw) {
      coStr = String(raw).trim().slice(0, 10);
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(coStr) && coStr < cutoffStr) {
      sheet.deleteRow(i + 2);
      deleted++;
    }
  }
  Logger.log('체크아웃 1개월 경과 예약 삭제 완료: ' + deleted + '건 (기준일: ' + cutoffStr + ')');
  return deleted;
}

/** 테스트용 예약 내역 전체 초기화 (2행 이하 전체 데이터 삭제) */
function clearAllBookings() {
  var sheet = bookingSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.deleteRows(2, lastRow - 1);
    Logger.log('예약 내역 ' + (lastRow - 1) + '건 삭제 완료');
  } else {
    Logger.log('삭제할 내역이 없습니다.');
  }
}

function adminDelete_(p) {
  if (String(p.pin || '') !== CONFIG.ADMIN_PIN) return fail_('PIN이 올바르지 않습니다.', 'auth');
  if (String(p.deletePin || '') !== String(CONFIG.DELETE_PIN || CONFIG.ADMIN_PIN)) return fail_('삭제 비밀번호가 올바르지 않습니다.', 'auth');
  var id = str_(p.id);
  if (!id) return fail_('접수번호가 필요합니다.', 'bad_id');
  var sheet = bookingSheet_();
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return fail_('예약을 찾지 못했습니다.', 'not_found');
  var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === id) {
      sheet.deleteRow(i + 2);
      return ok_({ deleted: id });
    }
  }
  return fail_('예약을 찾지 못했습니다.', 'not_found');
}

function adminClearAll_(p) {
  if (String(p.pin || '') !== CONFIG.ADMIN_PIN) return fail_('PIN이 올바르지 않습니다.', 'auth');
  var sheet = bookingSheet_();
  var lastRow = sheet.getLastRow();
  var count = lastRow > 1 ? lastRow - 1 : 0;
  if (count > 0) sheet.deleteRows(2, count);
  return ok_({ cleared: count });
}
