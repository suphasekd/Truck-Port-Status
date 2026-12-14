/* Split a free-text port note into the same numbered lines the board uses for structured reports. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YardTHOperationLines = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function clean(text) {
    return String(text == null ? '' : text).replace(/\u00a0/g, ' ').trim();
  }

  function isCompound(text) {
    if (/[|\n]/.test(text)) return true;
    if (/คิวนอกท่า/.test(text) && /คิวรถในท่า|การปฏิบัติงานเรือ|เรือปฏิบัติงาน|หมายเหตุ/.test(text)) return true;
    if ((/หางหนัก|ตู้หนัก/.test(text) && /หางเปล่า|ตู้เปล่า/.test(text)) && /คิวนอกท่า|คิวรถในท่า|การปฏิบัติงานเรือ|หมายเหตุ|\|/.test(text)) return true;
    return false;
  }

  function stripOuterNote(text) {
    var lead = text;
    if (/^หมายเหตุ\s*[:：]\s*/.test(lead)) {
      var rest = lead.replace(/^หมายเหตุ\s*[:：]\s*/, '');
      if (isCompound(rest) || /คิวนอกท่า|คิวรถในท่า|การปฏิบัติงานเรือ/.test(rest)) lead = rest;
    }
    return lead;
  }

  function formatLane(part) {
    var heavy = /หางหนัก|ตู้หนัก/.test(part) && !/หางเปล่า|ตู้เปล่า/.test(part);
    var empty = /หางเปล่า|ตู้เปล่า/.test(part);
    if (!heavy && !empty) return null;
    var kind = heavy ? 'heavy' : 'empty';
    var label = heavy
      ? (/ตู้หนัก/.test(part) && !/หางหนัก/.test(part) ? 'ตู้หนัก' : 'หางหนัก')
      : (/ตู้เปล่า/.test(part) && !/หางเปล่า/.test(part) ? 'ตู้เปล่า' : 'หางเปล่า');
    var num = heavy ? '1.1' : '1.2';
    if (/ไม่มีคิว/.test(part)) return { kind: kind, line: num + '. ' + label + ' ไม่มีคิว' };
    var trucks = part.match(/(\d+)\s*คัน/);
    var rows = part.match(/(\d+)\s*แถว/);
    if (!trucks) return { kind: kind, line: num + '. ' + clean(part) };
    var locMatch = part.match(/(?:หางหนัก|หางเปล่า|ตู้หนัก|ตู้เปล่า)\s+(.+?)\s*(?:\(\s*)?\d+\s*คัน/);
    var loc = locMatch && locMatch[1] && !/^\d/.test(locMatch[1]) ? locMatch[1].replace(/[()]/g, '').trim() : '';
    if (!loc) loc = 'บนถนน';
    var line = num + '. ' + label + ' ' + loc + ' (' + trucks[1] + ' คัน)';
    if (rows) line += ' · ' + rows[1] + ' แถว';
    return { kind: kind, line: line };
  }

  function splitOperationNote(text) {
    var original = clean(text);
    if (!original) return [];
    var lead = stripOuterNote(original.replace(/\r\n/g, '\n'));
    if (!isCompound(lead) && !isCompound(original)) {
      if (/^(\d+(?:\.\d+)*\.?\s+)?(หาง|ตู้|คิว|การปฏิบัติงานเรือ|เรือปฏิบัติงาน|เปิดเกท|เกท|DG|สินค้าอันตราย|เวลารอ)/.test(original)) return [original];
      var noteBody = original.replace(/^(หมายเหตุ\s*[:：]\s*)+/, '').trim();
      return noteBody ? ['หมายเหตุ: ' + noteBody] : [];
    }

    var heavy = null;
    var empty = null;
    var inside = null;
    var ships = null;
    var gates = [];
    var dg = [];
    var notes = [];
    var other = [];

    lead.split(/\s*(?:\||\n)+\s*/).forEach(function (part) {
      part = clean(part);
      if (!part) return;
      var laneBody = part.replace(/^คิวนอกท่า\s*[:：]\s*/, '');
      var bothLanes = /หางหนัก|ตู้หนัก/.test(laneBody) && /หางเปล่า|ตู้เปล่า/.test(laneBody);
      if (/คิวนอกท่า/.test(part) || (bothLanes && /,/.test(laneBody))) {
        laneBody.split(/\s*,\s*(?=หาง|ตู้)/).forEach(function (lane) {
          var item = formatLane(lane);
          if (!item) { other.push(clean(lane)); return; }
          if (item.kind === 'heavy') heavy = item.line;
          else empty = item.line;
        });
        return;
      }
      var insideMatch = part.match(/คิว(?:รถ)?ในท่า\s*[:：]?\s*(\d+)\s*คิว/);
      if (insideMatch && !/นอก/.test(part)) {
        inside = '2. คิวรถในท่า ' + insideMatch[1] + ' คิว';
        return;
      }
      var shipMatch = part.match(/(?:การปฏิบัติงานเรือ|เรือปฏิบัติงาน)\s*[:：]?\s*(\d+)\s*(สาย|ลำ)/);
      if (shipMatch) {
        ships = '3. การปฏิบัติงานเรือ ' + shipMatch[1] + ' ' + shipMatch[2];
        return;
      }
      if (/เกท/.test(part) && /ช่อง|เข้า|ออก/.test(part)) {
        gates.push(part.replace(/^เปิดเกท\s*[:：]\s*/, 'เปิดเกท '));
        return;
      }
      if (/^DG\b|สินค้าอันตราย/.test(part)) {
        dg.push(part.replace(/^DG\s*[:：]\s*/, 'DG '));
        return;
      }
      var noteBody = part.replace(/^(หมายเหตุ\s*[:：]\s*)+/, '').trim();
      if (!noteBody) return;
      notes.push('หมายเหตุ: ' + noteBody);
    });

    var lines = [];
    if (heavy) lines.push(heavy);
    if (empty) lines.push(empty);
    if (inside) lines.push(inside);
    if (ships) lines.push(ships);
    gates.forEach(function (line) { lines.push(line); });
    dg.forEach(function (line) { lines.push(line); });
    other.forEach(function (line) { lines.push(line); });
    notes.forEach(function (line) { lines.push(line); });
    return lines.length ? lines : [original];
  }

  return { splitOperationNote: splitOperationNote };
});
