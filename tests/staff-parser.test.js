#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const config = require('../js/status-config.js');
const { parseStaffText } = require('../js/staff-parser.js');

const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/staff-samples.txt'), 'utf8');
const parts = fixture.split(/^=====.*$/m).map(s => s.trim()).filter(Boolean);
assert.equal(parts.length, 3, 'fixture should contain 3 samples, got ' + parts.length);
const [sampleA, sampleB, sampleC] = parts;

function row(parsed, group) {
  const found = parsed.rows.find(r => r.group === group);
  assert.ok(found, 'missing group ' + group + ' in ' + parsed.rows.map(r => r.group).join(','));
  return found;
}
function lane(record, key) {
  const found = record.lanes.find(l => l.key === key);
  assert.ok(found, record.group + ' missing lane ' + key + ' among ' + record.lanes.map(l => l.key).join(','));
  return found;
}

const fixedNow = Date.parse('2026-12-14T22:15:00+07:00');
const parsedA = parseStaffText(sampleA, { now: fixedNow });
assert.equal(parsedA.timeSource, 'message');
assert.equal(parsedA.dateText, '14/12/69');
assert.equal(parsedA.timeText, '21:00');
assert.equal(parsedA.reportedAt, '2026-12-14T21:00:00+07:00');
assert.deepEqual(parsedA.globalUnparsed, []);
assert.deepEqual(parsedA.rows.map(r => r.group), ['B1', 'A0']);

const b1 = row(parsedA, 'B1');
assert.equal(b1.format, 'A');
assert.deepEqual(b1.zones, ['B1']);
assert.equal(b1.unparsed.length, 0, 'B1 unparsed ' + JSON.stringify(b1.unparsed));
assert.equal(lane(b1, 'emptyHeavy').count, 0);
assert.equal(lane(b1, 'emptyHeavy').location, 'ต่อแถวปกติ');
assert.equal(lane(b1, 'emptyHeavy').state, 'หมดแล้ว');
assert.equal(lane(b1, 'laden').count, 31);
assert.equal(lane(b1, 'laden').location, 'ลงกลางทุ่ง');
assert.equal(lane(b1, 'laden').state, 'ยังไม่หมด');
assert.equal(lane(b1, 'emptyEmpty').count, 0);
assert.ok(lane(b1, 'emptyEmpty').location.indexOf('ไม่ต้องไปจุดคัดกรอง') >= 0, lane(b1, 'emptyEmpty').location);
assert.ok(lane(b1, 'emptyEmpty').location.indexOf('ต่อแถวปกติ') >= 0);
assert.equal(b1.ships, 3);
assert.equal(b1.shipUnit, 'สาย');
assert.equal(b1.status, 'jam');

const a0 = row(parsedA, 'A0');
assert.equal(a0.unparsed.length, 0, 'A0 unparsed ' + JSON.stringify(a0.unparsed));
assert.equal(lane(a0, 'emptyHeavy').count, 0);
assert.equal(lane(a0, 'emptyHeavy').state, 'หมดแล้ว');
assert.equal(lane(a0, 'laden').count, 0);
assert.equal(lane(a0, 'laden').state, 'หมดแล้ว');
assert.equal(lane(a0, 'emptyEmpty').count, 0);
assert.equal(lane(a0, 'emptyHeavySk').count, 0);
assert.equal(a0.ships, 0);
assert.equal(a0.shipUnit, 'สาย');
assert.equal(a0.status, 'clear');

const parsedB = parseStaffText(sampleB, { now: fixedNow });
assert.equal(parsedB.timeSource, 'message');
assert.equal(parsedB.dateText, '14/12/2026');
assert.equal(parsedB.timeText, '21:00');
assert.equal(parsedB.reportedAt, '2026-12-14T21:00:00+07:00');
assert.deepEqual(parsedB.globalUnparsed, [], JSON.stringify(parsedB.globalUnparsed));
assert.deepEqual(parsedB.rows.map(r => r.group), ['A2A3', 'C1C2', 'D1D2D3']);

const a2 = row(parsedB, 'A2A3');
assert.equal(a2.format, 'B');
assert.deepEqual(a2.zones, ['A2', 'A3']);
assert.equal(a2.unparsed.length, 0, JSON.stringify(a2.unparsed));
assert.equal(lane(a2, 'laden').count, null);
assert.equal(lane(a2, 'laden').location, 'หน้าเกท A2');
assert.equal(lane(a2, 'empty').location, 'หน้าเกท A2');
assert.equal(a2.ships, 0);
assert.equal(a2.shipUnit, 'ลำ');
assert.equal(a2.gates.in, 2);
assert.equal(a2.gates.out, 1);
assert.ok(a2.dg.indexOf('เข้าช่อง 7') >= 0, a2.dg);
assert.ok(a2.dg.indexOf('A3') >= 0, a2.dg);
assert.equal(a2.status, 'unknown');

