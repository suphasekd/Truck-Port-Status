/* Parse a LINE status paste from port staff into one row per zone or terminal group. */
(function (root, factory) {
  var config = root.YardTHConfig;
  if (!config && typeof require === 'function') config = require('./status-config.js');
  var api = factory(config || {});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YardTHStaff = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (config) {
  var KNOWN = config.KNOWN_ZONES || [];
  var knownSet = {};
  KNOWN.forEach(function (z) { knownSet[z] = true; });

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function fixTypos(text) {
    return String(text == null ? '' : text)
      .replace(/\u200b/g, '')
      /* สระแอ typed as two สระเอ: เเ → แ, including หมดเเล้ว. */
      .replace(/\u0E40\u0E40/g, '\u0E41');
  }

  function stripDecor(text) {
    return String(text)
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, '')
      .replace(/[📍🚛⛵★☆✅❌]/g, '');
  }

  function collapse(text) {
    return String(text == null ? '' : text).replace(/[ \t]+/g, ' ').trim();
  }

  function isSeparator(line) {
    return /^[\s.\-─—_=*~·•]{4,}$/.test(line);
  }

  function isBoilerplate(line) {
    var s = collapse(stripDecor(line));
    if (!s || isSeparator(s)) return true;
    if (/^={3,}/.test(s)) return true;
    if (/กรุณายื่นบัตร/.test(s)) return true;
    if (/ตรวจสอบสถานะตู้/.test(s)) return true;
    if (/www\./i.test(s)) return true;
    if (/^เรียน(\s|$)/.test(s)) return true;
    if (/^ติดต่อหน่วยงาน\s*$/.test(s)) return true;
    return false;
  }

  function toCE(year) {
    if (year < 100) return 1957 + year;
    if (year >= 2400) return year - 543;
    return year;
  }

  function matchDate(line) {
    var m = line.match(/(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{2,4})/);
    if (!m) return null;
    var day = +m[1], month = +m[2], year = toCE(+m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2100) return null;
    return { day: day, month: month, year: year, text: m[1] + '/' + m[2] + '/' + m[3] };
  }

  function matchTime(line) {
    var m = line.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
    if (!m) return null;
    var h = +m[1], min = +m[2];
    if (h > 23 || min > 59) return null;
    return { h: h, min: min, text: pad(h) + ':' + pad(min) };
  }

  function extractCodes(fragment) {
    var codes = [];
    var re = /([A-Da-d])\s*([0-5])/g;
    var m;
    while ((m = re.exec(fragment))) {
      var code = (m[1] + m[2]).toUpperCase();
      if (knownSet[code] && codes.indexOf(code) < 0) codes.push(code);
    }
    return codes;
  }

  function matchZoneHeader(line) {
    if (/สถานการณ์/.test(line)) {
      var after = line.split('สถานการณ์').slice(1).join('สถานการณ์');
      var codes = extractCodes(after);
      if (!codes.length) return null;
      return { zones: codes, group: codes.join('') };
    }
    var solo = collapse(stripDecor(line)).match(/^([A-Da-d])\s*([0-5])$/);
    if (!solo) return null;
    var code = (solo[1] + solo[2]).toUpperCase();
    if (!knownSet[code]) return null;
    return { zones: [code], group: code };
  }

  function emptyGates() {
    return { in: null, out: null, lanes: [] };
  }

  function detectFormat(lines) {
    var blob = lines.join('\n');
    if (/เปิดเกท|แถวตู้หนัก|แถวหางเปล่า|ปฏิบัติงานเรือ|สินค้าอันตราย/.test(blob) && /=/.test(blob)) return 'B';
    if (/หางเปล่ารับ|เรือปฏิบัติงาน/.test(blob)) return 'A';
    if (/หางหนัก|คิวพิเศษ|ไม่มีแถว/.test(blob)) return 'C';
    if (/เปิดเกท|ปฏิบัติงานเรือ|สินค้าอันตราย/.test(blob)) return 'B';
    return 'unknown';
  }

  function parseFormatA(lines) {
    var items = [];
    var unparsed = [];
    var cur = null;
    lines.forEach(function (line) {
      var clean = collapse(stripDecor(line));
      if (!clean || isBoilerplate(clean)) return;
      if (/^\d+\s*[\.\)）]/.test(clean)) {
        if (cur) items.push(cur);
        cur = [line];
      } else if (cur) cur.push(line);
      else unparsed.push(collapse(line));
    });
    if (cur) items.push(cur);

    var lanes = [];
    var ships = null;
    var shipUnit = 'สาย';
    items.forEach(function (rawLines) {
      var cleaned = rawLines.map(function (l) { return collapse(stripDecor(l)); }).filter(Boolean);
      var body = cleaned.join(' ').replace(/^\d+\s*[\.\)）]\s*[:：]?\s*/, '');
      if (/เรือปฏิบัติงาน/.test(body)) {
        var ship = body.match(/\(\s*(\d+)\s*\)\s*(สาย|ลำ)/) || body.match(/(\d+)\s*(สาย|ลำ)/);
        ships = ship ? +ship[1] : null;
        shipUnit = ship && ship[2] ? ship[2] : 'สาย';
        if (!ship) unparsed.push(cleaned.join(' / '));
        return;
      }
      var key = '';
      var label = '';
      if (/หางเปล่ารับตู้หนัก\s*SK/i.test(body)) { key = 'emptyHeavySk'; label = 'หางเปล่ารับตู้หนัก SK'; }
      else if (/หางเปล่ารับตู้เปล่า/.test(body)) { key = 'emptyEmpty'; label = 'หางเปล่ารับตู้เปล่า'; }
      else if (/หางเปล่ารับตู้หนัก/.test(body)) { key = 'emptyHeavy'; label = 'หางเปล่ารับตู้หนัก'; }
      else if (/ตู้หนัก/.test(body)) { key = 'laden'; label = 'ตู้หนัก'; }
      else { unparsed.push(cleaned.join(' / ')); return; }

      var countM = body.match(/\(\s*(\d+)\s*\)\s*คัน/);
      var stateM = body.match(/\(\s*(หมดแล้ว|ยังไม่หมด)\s*\)/);
      var location = '';
      if (countM) {
        location = body.slice(body.indexOf(countM[0]) + countM[0].length)
          .replace(/\(\s*(หมดแล้ว|ยังไม่หมด)\s*\)/g, '')
          .trim();
      }
      var phrases = cleaned.slice(1).filter(function (l) {
        return !/\(\s*\d+\s*\)/.test(l) && !/หมดแล้ว|ยังไม่หมด/.test(l) && !/คัน/.test(l);
      });
      if (phrases.length) {
        var extra = phrases.join(' ');
        if (location.indexOf(extra) < 0) location = collapse(extra + ' ' + location);
      }
      lanes.push({
        key: key,
        label: label,
        count: countM ? +countM[1] : null,
        location: collapse(location),
        state: stateM ? stateM[1] : ''
      });
    });
    return { lanes: lanes, ships: ships, shipUnit: shipUnit, gates: emptyGates(), dg: '', unparsed: unparsed };
  }

  function parseFormatB(lines) {
    var lanes = [];
    var ships = null;
    var shipUnit = 'ลำ';
    var gates = emptyGates();
    var dg = '';
    var unparsed = [];
    var pendingGate = false;
    lines.forEach(function (line) {
      var original = collapse(line);
      var clean = collapse(stripDecor(line));
      if (!clean || isBoilerplate(clean)) return;
      if (/^>/.test(original) || (pendingGate && /^>/.test(clean))) {
        var body = original.replace(/^>\s*/, '');
        var gm = body.match(/^(.*?)\s*=\s*(\d+)\s*ช่อง/);
        if (gm) gates.lanes.push({ label: collapse(gm[1]), count: +gm[2] });
        else unparsed.push(original);
        return;
      }
      var numbered = clean.match(/^\d+\s*[\.\)）]\s*(.*)$/);
      var body = collapse(numbered ? numbered[1] : clean);
      if (/^เปิดเกท/.test(body)) {
        pendingGate = true;
        var eq = body.indexOf('=') >= 0 ? body.split('=').slice(1).join('=').trim() : '';
        if (eq) {
          var inn = eq.match(/in\s*(\d+)\s*ช่อง/i);
          var out = eq.match(/out\s*(\d+)\s*ช่อง/i);
          if (inn) gates.in = +inn[1];
          if (out) gates.out = +out[1];
          if (!inn && !out) unparsed.push(original);
        }
        return;
      }
      pendingGate = false;
      if (/ปฏิบัติงานเรือ/.test(body)) {
        var ship = body.match(/(\d+)\s*(ลำ|สาย)/);
        ships = ship ? +ship[1] : null;
        shipUnit = ship && ship[2] ? ship[2] : 'ลำ';
        if (!ship) unparsed.push(original);
        return;
      }
      if (/DG|สินค้าอันตราย/i.test(body)) {
        dg = body.indexOf('=') >= 0 ? collapse(body.split('=').slice(1).join('=')) : '';
        if (!dg) unparsed.push(original);
        return;
      }
      if (/แถวตู้หนัก|(^|[^ห])ตู้หนัก/.test(body) && !/หาง/.test(body)) {
        var heavyLoc = body.indexOf('=') >= 0 ? collapse(body.split('=').slice(1).join('=')) : '';
        lanes.push({ key: 'laden', label: 'แถวตู้หนัก', count: null, location: heavyLoc, state: '' });
        return;
      }
      if (/แถวหางเปล่า|หางเปล่า/.test(body)) {
        var emptyLoc = body.indexOf('=') >= 0 ? collapse(body.split('=').slice(1).join('=')) : '';
        lanes.push({ key: 'empty', label: 'แถวหางเปล่า', count: null, location: emptyLoc, state: '' });
        return;
      }
      unparsed.push(original);
    });
    return { lanes: lanes, ships: ships, shipUnit: shipUnit, gates: gates, dg: dg, unparsed: unparsed };
  }

  function parseFormatC(lines) {
    var lanes = [];
    var unparsed = [];
    lines.forEach(function (line) {
      var clean = collapse(stripDecor(line));
      if (!clean || isBoilerplate(clean)) return;
      var key = '';
      var label = '';
      if (/^หางเปล่า/.test(clean)) { key = 'empty'; label = 'หางเปล่า'; }
      else if (/^หางหนัก/.test(clean)) { key = 'heavy'; label = 'หางหนัก'; }
      else if (/^คิวพิเศษ/.test(clean)) { key = 'special'; label = 'คิวพิเศษ'; }
      else { unparsed.push(collapse(line)); return; }
      var rest = clean.replace(/^(หางเปล่า|หางหนัก|คิวพิเศษ)\s*/, '');
      if (/ไม่มีแถว/.test(rest)) {
        lanes.push({ key: key, label: label, count: 0, location: '', state: 'ไม่มีแถว' });
        return;
      }
      var m = rest.match(/^(.*?)[\(（]\s*(\d+)\s*คัน\s*[\)）]\s*$/);
      if (m) lanes.push({ key: key, label: label, count: +m[2], location: collapse(m[1]), state: '' });
      else lanes.push({ key: key, label: label, count: null, location: collapse(rest), state: '' });
    });
    return { lanes: lanes, ships: null, shipUnit: '', gates: emptyGates(), dg: '', unparsed: unparsed };
  }

  function countsOf(lanes) {
    return (lanes || []).map(function (lane) { return lane.count; });
  }

  function parseSection(section, lines, thresholds) {
    var format = detectFormat(lines);
    var parsed = format === 'B' ? parseFormatB(lines) : format === 'C' ? parseFormatC(lines) : format === 'A' ? parseFormatA(lines) : { lanes: [], ships: null, shipUnit: '', gates: emptyGates(), dg: '', unparsed: lines.map(collapse).filter(Boolean) };
    var status = (config.statusFromCounts || function () { return 'unknown'; })(countsOf(parsed.lanes), thresholds);
    return {
      zones: section.zones,
      group: section.group,
      format: format,
      lanes: parsed.lanes,
      ships: parsed.ships,
      shipUnit: parsed.shipUnit || '',
      gates: parsed.gates || emptyGates(),
      dg: parsed.dg || '',
      unparsed: parsed.unparsed || [],
      status: status,
      statusDerived: status
    };
  }

  function parseStaffText(text, options) {
    var opts = options || {};
    var now = opts.now != null ? new Date(opts.now) : new Date();
    var raw = String(text == null ? '' : text);
    var lines = fixTypos(raw).split(/\r?\n/);
    var date = null;
    var time = null;
    var sections = [];
    var current = null;
    var globalUnparsed = [];

    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) return;
      if (/วันที่|ลงเวลา/.test(trimmed)) {
        var d = matchDate(trimmed);
        var tm = matchTime(trimmed);
        if (d || (tm && /เวลา|น\./.test(trimmed))) {
          if (d) date = d;
          if (tm && /เวลา|น\./.test(trimmed)) time = tm;
          return;
        }
      }
      if (isBoilerplate(trimmed)) return;
      var header = matchZoneHeader(trimmed);
      if (header) {
        current = { zones: header.zones, group: header.group, lines: [] };
        sections.push(current);
        return;
      }
      if (current) current.lines.push(trimmed);
      else globalUnparsed.push(collapse(trimmed));
    });

    var reported;
    if (!date) {
      reported = { iso: now.toISOString(), ms: now.getTime(), source: 'paste', dateText: '', timeText: '' };
    } else {
      var hh = time ? time.h : 0;
      var mm = time ? time.min : 0;
      var iso = date.year + '-' + pad(date.month) + '-' + pad(date.day) + 'T' + pad(hh) + ':' + pad(mm) + ':00+07:00';
      reported = {
        iso: iso,
        ms: Date.parse(iso),
        source: 'message',
        dateText: date.text,
        timeText: time ? time.text : ''
      };
    }

    return {
      raw: raw,
      reportedAt: reported.iso,
      reportedAtMs: reported.ms,
      timeSource: reported.source,
      dateText: reported.dateText,
      timeText: reported.timeText,
      globalUnparsed: globalUnparsed,
      rows: sections.map(function (section) { return parseSection(section, section.lines, opts.thresholds); })
    };
  }

  return { parseStaffText: parseStaffText, fixTypos: fixTypos };
});
