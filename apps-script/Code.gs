/**
 * YardTH report store.
 * One Google Sheet backs both driver quick reports and staff paste reports.
 *
 * Paste this file into the Apps Script project bound to the existing
 * spreadsheet, then deploy a new version of the SAME web app (see README).
 * There is no staff passphrase. The staff form on the website is open.
 *
 * Old rows stay where they are. New columns are added at the end only
 * when they are missing: details, source, raw.
 */

var REPORT_HEADERS = ['id', 't', 'category', 'zone', 'facility', 'status', 'wait', 'note', 'details', 'source', 'raw'];
var HEADER_ALIASES = {
  'timestamp': 't', 'time': 't', 'เวลา': 't',
  'โซน': 'zone', 'สถานะ': 'status', 'หมายเหตุ': 'note',
  'หมวด': 'category', 'จุด': 'facility', 'รอ': 'wait',
  'รายละเอียด': 'details', 'แหล่ง': 'source', 'ข้อความเดิม': 'raw'
};
var PORT_ZONE = /^[A-D][0-5]$/;
var ZONE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,40}$/;
var STATUSES = { clear: true, busy: true, jam: true, unknown: true };
var MAX_NOTE = 500;
var MAX_RAW = 20000;
var MAX_DETAILS = 20000;
var MAX_BATCH = 40;

function doGet(e) {
  e = e || { parameter: {} };
  var action = String((e.parameter && e.parameter.action) || 'list');
  var callback = String((e.parameter && e.parameter.callback) || '');
  var body;
  try {
    if (action === 'list') body = listPayload_(e.parameter || {});
    else body = { ok: false, error: 'ไม่รู้จักคำสั่ง' };
  } catch (err) {
    body = { ok: false, error: String(err && err.message || err) };
  }
  return jsonOut_(body, callback);
}

function doPost(e) {
  var body;
  try {
    var payload = readPayload_(e);
    if (!payload) body = { ok: false, error: 'ไม่มีข้อมูลรายงาน' };
    else if (payload.action === 'reports') body = saveReports_(payload.reports);
    else body = saveReports_([payload.report || payload]);
  } catch (err) {
    body = { ok: false, error: String(err && err.message || err) };
  }
  return jsonOut_(body, '');
}

function listPayload_(params) {
  var since = Number(params.since);
  if (!isFinite(since)) since = Date.now() - 36 * 60 * 60 * 1000;
  var reports = readReports_().filter(function (row) { return row && row.t >= since; });
  return { ok: true, reports: reports, locations: readLocations_() };
}

function saveReports_(list) {
  if (!Array.isArray(list) || !list.length) return { ok: false, error: 'ไม่มีรายงานให้บันทึก' };
  if (list.length > MAX_BATCH) return { ok: false, error: 'ส่งได้ครั้งละไม่เกิน ' + MAX_BATCH + ' จุด' };
  var clean = [];
  for (var i = 0; i < list.length; i++) {
    var checked = validateReport_(list[i]);
    if (!checked.ok) return { ok: false, error: checked.error, index: i };
    clean.push(checked.report);
  }
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'ระบบไม่ว่าง ลองใหม่อีกครั้ง' };
  try {
    var sheet = reportSheet_();
    var header = ensureHeaders_(sheet);
    var index = headerIndex_(header);
    var existing = existingIds_(sheet, index.id);
    var written = 0;
    clean.forEach(function (report) {
      if (existing[report.id]) return;
      var row = header.map(function () { return ''; });
      put_(row, index, 'id', report.id);
      put_(row, index, 't', report.t);
      put_(row, index, 'category', report.category);
      put_(row, index, 'zone', report.zone);
      put_(row, index, 'facility', report.facility);
      put_(row, index, 'status', report.status);
      put_(row, index, 'wait', report.wait == null ? '' : report.wait);
      put_(row, index, 'note', report.note);
      put_(row, index, 'details', report.details);
      put_(row, index, 'source', report.source);
      put_(row, index, 'raw', report.raw);
      sheet.appendRow(row);
      existing[report.id] = true;
      written++;
    });
    return { ok: true, saved: written };
  } finally {
    lock.releaseLock();
  }
}

