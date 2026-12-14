/* Driver quick report and staff paste, both on the report page. */
(function () {
  const $ = id => document.getElementById(id);
  const cfg = () => window.YardTHConfig || {};
  const labels = () => Object.assign({ clear: 'คล่องตัว', busy: 'ปานกลาง', jam: 'หนาแน่น', unknown: 'ไม่ระบุ' }, (cfg().STATUS_LABEL || {}));

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function thresholds() { return cfg().STATUS_THRESHOLDS || { clearMax: 10, busyMax: 25, driverCooldownMs: 60000 }; }
  function names() { return cfg().TERMINAL_NAMES || {}; }

  let place = 'port';
  let staffState = null;
  let coolTimer = 0;

  function setDriverMsg(text, kind) {
    const el = $('msg');
    if (!el) return;
    el.className = 'msg' + (kind ? ' ' + kind : '');
    el.textContent = text || '';
  }
  function setStaffMsg(text, kind) {
    const el = $('staffParseMsg');
    if (!el) return;
    el.className = 'msg' + (kind ? ' ' + kind : '');
    el.textContent = text || '';
  }
  function flag(el, text) {
    if (!el) return;
    el.classList.add('is-invalid');
    el.setAttribute('aria-invalid', 'true');
    const host = el.closest('label') || el;
    const note = document.createElement('p');
    note.className = 'field-error';
    note.setAttribute('role', 'alert');
    note.textContent = text;
    host.insertAdjacentElement('afterend', note);
  }
  function clearFlags(root) {
    if (!root) return;
    root.querySelectorAll('.field-error').forEach(n => n.remove());
    root.querySelectorAll('.is-invalid').forEach(n => {
      n.classList.remove('is-invalid');
      n.removeAttribute('aria-invalid');
    });
  }
  function numOrBlank(value) {
    const text = String(value || '').trim();
    if (text === '') return { ok: true, value: null };
    if (!/^\d+$/.test(text)) return { ok: false, value: null };
    return { ok: true, value: Number(text) };
  }

  function selectedZone() {
    if (place === 'depot') return ($('rzone') && $('rzone').value) || '';
    const picked = document.querySelector('#portZonePicker input[name="portzone"]:checked');
    return picked ? picked.value : '';
  }
  function selectedStatus() {
    const picked = document.querySelector('#driverPanel input[name="st"]:checked');
    return picked ? picked.value : '';
  }
  function cooldownLeft(zone) {
    if (!zone || typeof readLocal !== 'function') return 0;
    const ms = thresholds().driverCooldownMs || 60000;
    let left = 0;
    readLocal().forEach(r => {
      if (!r || r.zone !== zone || r.source === 'staff') return;
      const age = Date.now() - Number(r.t);
      if (age >= 0 && age < ms) left = Math.max(left, ms - age);
    });
    return left;
  }
  function refreshSend() {
    const btn = $('send');
    if (!btn) return;
    const zone = selectedZone();
    const status = selectedStatus();
    const left = cooldownLeft(zone);
    if (left > 0) {
      btn.disabled = true;
      btn.textContent = 'รอ ' + Math.ceil(left / 1000) + ' วินาที';
      return;
    }
    btn.disabled = !(zone && status);
    if (!btn.classList.contains('sent')) btn.textContent = 'ส่งรายงาน';
  }
  function hintFor() {
    const hint = $('driverHint');
    if (!hint) return;
    const zone = selectedZone();
    const status = selectedStatus();
    if (!zone) hint.textContent = place === 'port' ? 'แตะโซนท่าเรือ แล้วแตะสถานะ จากนั้นกดส่ง' : 'เลือกลานตู้ แล้วแตะสถานะ จากนั้นกดส่ง';
    else if (!status) hint.textContent = 'เลือก ' + zoneLabel(zone) + ' แล้ว แตะสถานะด้านล่าง';
    else hint.textContent = zoneLabel(zone) + ' · ' + (labels()[status] || status) + ' · กดส่ง แล้วยืนยันอีกครั้ง';
  }
  function zoneLabel(zone) {
    if (typeof isICD === 'function' && isICD(zone) && typeof labelOf === 'function') return labelOf(zone);
    const name = names()[zone];
    return name ? zone + ' ' + name : zone;
  }
  function onDriverChange() {
    hintFor();
    refreshSend();
  }

  function setPlace(next) {
    place = next === 'depot' ? 'depot' : 'port';
    try { sessionStorage.setItem('yardth_place', place); } catch (e) {}
    const portBtn = $('placePort');
    const depotBtn = $('placeDepot');
    if (portBtn) portBtn.setAttribute('aria-pressed', place === 'port' ? 'true' : 'false');
    if (depotBtn) depotBtn.setAttribute('aria-pressed', place === 'depot' ? 'true' : 'false');
    const zones = $('portZonePicker');
    const depots = $('depotZonePicker');
    if (zones) zones.hidden = place !== 'port';
    if (depots) depots.hidden = place !== 'depot';
    if (place === 'port' && $('rzone')) $('rzone').value = '';
    if (place === 'depot') document.querySelectorAll('#portZonePicker input[name="portzone"]').forEach(el => { el.checked = false; });
    onDriverChange();
  }

  function showMode(mode) {
    const staff = mode === 'staff';
    const driverPanel = $('driverPanel');
    const staffPanel = $('staffPanel');
    if (driverPanel) driverPanel.hidden = staff;
    if (staffPanel) staffPanel.hidden = !staff;
    const driverTab = $('modeDriver');
    const staffTab = $('modeStaff');
    if (driverTab) {
      driverTab.setAttribute('aria-selected', staff ? 'false' : 'true');
      driverTab.tabIndex = staff ? -1 : 0;
    }
    if (staffTab) {
      staffTab.setAttribute('aria-selected', staff ? 'true' : 'false');
      staffTab.tabIndex = staff ? 0 : -1;
    }
    try { sessionStorage.setItem('yardth_report_mode', staff ? 'staff' : 'driver'); } catch (e) {}
  }

  window.yardthSyncReportMode = function () {
    onDriverChange();
  };

  window.yardthSetupReport = function () {
    const picker = $('portZonePicker');
    const depot = $('rzone');
    if (!picker || !depot) return;
    const zones = (window.PORT_ZONES && window.PORT_ZONES.length) ? window.PORT_ZONES : ((cfg().KNOWN_ZONES) || []);
    picker.innerHTML = zones.map(z => {
      const name = names()[z] || '';
      return '<label><input type="radio" name="portzone" value="' + esc(z) + '" aria-label="โซน ' + esc(z) + (name ? ' ' + esc(name) : '') + '"><span class="zcode">' + esc(z) + '</span>' + (name ? '<span class="zname">' + esc(name) + '</span>' : '') + '</label>';
    }).join('');
    if (!picker.dataset.bound) {
      picker.dataset.bound = '1';
      picker.addEventListener('change', onDriverChange);
    }
    const active = window.ICD_ACTIVE || [];
    const facilities = window.FACILITIES || {};
    const counts = {};
    active.forEach(z => {
      const key = (facilities[z] && (facilities[z].short || facilities[z].name)) || z;
      counts[key] = (counts[key] || 0) + 1;
    });
    const opt = z => {
      const f = facilities[z] || {};
      const key = f.short || f.name || z;
      const suffix = counts[key] > 1 ? ' (' + (f.city === 'กรุงเทพมหานคร' ? 'กทม.' : 'ชลบุรี') + ')' : '';
      return '<option value="' + esc(z) + '">' + esc(key + suffix) + '</option>';
    };
    const bk = active.filter(z => facilities[z] && facilities[z].city === 'กรุงเทพมหานคร');
    const ch = active.filter(z => facilities[z] && facilities[z].city !== 'กรุงเทพมหานคร');
    depot.innerHTML = '<option value="">เลือกลานตู้</option><optgroup label="ลานตู้ กรุงเทพมหานคร">' + bk.map(opt).join('') + '</optgroup><optgroup label="ลานตู้ ชลบุรี">' + ch.map(opt).join('') + '</optgroup>';

    const params = new URLSearchParams(location.search);
    const requested = params.get('zone') || '';
    const modeParam = params.get('mode');
    if (modeParam === 'staff' || modeParam === 'driver') showMode(modeParam);
    else {
      let savedMode = '';
      try { savedMode = sessionStorage.getItem('yardth_report_mode') || ''; } catch (e) {}
      if (savedMode === 'staff' || savedMode === 'driver') showMode(savedMode);
    }
    if (/^[A-D][0-5]$/.test(requested)) {
      setPlace('port');
      const input = picker.querySelector('input[value="' + requested + '"]');
      if (input) input.checked = true;
    } else if (requested && typeof isICD === 'function' && isICD(requested)) {
      setPlace('depot');
      depot.value = requested;
    } else {
      let saved = '';
      try { saved = sessionStorage.getItem('yardth_place') || ''; } catch (e) {}
      setPlace(saved === 'depot' ? 'depot' : 'port');
    }
    onDriverChange();
    if (!coolTimer) coolTimer = setInterval(refreshSend, 1000);
  };

  function optionalNumber(id, label) {
    const el = $(id);
    if (!el) return { ok: true, value: null };
    const parsed = numOrBlank(el.value);
    if (!parsed.ok) flag(el, label + ' ต้องเป็นจำนวนเต็ม 0 ขึ้นไป หรือเว้นว่าง');
    return parsed;
  }

  function buildDriverReport() {
    clearFlags($('driverPanel'));
    const problems = [];
    const zone = selectedZone();
    const status = selectedStatus();
    if (!zone) {
      flag(place === 'depot' ? $('rzone') : $('portZonePicker'), place === 'depot' ? 'เลือกลานตู้ก่อนส่ง' : 'แตะโซนท่าเรือก่อนส่ง');
      problems.push(place === 'depot' ? $('rzone') : $('portZonePicker'));
    }
    if (!status) {
      flag($('sharedStatusPicker'), 'แตะสถานะ คล่องตัว ปานกลาง หรือหนาแน่น');
      problems.push($('sharedStatusPicker'));
    }
    const heavy = optionalNumber('dqHeavy', 'จำนวนหางหนัก');
    const empty = optionalNumber('dqEmpty', 'จำนวนหางเปล่า');
    const inside = optionalNumber('dqInside', 'คิวในท่า');
    const ships = optionalNumber('dqShips', 'จำนวนเรือ');
    ['dqHeavy', 'dqEmpty', 'dqInside', 'dqShips'].forEach(id => {
      const el = $(id);
      if (el && el.classList.contains('is-invalid')) problems.push(el);
    });
    if (!heavy.ok || !empty.ok || !inside.ok || !ships.ok || problems.length) {
      setDriverMsg('ยังส่งไม่ได้ ตรวจจุดที่ทำเครื่องหมายไว้', 'err');
      if (problems[0] && problems[0].focus) problems[0].focus();
      return null;
    }
    const left = cooldownLeft(zone);
    if (left > 0) {
      setDriverMsg('เพิ่งรายงาน ' + zoneLabel(zone) + ' จากเครื่องนี้ รออีก ' + Math.ceil(left / 1000) + ' วินาที', 'err');
      refreshSend();
      return null;
    }
    const note = ($('rnote') && $('rnote').value.trim().slice(0, 140)) || '';
    const details = {};
    if (heavy.value != null || empty.value != null) {
      details.outsideQueue = {};
      if (heavy.value != null) details.outsideQueue.heavy = { hasQueue: heavy.value > 0, truckCount: heavy.value, rowCount: null };
      if (empty.value != null) details.outsideQueue.empty = { hasQueue: empty.value > 0, truckCount: empty.value, rowCount: null };
    }
    if (inside.value != null) details.insideQueueCount = inside.value;
    if (ships.value != null) details.vesselOperationsCount = ships.value;
    if (note) details.portNote = note;
    const bits = [];
    if (heavy.value != null) bits.push('หางหนัก ' + heavy.value + ' คัน');
    if (empty.value != null) bits.push('หางเปล่า ' + empty.value + ' คัน');
    if (inside.value != null) bits.push('คิวในท่า ' + inside.value);
    if (ships.value != null) bits.push('เรือ ' + ships.value + ' ลำ');
    if (note) bits.push(note);
    return {
      id: (typeof makeId === 'function') ? makeId() : ('r-' + Date.now().toString(36)),
      category: (typeof categoryOf === 'function') ? categoryOf(zone) : 'port',
      zone: zone,
      facility: (typeof labelOf === 'function') ? labelOf(zone) : zoneLabel(zone),
      status: status,
      wait: null,
      note: bits.join(' · ').slice(0, 140),
      source: 'driver',
      raw: '',
      details: Object.keys(details).length ? details : null,
      t: Date.now()
    };
  }

  function commitDriver(report) {
    const local = (typeof readLocal === 'function') ? readLocal() : [];
    local.push(report);
    if (typeof writeLocal === 'function' && !writeLocal(local)) {
      setDriverMsg('พื้นที่จัดเก็บในเบราว์เซอร์เต็ม บันทึกไม่ได้', 'err');
      return;
    }
    document.querySelectorAll('#driverPanel input[name="st"]').forEach(el => { el.checked = false; });
    ['dqHeavy', 'dqEmpty', 'dqInside', 'dqShips', 'rnote'].forEach(id => { if ($(id)) $(id).value = ''; });
    const extra = $('extraDetails');
    const more = $('moreDetails');
    if (extra) extra.hidden = true;
    if (more) more.setAttribute('aria-expanded', 'false');
    if (typeof sendToSheets === 'function') {
      try { sendToSheets(report); }
      catch (e) { setDriverMsg('บันทึกในเครื่องแล้ว แต่ส่งขึ้นระบบไม่สำเร็จ', 'err'); }
    }
    setDriverMsg('รับรายงาน ' + (report.facility || report.zone) + ' แล้ว ถ้าส่งผิด รอ 1 นาทีแล้วส่งสถานะที่ถูกต้องอีกครั้ง', 'ok');
    if (typeof dots === 'function') dots();
    if (typeof render === 'function') render(report.zone);
    if (typeof updateReportCount === 'function') updateReportCount();
    if (typeof markSent === 'function') markSent();
    if (typeof goSummary === 'function') goSummary(report.zone);
    onDriverChange();
  }

  window.yardthSubmitDriver = function () {
    const report = buildDriverReport();
    if (!report) return;
    if (window.yardthGate && !window.__yardthPass) {
      window.yardthGate([report], function () {
        window.__yardthPass = true;
        try { commitDriver(report); }
        finally { window.__yardthPass = false; }
      });
      return;
    }
    commitDriver(report);
  };

  function laneLine(lane) {
    const bits = [];
    if (lane.count != null) bits.push(lane.count + ' คัน');
    if (lane.location) bits.push(lane.location);
    if (lane.state) bits.push(lane.state);
    return (lane.label || 'เลน') + (bits.length ? ' ' + bits.join(' ') : '');
  }
  function summarize(row) {
    const bits = (row.lanes || []).map(laneLine);
    if (row.ships != null) bits.push('เรือ ' + row.ships + ' ' + (row.shipUnit || 'ลำ'));
    const gates = row.gates || {};
    if (gates.in != null || gates.out != null) {
      const g = [];
      if (gates.in != null) g.push('เข้า ' + gates.in);
      if (gates.out != null) g.push('ออก ' + gates.out);
      bits.push('เปิดเกท ' + g.join(' '));
    }
    (gates.lanes || []).forEach(lane => bits.push((lane.label || 'เกท') + (lane.count != null ? ' ' + lane.count + ' ช่อง' : '')));
    if (row.dg) bits.push('DG ' + row.dg);
    if (row.extraNote) bits.push(row.extraNote);
    return bits.join(' | ');
  }

  function whenFields() {
    return {
      date: $('staffDate') ? $('staffDate').value.trim() : '',
      time: $('staffTime') ? $('staffTime').value.trim() : ''
    };
  }
  function editedWhen(fallbackMs) {
    const fields = whenFields();
    if (!fields.date && !fields.time) return { ok: true, ms: staffState && staffState.timeSource === 'paste' ? Date.now() : fallbackMs };
    const d = fields.date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    const tm = fields.time.match(/^(\d{1,2}):(\d{2})$/);
    if (!d || (fields.time && !tm)) return { ok: false, ms: fallbackMs };
    let year = +d[3];
    if (year < 100) year = 1957 + year;
    else if (year >= 2400) year -= 543;
    const h = tm ? +tm[1] : 0;
    const min = tm ? +tm[2] : 0;
    if (d[2] < 1 || d[2] > 12 || d[1] < 1 || d[1] > 31 || h > 23 || min > 59) return { ok: false, ms: fallbackMs };
    const iso = year + '-' + pad(+d[2]) + '-' + pad(+d[1]) + 'T' + pad(h) + ':' + pad(min) + ':00+07:00';
    const ms = Date.parse(iso);
    if (!isFinite(ms)) return { ok: false, ms: fallbackMs };
    return { ok: true, ms: ms };
  }

  function renderPreview(parsed) {
    const box = $('staffPreview');
    const warn = $('staffUnparsed');
    if (!box || !warn) return;
    const lines = []
      .concat(parsed.globalUnparsed || [])
      .concat((parsed.rows || []).reduce((all, row) => all.concat(row.unparsed || []), []));
    if (lines.length) {
      warn.hidden = false;
      warn.innerHTML = '<strong>อ่านบรรทัดเหล่านี้ไม่รู้เรื่อง</strong><p>แก้ในตาราง หรือแก้ข้อความแล้วกดอ่านข้อความอีกครั้ง</p><ul>' + lines.map(line => '<li>' + esc(line) + '</li>').join('') + '</ul>';
    } else {
      warn.hidden = true;
      warn.innerHTML = '';
    }
    if ($('staffDate')) $('staffDate').value = parsed.dateText || '';
    if ($('staffTime')) $('staffTime').value = parsed.timeText || '';
    const whenNote = $('staffWhenNote');
    if (whenNote) whenNote.textContent = parsed.timeSource === 'paste' ? 'ข้อความไม่มีวันเวลา ถ้าว่างไว้ ระบบใช้เวลาที่กดเผยแพร่' : 'วันเวลาจากข้อความ แก้ได้ถ้าอ่านผิด';
    if (!parsed.rows.length) {
      box.innerHTML = '';
      if ($('staffPublish')) $('staffPublish').hidden = true;
      return;
    }
    const label = labels();
    box.innerHTML = '<div class="staff-table-wrap"><table class="staff-table"><thead><tr><th>โซน</th><th>สถานะ</th><th>คิว / เลน</th><th>เรือ</th><th>เกท</th><th>DG</th></tr></thead><tbody>' +
      parsed.rows.map((row, i) => {
        const title = row.zones.map(z => esc(z) + (names()[z] ? ' ' + esc(names()[z]) : '')).join(' · ');
        const groupNote = row.zones.length > 1 ? '<div class="zname">กลุ่ม ' + esc(row.group) + '</div>' : '';
        const lanes = (row.lanes || []).map((lane, j) => '<div class="lane-edit" data-lane="' + j + '"><span class="lane-label">' + esc(lane.label) + '</span><label>จำนวนคัน<input data-lane-count inputmode="numeric" value="' + (lane.count == null ? '' : esc(lane.count)) + '" aria-label="จำนวนคัน ' + esc(lane.label) + '"></label><label>จุดต่อแถว<input data-lane-location value="' + esc(lane.location || '') + '" aria-label="จุดต่อแถว ' + esc(lane.label) + '"></label><label>สถานะแถว<input data-lane-state value="' + esc(lane.state || '') + '" aria-label="สถานะแถว ' + esc(lane.label) + '"></label></div>').join('') || '<p class="muted">ไม่มีจำนวนคิวในข้อความ</p>';
        const statusOpts = ['clear', 'busy', 'jam', 'unknown'].map(key => '<option value="' + key + '"' + (row.status === key ? ' selected' : '') + '>' + esc(label[key]) + '</option>').join('');
        const gateLanes = ((row.gates && row.gates.lanes) || []).map((lane, j) => '<div class="lane-edit" data-gate-lane="' + j + '"><label>รายละเอียดเกท<input data-gate-label value="' + esc(lane.label || '') + '"></label><label>จำนวนช่อง<input data-gate-count inputmode="numeric" value="' + (lane.count == null ? '' : esc(lane.count)) + '"></label></div>').join('');
        return '<tr data-i="' + i + '"' + ((row.unparsed && row.unparsed.length) ? ' class="is-partial"' : '') + '><td><strong>' + title + '</strong>' + groupNote + '<label class="staff-extra">หมายเหตุเพิ่ม<input data-extra value="" maxlength="140"></label></td><td><label class="visually-hidden" for="staffStatus' + i + '">สถานะ ' + esc(row.group) + '</label><select id="staffStatus' + i + '" data-status data-manual="0">' + statusOpts + '</select></td><td>' + lanes + '</td><td><label>จำนวน<input data-ships inputmode="numeric" value="' + (row.ships == null ? '' : esc(row.ships)) + '" aria-label="จำนวนเรือ ' + esc(row.group) + '"></label><label>หน่วย<input data-ship-unit value="' + esc(row.shipUnit || '') + '" aria-label="หน่วยเรือ ' + esc(row.group) + '"></label></td><td><label>เข้า<input data-gate-in inputmode="numeric" value="' + (row.gates && row.gates.in != null ? esc(row.gates.in) : '') + '" aria-label="เกทเข้า ' + esc(row.group) + '"></label><label>ออก<input data-gate-out inputmode="numeric" value="' + (row.gates && row.gates.out != null ? esc(row.gates.out) : '') + '" aria-label="เกทออก ' + esc(row.group) + '"></label>' + gateLanes + '</td><td><label class="visually-hidden" for="staffDg' + i + '">DG ' + esc(row.group) + '</label><textarea id="staffDg' + i + '" data-dg rows="3">' + esc(row.dg || '') + '</textarea></td></tr>';
      }).join('') + '</tbody></table></div>';
    if ($('staffPublish')) {
      $('staffPublish').hidden = false;
      $('staffPublish').disabled = false;
    }
    box.querySelectorAll('[data-status]').forEach(select => {
      select.addEventListener('change', () => { select.dataset.manual = '1'; });
    });
    box.querySelectorAll('[data-lane-count]').forEach(input => {
      input.addEventListener('input', () => {
        const tr = input.closest('tr');
        const select = tr && tr.querySelector('[data-status]');
        if (!select || select.dataset.manual === '1' || !window.YardTHConfig) return;
        const counts = [...tr.querySelectorAll('[data-lane-count]')].map(el => {
          const parsed = numOrBlank(el.value);
          return parsed.ok ? parsed.value : null;
        });
        select.value = window.YardTHConfig.statusFromCounts(counts);
      });
    });
  }

  function readStaffRows() {
    clearFlags($('staffPreview'));
    const errors = [];
    const rows = (staffState.rows || []).map((row, i) => {
      const tr = document.querySelector('#staffPreview tr[data-i="' + i + '"]');
      if (!tr) return row;
      const lanes = (row.lanes || []).map((lane, j) => {
        const box = tr.querySelector('[data-lane="' + j + '"]');
        const countEl = box.querySelector('[data-lane-count]');
        const parsed = numOrBlank(countEl.value);
        if (!parsed.ok) { flag(countEl, 'จำนวนคันต้องเป็นจำนวนเต็ม หรือเว้นว่าง'); errors.push(countEl); }
        return {
          key: lane.key,
          label: lane.label,
          count: parsed.ok ? parsed.value : lane.count,
          location: box.querySelector('[data-lane-location]').value.trim(),
          state: box.querySelector('[data-lane-state]').value.trim()
        };
      });
      const shipsEl = tr.querySelector('[data-ships]');
      const ships = numOrBlank(shipsEl.value);
      if (!ships.ok) { flag(shipsEl, 'จำนวนเรือต้องเป็นจำนวนเต็ม หรือเว้นว่าง'); errors.push(shipsEl); }
      const gateInEl = tr.querySelector('[data-gate-in]');
      const gateOutEl = tr.querySelector('[data-gate-out]');
      const gateIn = numOrBlank(gateInEl.value);
      const gateOut = numOrBlank(gateOutEl.value);
      if (!gateIn.ok) { flag(gateInEl, 'จำนวนเกทเข้าต้องเป็นจำนวนเต็ม หรือเว้นว่าง'); errors.push(gateInEl); }
      if (!gateOut.ok) { flag(gateOutEl, 'จำนวนเกทออกต้องเป็นจำนวนเต็ม หรือเว้นว่าง'); errors.push(gateOutEl); }
      const gateLanes = [...tr.querySelectorAll('[data-gate-lane]')].map(box => {
        const countEl = box.querySelector('[data-gate-count]');
        const parsed = numOrBlank(countEl.value);
        if (!parsed.ok) { flag(countEl, 'จำนวนช่องต้องเป็นจำนวนเต็ม หรือเว้นว่าง'); errors.push(countEl); }
        return { label: box.querySelector('[data-gate-label]').value.trim(), count: parsed.ok ? parsed.value : null };
      });
      const select = tr.querySelector('[data-status]');
      const derived = window.YardTHConfig ? window.YardTHConfig.statusFromCounts(lanes.map(lane => lane.count)) : row.status;
      const status = select.dataset.manual === '1' ? select.value : derived;
      if (select.dataset.manual !== '1') select.value = derived;
      return {
        zones: row.zones.slice(),
        group: row.group,
        format: row.format,
        lanes: lanes,
        ships: ships.ok ? ships.value : row.ships,
        shipUnit: tr.querySelector('[data-ship-unit]').value.trim(),
        gates: { in: gateIn.ok ? gateIn.value : null, out: gateOut.ok ? gateOut.value : null, lanes: gateLanes },
        dg: tr.querySelector('[data-dg]').value.trim(),
        extraNote: tr.querySelector('[data-extra]').value.trim(),
        unparsed: row.unparsed || [],
        status: status
      };
    });
    return { rows: rows, errors: errors };
  }

  function operationItems(row) {
    return summarize(row).split(' | ').filter(Boolean);
  }

  function fanOut(row, raw, t) {
    return row.zones.map(zone => ({
      id: (typeof makeId === 'function') ? makeId() : ('r-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      category: 'port',
      zone: zone,
      facility: (typeof labelOf === 'function') ? labelOf(zone) : ('โซน ' + zone),
      status: row.status,
      wait: null,
      note: summarize(row).slice(0, 500),
      source: 'staff',
      raw: String(raw || '').slice(0, 20000),
      details: {
        format: row.format,
        group: row.group,
        lanes: row.lanes,
        ships: row.ships,
        shipUnit: row.shipUnit,
        gates: row.gates,
        dg: row.dg,
        reportedAt: new Date(t).toISOString(),
        dateText: whenFields().date,
        timeText: whenFields().time,
        unparsed: row.unparsed,
        operationItems: operationItems(row),
        portNote: row.extraNote || row.dg || ''
      },
      t: t
    }));
  }

  function openStaffConfirm(rows, whenMs) {
    const label = labels();
    const reports = rows.reduce((all, row) => all.concat(fanOut(row, staffState.raw, whenMs)), []);
    const unknown = reports.filter(r => r.status === 'unknown');
    const unparsed = (staffState.globalUnparsed || []).concat(rows.reduce((all, row) => all.concat(row.unparsed || []), []));
    const body = $('staffConfirmBody');
    const bits = ['<p>จะเผยแพร่ ' + reports.length + ' จุด ให้คนขับเห็นบนหน้าสถานะ</p><ul>'];
    reports.forEach(report => {
      bits.push('<li>' + esc(zoneLabel(report.zone)) + ' · ' + esc(label[report.status] || report.status) + '</li>');
    });
    bits.push('</ul>');
    if (unknown.length) bits.push('<p class="field-hint">จุดที่ยังเป็นไม่ระบุจะไม่เปลี่ยนสีบนแผนที่ กลับไปเลือกสถานะได้</p>');
    if (unparsed.length) bits.push('<p class="field-hint">ยังมี ' + unparsed.length + ' บรรทัดที่อ่านไม่รู้เรื่อง ตรวจแล้วค่อยเผยแพร่ หรือกลับไปแก้</p>');
    body.innerHTML = bits.join('');
    const modal = $('staffConfirm');
    modal.hidden = false;
    $('staffConfirmBack').focus();
    modal.dataset.ready = '1';
    window.__yardthStaffPending = reports;
  }

  function closeStaffConfirm() {
    const modal = $('staffConfirm');
    if (modal) modal.hidden = true;
    window.__yardthStaffPending = null;
    if ($('staffPublish')) $('staffPublish').focus();
  }

  function publishStaff() {
    const reports = window.__yardthStaffPending || [];
    if (!reports.length) { closeStaffConfirm(); return; }
    const local = (typeof readLocal === 'function') ? readLocal() : [];
    local.push.apply(local, reports);
    if (typeof writeLocal === 'function' && !writeLocal(local)) {
      setStaffMsg('พื้นที่จัดเก็บในเบราว์เซอร์เต็ม เผยแพร่ไม่ได้', 'err');
      closeStaffConfirm();
      return;
    }
    if (typeof sendToSheets === 'function') {
      try { reports.forEach(report => sendToSheets(report)); }
      catch (e) { setStaffMsg('บันทึกในเครื่องแล้ว แต่ส่งขึ้นระบบไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่', 'err'); closeStaffConfirm(); return; }
    }
    closeStaffConfirm();
    setStaffMsg('เผยแพร่แล้ว ' + reports.length + ' จุด ดูได้ที่หน้าสถานการณ์ท่าเรือ', 'ok');
    if (typeof dots === 'function') dots();
    if (typeof render === 'function') render(reports[0].zone);
    if (typeof updateReportCount === 'function') updateReportCount();
    const msg = $('staffParseMsg');
    if (msg && msg.scrollIntoView) msg.scrollIntoView({ block: 'nearest' });
  }

  function parseStaff() {
    const text = $('staffText') ? $('staffText').value : '';
    clearFlags($('staffPanel'));
    if (!String(text).trim()) {
      setStaffMsg('วางข้อความก่อน แล้วค่อยกดอ่านข้อความ', 'err');
      if ($('staffText')) { $('staffText').classList.add('is-invalid'); $('staffText').focus(); }
      return;
    }
    if (!window.YardTHStaff || typeof window.YardTHStaff.parseStaffText !== 'function') {
      setStaffMsg('ตัวอ่านข้อความยังไม่พร้อม โหลดหน้านี้ใหม่', 'err');
      return;
    }
    const parsed = window.YardTHStaff.parseStaffText(text, { now: Date.now() });
    staffState = {
      raw: text,
      rows: parsed.rows,
      globalUnparsed: parsed.globalUnparsed || [],
      reportedAtMs: parsed.reportedAtMs,
      timeSource: parsed.timeSource
    };
    renderPreview(parsed);
    if (!parsed.rows.length) {
      setStaffMsg('ไม่พบโซนในข้อความ ตรวจรหัสเช่น B1, A2A3 หรือ B5 แล้วอ่านใหม่', 'err');
      return;
    }
    const partial = parsed.rows.some(row => row.unparsed && row.unparsed.length) || (parsed.globalUnparsed || []).length;
    setStaffMsg('อ่านได้ ' + parsed.rows.length + ' จุด' + (partial ? ' มีบางบรรทัดที่ต้องตรวจ' : '') + ' แก้ในตารางได้ แล้วกดตรวจสอบก่อนเผยแพร่', partial ? 'err' : 'ok');
  }

  function reviewStaff() {
    if (!staffState || !$('staffText') || $('staffText').value !== staffState.raw) {
      setStaffMsg('ข้อความเปลี่ยนแล้ว กดอ่านข้อความอีกครั้งก่อนเผยแพร่', 'err');
      return;
    }
    const read = readStaffRows();
    if (read.errors.length) {
      setStaffMsg('ยังเผยแพร่ไม่ได้ ตรวจช่องตัวเลขที่ทำเครื่องหมายไว้', 'err');
      read.errors[0].focus();
      return;
    }
    const when = editedWhen(staffState.reportedAtMs || Date.now());
    if (!when.ok) {
      setStaffMsg('วันเวลาไม่ถูกต้อง ใช้รูปแบบ 14/12/69 และ 21:00', 'err');
      if ($('staffDate')) $('staffDate').focus();
      return;
    }
    if (!read.rows.length) {
      setStaffMsg('ยังไม่มีจุดให้เผยแพร่ กดอ่านข้อความก่อน', 'err');
      return;
    }
    openStaffConfirm(read.rows, when.ms);
  }

  function bind() {
    if (!$('reportModes')) return;
    $('modeDriver').addEventListener('click', () => showMode('driver'));
    $('modeStaff').addEventListener('click', () => showMode('staff'));
    $('reportModes').addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const toStaff = event.key === 'ArrowRight';
      showMode(toStaff ? 'staff' : 'driver');
      $(toStaff ? 'modeStaff' : 'modeDriver').focus();
    });
    $('placePort').addEventListener('click', () => setPlace('port'));
    $('placeDepot').addEventListener('click', () => setPlace('depot'));
    if ($('rzone')) $('rzone').addEventListener('change', onDriverChange);
    document.querySelectorAll('#driverPanel input[name="st"]').forEach(el => el.addEventListener('change', onDriverChange));
    const more = $('moreDetails');
    if (more) more.addEventListener('click', () => {
      const extra = $('extraDetails');
      const open = extra.hidden;
      extra.hidden = !open;
      more.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        const first = extra.querySelector('input, textarea');
        if (first) first.focus();
      }
    });
    $('staffParse').addEventListener('click', parseStaff);
    $('staffPublish').addEventListener('click', reviewStaff);
    $('staffText').addEventListener('input', () => {
      $('staffText').classList.remove('is-invalid');
      if (staffState && $('staffText').value !== staffState.raw && $('staffPublish')) {
        $('staffPublish').disabled = true;
        setStaffMsg('ข้อความเปลี่ยนแล้ว กดอ่านข้อความอีกครั้งก่อนเผยแพร่', '');
      }
    });
    $('staffConfirmBack').addEventListener('click', closeStaffConfirm);
    $('staffConfirmGo').addEventListener('click', publishStaff);
    $('staffConfirm').addEventListener('click', event => { if (event.target === $('staffConfirm')) closeStaffConfirm(); });
    document.addEventListener('keydown', event => {
      const modal = $('staffConfirm');
      if (!modal || modal.hidden) return;
      if (event.key === 'Escape') { event.preventDefault(); closeStaffConfirm(); }
    });
  }

  if (document.getElementById('reportModes')) bind();
})();
