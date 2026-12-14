#!/usr/bin/env node
'use strict';

const assert = require('assert');
const { splitOperationNote } = require('../js/operation-lines.js');

const c0 = 'หมายเหตุ: คิวนอกท่า: หางหนัก 12 คัน 1 แถว, หางเปล่า ไม่มีคิว | คิวรถในท่า: 2 คิว | การปฏิบัติงานเรือ: 1 สาย | หมายเหตุ: รับคิว';
const lines = splitOperationNote(c0);

assert.deepEqual(lines, [
  '1.1. หางหนัก บนถนน (12 คัน) · 1 แถว',
  '1.2. หางเปล่า ไม่มีคิว',
  '2. คิวรถในท่า 2 คิว',
  '3. การปฏิบัติงานเรือ 1 สาย',
  'หมายเหตุ: รับคิว'
]);

const stored = 'คิวนอกท่า: หางหนัก 12 คัน 1 แถว, หางเปล่า ไม่มีคิว | คิวรถในท่า: 2 คิว | การปฏิบัติงานเรือ: 1 สาย | หมายเหตุ: รับคิว';
assert.deepEqual(splitOperationNote(stored), lines);

const already = '1.1. หางหนัก บนถนน (11 คัน) · 1 แถว';
assert.deepEqual(splitOperationNote(already), [already]);

const doubled = 'หมายเหตุ: หมายเหตุ: รับคิว | คิวรถในท่า: 4 คิว';
assert.deepEqual(splitOperationNote(doubled), [
  '2. คิวรถในท่า 4 คิว',
  'หมายเหตุ: รับคิว'
]);

console.log('operation line tests passed');