function validateReport_(input) {
  if (!input || typeof input !== 'object') return { ok: false, error: 'รายงานไม่ถูกต้อง' };
  var source = input.source == null || input.source === '' ? 'driver' : String(input.source);
  if (source !== 'driver' && source !== 'staff') return { ok: false, error: 'แหล่งรายงานต้องเป็น driver หรือ staff' };
  var zone = String(input.zone || '').trim();
  if (!ZONE_ID.test(zone)) return { ok: false, error: 'รหัสจุดไม่ถูกต้อง' };
  var status = String(input.status || '').trim();
  if (!STATUSES[status]) return { ok: false, error: 'สถานะไม่ถูกต้อง' };
  if (status === 'unknown' && source !== 'staff') return { ok: false, error: 'คนขับต้องเลือกสถานะ' };
  var category = input.category === 'icd' || input.category === 'port' ? input.category : (PORT_ZONE.test(zone) ? 'port' : 'icd');
  if (category === 'port' && !PORT_ZONE.test(zone)) return { ok: false, error: 'โซนท่าเรือไม่ถูกต้อง' };
  var t = Number(input.t);
  if (!isFinite(t)) t = Date.now();
  var skew = Date.now() - t;
  if (skew > 30 * 24 * 60 * 60 * 1000 || skew < -24 * 60 * 60 * 1000) return { ok: false, error: 'เวลาของรายงานอยู่นอกช่วงที่รับได้' };
  var note = clip_(input.note, MAX_NOTE);
  var raw = source === 'staff' ? clip_(input.raw, MAX_RAW) : clip_(input.raw, 2000);
  var details = normalizeDetails_(input.details);
  if (details.error) return { ok: false, error: details.error };
  var wait = input.wait;
  if (wait === '' || wait == null) wait = null;
  else {
    wait = Number(wait);
    if (!isFinite(wait) || wait < 0 || wait > 24 * 60) return { ok: false, error: 'เวลารอไม่ถูกต้อง' };
  }
  var id = String(input.id || '').trim();
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) id = 'r-' + t.toString(36) + '-' + Utilities.getUuid().slice(0, 8);
  return {
    ok: true,
    report: {
      id: id,
      t: t,
      category: category,
      zone: zone,
      facility: clip_(input.facility, 200),
      status: status,
      wait: wait,
      note: note,
      details: details.value,
      source: source,
      raw: raw
    }
  };
}

function normalizeDetails_(value) {
  if (value == null || value === '') return { value: '' };
  var obj = value;
  if (typeof value === 'string') {
    try { obj = JSON.parse(value); }
    catch (err) { return { error: 'รายละเอียดไม่ใช่ JSON' }; }
  }
  if (typeof obj !== 'object' || Array.isArray(obj)) return { error: 'รายละเอียดต้องเป็นวัตถุ' };
  var text;
  try { text = JSON.stringify(obj); }
  catch (err) { return { error: 'บันทึกรายละเอียดไม่ได้' }; }
  if (text.length > MAX_DETAILS) return { error: 'รายละเอียดยาวเกินไป' };
  return { value: text };
}

function clip_(value, max) {
  var text = value == null ? '' : String(value);
  if (text.length > max) text = text.slice(0, max);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return text;
}

function reportSheet_() {
  var ss = SpreadsheetApp.getActive();
  var names = ['Reports', 'reports', 'รายงาน'];
  for (var i = 0; i < names.length; i++) {
    var named = ss.getSheetByName(names[i]);
    if (named) return named;
  }
  var sheets = ss.getSheets();
  for (var j = 0; j < sheets.length; j++) {
    var header = readHeader_(sheets[j]);
    if (header.indexOf('zone') >= 0 && header.indexOf('status') >= 0) return sheets[j];
  }
  return sheets[0];
}

function locationSheet_() {
  var ss = SpreadsheetApp.getActive();
  var names = ['Locations', 'locations', 'สถานที่', 'Location'];
  for (var i = 0; i < names.length; i++) {
    var named = ss.getSheetByName(names[i]);
    if (named) return named;
  }
  var sheets = ss.getSheets();
  for (var j = 0; j < sheets.length; j++) {
    var header = readHeader_(sheets[j]);
    if (header.indexOf('id') >= 0 && (header.indexOf('name') >= 0 || header.indexOf('short') >= 0) && header.indexOf('zone') < 0) return sheets[j];
  }
  return null;
}

function readHeader_(sheet) {
  if (!sheet || sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) return [];
  return sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(canonicalHeader_);
}