const c1 = row(parsedB, 'C1C2');
assert.deepEqual(c1.zones, ['C1', 'C2']);
assert.equal(c1.unparsed.length, 0, JSON.stringify(c1.unparsed));
assert.equal(lane(c1, 'laden').location, 'หน้าเกท');
assert.equal(lane(c1, 'empty').location, 'หน้าเกท');
assert.equal(c1.ships, 2);
assert.equal(c1.gates.in, 8);
assert.equal(c1.gates.out, 5);
assert.ok(c1.dg.indexOf('รปภ') >= 0, c1.dg);
assert.equal(c1.status, 'unknown');

const d1 = row(parsedB, 'D1D2D3');
assert.deepEqual(d1.zones, ['D1', 'D2', 'D3']);
assert.equal(d1.unparsed.length, 0, JSON.stringify(d1.unparsed));
assert.equal(lane(d1, 'laden').location, 'หน้าเกท D3');
assert.equal(lane(d1, 'empty').location, 'หน้าเกท');
assert.equal(d1.ships, 3);
assert.equal(d1.gates.in, null);
assert.equal(d1.gates.out, null);
assert.equal(d1.gates.lanes.length, 2);
assert.equal(d1.gates.lanes[0].count, 8);
assert.ok(d1.gates.lanes[0].label.indexOf('ส่งตู้หนัก') >= 0, d1.gates.lanes[0].label);
assert.equal(d1.gates.lanes[1].count, 6);
assert.ok(d1.gates.lanes[1].label.indexOf('หางเปล่า') >= 0);
assert.ok(d1.dg.indexOf('เข้าช่อง 6') >= 0, d1.dg);
assert.equal(d1.status, 'unknown');

const parsedC = parseStaffText(sampleC, { now: fixedNow });
assert.equal(parsedC.timeSource, 'paste');
assert.equal(parsedC.reportedAtMs, fixedNow);
assert.deepEqual(parsedC.globalUnparsed, []);
assert.deepEqual(parsedC.rows.map(r => r.group), ['B5', 'C3']);

const b5 = row(parsedC, 'B5');
assert.equal(b5.format, 'C');
assert.equal(b5.unparsed.length, 0, JSON.stringify(b5.unparsed));
assert.equal(lane(b5, 'heavy').count, 10);
assert.equal(lane(b5, 'heavy').location, 'บนถนน');
assert.equal(lane(b5, 'empty').count, 10);
assert.ok(lane(b5, 'empty').location.indexOf('ถนนหมายเลข 9') >= 0, lane(b5, 'empty').location);
assert.equal(lane(b5, 'special').count, 0);
assert.equal(lane(b5, 'special').state, 'ไม่มีแถว');
assert.equal(b5.status, 'clear');

const c3 = row(parsedC, 'C3');
assert.equal(c3.unparsed.length, 0, JSON.stringify(c3.unparsed));
assert.equal(lane(c3, 'heavy').count, 18);
assert.ok(lane(c3, 'heavy').location.indexOf('C2') >= 0);
assert.equal(lane(c3, 'empty').count, 35);
assert.equal(lane(c3, 'special').count, 0);
assert.equal(c3.status, 'jam');

const messy = parseStaffText('B 5\nหางหนัก   บนถนน  ( 12 คัน )\nหางเปล่า ไม่มีแถว\nคิวพิเศษ ไม่มีแถว', { now: fixedNow });
assert.equal(messy.rows.length, 1);
assert.equal(messy.rows[0].group, 'B5');
assert.equal(lane(messy.rows[0], 'heavy').count, 12);
assert.equal(messy.rows[0].status, 'busy');

const custom = parseStaffText(sampleC, {
  now: fixedNow,
  thresholds: { clearMax: 5, busyMax: 12 }
});
assert.equal(config.statusFromCounts([10, 0], { clearMax: 5, busyMax: 12 }), 'busy');
assert.equal(config.statusFromCounts([], { clearMax: 5, busyMax: 12 }), 'unknown');
assert.equal(config.statusFromCounts([0], config.STATUS_THRESHOLDS), 'clear');
assert.equal(config.statusFromCounts([25], config.STATUS_THRESHOLDS), 'busy');
assert.equal(config.statusFromCounts([26], config.STATUS_THRESHOLDS), 'jam');
assert.equal(custom.rows[0].status, 'busy', 'B5 max 10 is ปานกลาง when clearMax is 5');
assert.equal(custom.rows[1].status, 'jam');

const typo = parseStaffText('B1\n1.) หางเปล่ารับตู้หนัก ( 0 ) คัน ต่อแถวปกติ\n( หมดเเล้ว )', { now: fixedNow });
assert.equal(lane(typo.rows[0], 'emptyHeavy').state, 'หมดแล้ว');

console.log('staff parser tests passed');
console.log(JSON.stringify({
  A: parsedA.rows.map(r => ({ group: r.group, status: r.status, ships: r.ships, lanes: r.lanes.length, unparsed: r.unparsed })),
  B: parsedB.rows.map(r => ({ group: r.group, zones: r.zones, status: r.status, gates: r.gates, dg: r.dg, unparsed: r.unparsed })),
  C: parsedC.rows.map(r => ({ group: r.group, status: r.status, lanes: r.lanes, unparsed: r.unparsed }))
}, null, 2));