function canonicalHeader_(value) {
  var text = String(value || '').trim();
  var key = text.toLowerCase();
  if (HEADER_ALIASES[key]) return HEADER_ALIASES[key];
  if (HEADER_ALIASES[text]) return HEADER_ALIASES[text];
  return key;
}

function ensureHeaders_(sheet) {
  var header = readHeader_(sheet);
  if (!header.length || header.every(function (cell) { return !cell; })) {
    sheet.getRange(1, 1, 1, REPORT_HEADERS.length).setValues([REPORT_HEADERS]);
    return REPORT_HEADERS.slice();
  }
  var missing = REPORT_HEADERS.filter(function (name) { return header.indexOf(name) < 0; });
  if (missing.length) {
    var start = header.length + 1;
    sheet.getRange(1, start, 1, missing.length).setValues([missing]);
    header = header.concat(missing);
  }
  return header;
}

function headerIndex_(header) {
  var index = {};
  header.forEach(function (name, i) { if (name && index[name] == null) index[name] = i; });
  return index;
}

function put_(row, index, key, value) {
  if (index[key] == null) return;
  row[index[key]] = value == null ? '' : value;
}

function existingIds_(sheet, idCol) {
  var found = {};
  if (idCol == null || sheet.getLastRow() < 2) return found;
  var values = sheet.getRange(2, idCol + 1, sheet.getLastRow() - 1, 1).getValues();
  values.forEach(function (row) { if (row[0]) found[String(row[0])] = true; });
  return found;
}

function readReports_() {
  var sheet = reportSheet_();
  var header = ensureHeaders_(sheet);
  var index = headerIndex_(header);
  if (sheet.getLastRow() < 2) return [];
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, header.length).getValues();
  return values.map(function (row) { return reportFromRow_(row, index); }).filter(Boolean);
}

function reportFromRow_(row, index) {
  function cell(key) {
    if (index[key] == null) return '';
    return row[index[key]];
  }
  var zone = String(cell('zone') || '').trim();
  var status = String(cell('status') || '').trim();
  if (!zone || !STATUSES[status]) return null;
  var t = Number(cell('t'));
  if (!isFinite(t) || t < 1000000000000) {
    var stamped = cell('t');
    if (Object.prototype.toString.call(stamped) === '[object Date]') t = stamped.getTime();
  }
  if (!isFinite(t)) return null;
  var details = cell('details');
  if (typeof details === 'string' && details) {
    try { details = JSON.parse(details); } catch (err) { details = null; }
  }
  if (details && typeof details !== 'object') details = null;
  var source = String(cell('source') || '');
  if (source !== 'staff' && source !== 'driver') source = 'driver';
  var wait = cell('wait');
  if (wait === '' || wait == null) wait = null;
  else wait = Number(wait);
  return {
    id: String(cell('id') || (zone + '-' + t)),
    t: t,
    category: String(cell('category') || (PORT_ZONE.test(zone) ? 'port' : 'icd')),
    zone: zone,
    facility: String(cell('facility') || ''),
    status: status,
    wait: wait == null || !isFinite(wait) ? null : wait,
    note: String(cell('note') || ''),
    details: details,
    source: source,
    raw: String(cell('raw') || '')
  };
}

function readLocations_() {
  var sheet = locationSheet_();
  if (!sheet || sheet.getLastRow() < 2 || sheet.getLastColumn() < 1) return [];
  var header = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (value) { return String(value || '').trim(); });
  var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, header.length).getValues();
  return values.map(function (row) {
    var obj = {};
    var any = false;
    header.forEach(function (name, i) {
      if (!name || row[i] === '' || row[i] == null) return;
      obj[name] = row[i];
      any = true;
    });
    return any ? obj : null;
  }).filter(Boolean);
}

function readPayload_(e) {
  if (e && e.parameter && e.parameter.payload) return JSON.parse(e.parameter.payload);
  if (e && e.postData && e.postData.contents) {
    var body = e.postData.contents;
    try { return JSON.parse(body); } catch (err) {}
    var match = String(body).match(/(?:^|&)payload=([^&]*)/);
    if (match) return JSON.parse(decodeURIComponent(match[1].replace(/\+/g, ' ')));
  }
  return null;
}

function jsonOut_(body, callback) {
  var json = JSON.stringify(body);
  if (callback && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}
