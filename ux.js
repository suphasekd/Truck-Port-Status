(() => {
  const $ = id => document.getElementById(id);
  const page = document.body.dataset.page || (document.body.classList.contains('home-page') ? 'home' : document.body.classList.contains('news-page') ? 'news' : '');
  const LABEL = {clear:'คล่องตัว', busy:'ปานกลาง', jam:'หนาแน่น'};

  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'content';
  if (main) main.tabIndex = -1;

  const skip = document.createElement('a');
  skip.className = 'skip-link';
  skip.href = '#content';
  skip.textContent = 'ข้ามไปยังเนื้อหา';
  document.body.prepend(skip);

  const summary = $('summary');
  if (summary) summary.setAttribute('aria-label', 'สรุปสถานะรถจากรายงานผู้ใช้');

  const sync = $('syncStatus');
  if (sync) {
    sync.setAttribute('role', 'status');
    sync.setAttribute('aria-live', 'polite');
    const bar = sync.parentElement;
    if (bar) bar.classList.add('sync-bar');
  }
  if ($('syncRetry') && typeof syncFromSheet === 'function') {
    $('syncRetry').addEventListener('click', () => syncFromSheet(true));
  }

  function paintSync() {
    if (!sync) return;
    const offline = sync.classList.contains('offline');
    const online = sync.classList.contains('online');
    const retry = $('syncRetry');
    if (retry) retry.hidden = !offline;
    const live = document.querySelector('.live-label');
    if (live) {
      live.classList.toggle('is-offline', offline);
      live.classList.toggle('is-online', online);
      live.classList.toggle('is-pending', !offline && !online);
      live.title = sync.textContent || '';
    }
    if (main) main.setAttribute('aria-busy', (!online && !offline) ? 'true' : 'false');
  }
  if (sync) {
    new MutationObserver(paintSync).observe(sync, {attributes:true, childList:true, characterData:true, subtree:true});
    paintSync();
  }

  document.querySelectorAll('.legend .swatch').forEach(sw => {
    const bg = sw.getAttribute('style') || '';
    if (bg.includes('--jam')) sw.dataset.legend = 'jam';
    else if (bg.includes('--busy')) sw.dataset.legend = 'busy';
    else if (bg.includes('--clear')) sw.dataset.legend = 'clear';
  });

  const path = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const here = name => {
    const file = name.split('?')[0].toLowerCase();
    const wantsStaff = (name.split('?')[1] || '').indexOf('mode=staff') >= 0;
    const onStaff = new URLSearchParams(location.search).get('mode') === 'staff';
    if (file === 'yardth_report.html' && wantsStaff !== onStaff) return false;
    if (file === path) return true;
    if ((path === 'index.html' || path === '') && file === 'truckport_status_updated.html') return true;
    if (path === 'truckport_status_updated.html' && (file === 'index.html' || file === 'truckport_status_updated.html')) return true;
    return false;
  };
  document.querySelectorAll('.primary-nav a, .system-menu a, .header-home, .header-report').forEach(a => {
    if (here(a.getAttribute('href') || '')) a.setAttribute('aria-current', 'page');
  });

  const help = document.createElement('div');
  help.className = 'ux-modal';
  help.id = 'uxHelp';
  help.hidden = true;
  help.innerHTML = '<div class="ux-modal-box" role="dialog" aria-modal="true" aria-labelledby="uxHelpTitle"><h2 id="uxHelpTitle">วิธีใช้</h2><ul><li>สีบนแผนผัง: แดงลายทแยงคือหนาแน่น, เหลืองลายตรงคือปานกลาง, เขียวคือคล่องตัว, เทาคือยังไม่มีรายงานใน 3 ชั่วโมง</li><li>สถานะมาจากคนขับที่ช่วยกันรายงาน ใช้ประกอบการเดินทาง และควรโทรยืนยันก่อนออกเดินทาง</li><li>รายงานที่เก่ากว่า 3 ชั่วโมงจะไม่ถูกใช้เป็นสถานะปัจจุบัน</li><li>หน้ารายงานมีสองทาง: คนขับแตะโซนแล้วแตะสถานะ หรือเจ้าหน้าที่วางข้อความจากไลน์ ตรวจตาราง แล้วยืนยันก่อนเผยแพร่</li><li>ถ้าคนขับส่งผิด รอ 1 นาที แล้วส่งสถานะที่ถูกต้องอีกครั้ง ระบบใช้รายงานล่าสุดของจุดนั้น และถ้ารายงานเจ้าหน้าที่มาใกล้กันจะใช้ของเจ้าหน้าที่</li><li>รหัสศุลกากรกด “คัดลอก” ได้ ทั้งฝั่งนำเข้า (Discharge) และฝั่งส่งออก (Load)</li><li>แป้นพิมพ์: <span class="kbd">/</span> ไปช่องค้นหา, <span class="kbd">?</span> เปิดวิธีใช้นี้, <span class="kbd">Esc</span> ปิดหน้าต่าง, <span class="kbd">Enter</span> เปิดแถวในตาราง</li></ul><div class="ux-actions"><button type="button" class="btn" id="uxHelpClose">ปิด</button></div></div>';
  document.body.appendChild(help);

  const confirmBox = document.createElement('div');
  confirmBox.className = 'ux-modal';
  confirmBox.id = 'uxConfirm';
  confirmBox.hidden = true;
  confirmBox.innerHTML = '<div class="ux-modal-box" role="dialog" aria-modal="true" aria-labelledby="uxConfirmTitle"><h2 id="uxConfirmTitle">ยืนยันการส่งรายงาน</h2><p>รายงานนี้จะแสดงให้คนขับคนอื่นเห็น</p><ul id="uxConfirmList"></ul><p class="muted">ถ้าส่งผิด รอ 1 นาที แล้วส่งสถานะที่ถูกต้องอีกครั้ง</p><div class="ux-actions"><button type="button" class="secondary" id="uxConfirmCancel">ยกเลิก</button><button type="button" class="btn" id="uxConfirmOk">ส่งรายงาน</button></div></div>';
  document.body.appendChild(confirmBox);

  let helpReturn = null;
  let confirmReturn = null;
  let confirmProceed = null;

  function openHelp() {
    helpReturn = document.activeElement;
    help.hidden = false;
    $('uxHelpClose').focus();
  }
  function closeHelp() {
    help.hidden = true;
    if (helpReturn && helpReturn.focus) helpReturn.focus();
  }
  function closeConfirm(run) {
    confirmBox.hidden = true;
    const proceed = confirmProceed;
    confirmProceed = null;
    if (run && proceed) proceed();
    else if (confirmReturn && confirmReturn.focus) confirmReturn.focus();
  }

  $('uxHelpClose').addEventListener('click', closeHelp);
  help.addEventListener('click', e => { if (e.target === help) closeHelp(); });
  $('uxConfirmCancel').addEventListener('click', () => closeConfirm(false));
  $('uxConfirmOk').addEventListener('click', () => closeConfirm(true));
  confirmBox.addEventListener('click', e => { if (e.target === confirmBox) closeConfirm(false); });

  function trap(modal, event) {
    if (event.key !== 'Tab' || modal.hidden) return;
    const nodes = [...modal.querySelectorAll('button, a[href], input, select, textarea')].filter(el => !el.disabled && el.getClientRects().length);
    if (!nodes.length) return;
    const first = nodes[0], last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  help.addEventListener('keydown', e => trap(help, e));
  confirmBox.addEventListener('keydown', e => trap(confirmBox, e));

  const actions = document.querySelector('.site-header .head-actions');
  if (actions && !$('uxHelpOpen')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'help-toggle';
    btn.id = 'uxHelpOpen';
    btn.textContent = 'วิธีใช้';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.addEventListener('click', openHelp);
    actions.prepend(btn);
  }
  const menu = $('systemMenu');
  if (menu && !$('uxHelpMenu')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'help-menu';
    btn.id = 'uxHelpMenu';
    btn.textContent = 'วิธีใช้';
    btn.addEventListener('click', () => {
      menu.hidden = true;
      const toggle = $('systemMenuToggle');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
      openHelp();
    });
    menu.prepend(btn);
  }

  window.yardthGate = function (reports, proceed) {
    const list = $('uxConfirmList');
    list.replaceChildren();
    (reports || []).forEach(report => {
      const li = document.createElement('li');
      const status = LABEL[report.status] || report.status || '';
      const wait = report.wait != null ? ' · รอ ' + report.wait + ' นาที' : '';
      const note = report.note ? ' · ' + report.note : '';
      li.textContent = (report.facility || report.zone || 'จุดที่เลือก') + ' · ' + status + wait + note;
      list.appendChild(li);
    });
    const msg = $('msg');
    if (msg) { msg.textContent = ''; msg.className = 'msg'; }
    confirmProceed = proceed;
    confirmReturn = document.activeElement;
    confirmBox.hidden = false;
    $('uxConfirmCancel').focus();
  };

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!confirmBox.hidden) { event.preventDefault(); closeConfirm(false); return; }
      if (!help.hidden) { event.preventDefault(); closeHelp(); }
      return;
    }
    const typing = event.target && (event.target.closest('input, textarea, select, [contenteditable="true"]'));
    if (!typing && event.key === '?' ) { event.preventDefault(); openHelp(); return; }
    if (!typing && event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      const candidates = ['quickSearchInput','depotSearch','portCodeSearch','zoneJump','rzone'].map($).filter(el => el && el.getClientRects().length && !el.disabled);
      if (candidates[0]) { event.preventDefault(); candidates[0].focus(); if (candidates[0].select) candidates[0].select(); }
    }
    if ((event.key === 'Enter' || event.key === ' ') && event.target && event.target.closest) {
      const row = event.target.closest('#portTable tr[data-z], #icdTable tr[data-z]');
      if (row) { event.preventDefault(); row.click(); }
    }
    if (event.key === 'Enter' && !event.shiftKey && event.target && event.target.closest && event.target.closest('#reportAnchor')) {
      const field = event.target;
      if (field.tagName === 'TEXTAREA' && !event.ctrlKey && !event.metaKey) return;
      if (field.tagName === 'SELECT') return;
      if (field.tagName === 'INPUT' || field.tagName === 'TEXTAREA') {
        event.preventDefault();
        $('send') && $('send').click();
      }
    }
  });

  function armTables() {
    document.querySelectorAll('#portTable tr[data-z], #icdTable tr[data-z]').forEach(row => {
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
      if (!row.getAttribute('aria-label')) row.setAttribute('aria-label', 'ดูรายละเอียด ' + row.innerText.replace(/\s+/g, ' ').trim().slice(0, 90));
    });
  }
  ['portTable','icdTable'].forEach(id => {
    const box = $(id);
    if (box) new MutationObserver(armTables).observe(box, {childList:true, subtree:true});
  });
  armTables();

  const depotModal = $('depotModal');
  if (depotModal) {
    depotModal.setAttribute('role', 'dialog');
    depotModal.setAttribute('aria-modal', 'true');
    if ($('selM')) depotModal.setAttribute('aria-labelledby', 'selM');
    let opener = document.body;
    document.addEventListener('focusin', () => { if (depotModal.hidden) opener = document.activeElement; });
    depotModal.addEventListener('keydown', event => trap(depotModal, event));
    new MutationObserver(() => {
      if (depotModal.hidden && opener && opener.focus && !depotModal.contains(opener)) opener.focus();
    }).observe(depotModal, {attributes:true, attributeFilter:['hidden']});
  }

  const msg = $('msg');
  if (msg) {
    let lastMsg = '';
    new MutationObserver(() => {
      const signature = msg.className + '|' + msg.textContent;
      if (signature === lastMsg) return;
      lastMsg = signature;
      const role = msg.classList.contains('err') ? 'alert' : 'status';
      if (msg.getAttribute('role') !== role) msg.setAttribute('role', role);
      if (!msg.classList.contains('err')) return;
      if (msg.textContent.includes('สถานะรถ')) {
        const box = document.querySelector('#sharedStatusPicker .opts') || document.querySelector('#reportAnchor .opts');
        if (box) { box.tabIndex = -1; box.focus(); }
      }
      if (msg.getClientRects().length) msg.scrollIntoView({block:'nearest'});
    }).observe(msg, {attributes:true, childList:true, characterData:true, subtree:true});
  }

  function bindCounters(root) {
    (root || document).querySelectorAll('input[maxlength], textarea[maxlength]').forEach(field => {
      if (field.dataset.countBound) return;
      if (!field.closest('#reportAnchor, .port-report-zone')) return;
      field.dataset.countBound = '1';
      const counter = document.createElement('div');
      counter.className = 'char-count';
      const max = Number(field.getAttribute('maxlength'));
      const update = () => {
        counter.textContent = field.value.length + '/' + max;
        counter.classList.toggle('is-full', field.value.length >= max - 10);
      };
      field.addEventListener('input', update);
      field.insertAdjacentElement('afterend', counter);
      update();
    });
  }
  bindCounters(document);
  const reportFields = $('portReportFields');
  if (reportFields) new MutationObserver(() => bindCounters(reportFields)).observe(reportFields, {childList:true, subtree:true});

  document.addEventListener('input', event => {
    const field = event.target;
    if (!field.classList || !field.classList.contains('is-invalid')) return;
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
    const host = field.closest('label') || field;
    const error = host.nextElementSibling;
    if (error && error.classList.contains('field-error')) error.remove();
  });
  document.addEventListener('change', event => {
    const field = event.target;
    if (!field.classList || !field.classList.contains('is-invalid')) return;
    field.classList.remove('is-invalid');
    field.removeAttribute('aria-invalid');
    const host = field.closest('label') || field;
    const error = host.nextElementSibling;
    if (error && error.classList.contains('field-error')) error.remove();
  });

  document.addEventListener('click', async event => {
    const button = event.target.closest && event.target.closest('[data-copy]');
    if (!button) return;
    const value = button.getAttribute('data-copy') || '';
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = 'คัดลอกแล้ว';
    } catch (error) {
      button.textContent = 'คัดลอกไม่ได้';
    }
    setTimeout(() => { button.textContent = 'คัดลอก'; }, 1400);
  });

  const statusLabel = document.querySelector('#sharedStatusPicker > label') || [...document.querySelectorAll('label')].find(el => el.textContent.trim().startsWith('สถานะตอนนี้'));
  const statusOpts = document.querySelector('#sharedStatusPicker .opts') || document.querySelector('#reportAnchor .opts');
  if (statusOpts && !statusOpts.getAttribute('role')) {
    statusOpts.setAttribute('role', 'radiogroup');
    if (statusLabel) {
      if (!statusLabel.id) statusLabel.id = 'statusLabel';
      if (!statusLabel.textContent.includes('จำเป็น')) statusLabel.append(' (จำเป็น)');
      statusOpts.setAttribute('aria-labelledby', statusLabel.id);
    }
  }
  const send = $('send');
  if (send && !send.getAttribute('type')) send.type = 'button';

  const zonePicker = $('portZonePicker');
  if (zonePicker && !$('reportModes')) {
    zonePicker.setAttribute('role', 'group');
    zonePicker.setAttribute('aria-label', 'เลือกโซนท่าเรือแหลมฉบัง เลือกได้หลายโซน');
  }

  if (page === 'report' && $('portZonePicker') && !$('reportModes')) {
    const hint = document.createElement('p');
    hint.className = 'field-hint';
    hint.id = 'reportModeHint';
    const tools = document.createElement('div');
    tools.className = 'report-tools';
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'secondary';
    clearBtn.id = 'clearZones';
    clearBtn.textContent = 'ล้างโซนที่เลือก';
    clearBtn.hidden = true;
    tools.appendChild(clearBtn);
    $('portZonePicker').insertAdjacentElement('afterend', tools);
    $('portZonePicker').insertAdjacentElement('beforebegin', hint);
    function paintReportMode() {
      const selected = document.querySelectorAll('input[name="portzone"]:checked').length;
      const depot = $('rzone');
      clearBtn.hidden = selected === 0;
      if (depot && depot.disabled) hint.textContent = 'กำลังรายงานโซนท่าเรือ เอาเครื่องหมายถูกออก ถ้าต้องการเปลี่ยนไปรายงานลานตู้';
      else if (depot && depot.value) hint.textContent = 'กำลังรายงานลานตู้ ถ้าต้องการรายงานโซนท่าเรือ ให้เปลี่ยนลานตู้กลับเป็น “ไม่เลือกลานตู้”';
      else hint.textContent = 'เลือกอย่างใดอย่างหนึ่ง: ติ๊กโซนท่าเรือ (ส่งได้หลายโซน) หรือเลือกลานตู้ด้านล่าง';
      if (depot) depot.setAttribute('aria-describedby', 'reportModeHint');
    }
    document.addEventListener('change', event => {
      if (event.target && (event.target.name === 'portzone' || event.target.id === 'rzone')) paintReportMode();
    });
    clearBtn.addEventListener('click', () => {
      document.querySelectorAll('input[name="portzone"]').forEach(el => { el.checked = false; });
      if (typeof updateManualStatusControls === 'function') updateManualStatusControls();
      paintReportMode();
      const first = document.querySelector('#portZonePicker input');
      if (first) first.focus();
    });
    if ($('rzone')) new MutationObserver(paintReportMode).observe($('rzone'), {attributes:true, attributeFilter:['disabled']});
    paintReportMode();
  }

  if (page === 'port') {
    const head = document.querySelector('#portSystem .cardhead');
    if (head && !$('zoneJump')) {
      const wrap = document.createElement('label');
      wrap.className = 'zone-jump';
      wrap.textContent = 'เลือกโซน';
      const select = document.createElement('select');
      select.id = 'zoneJump';
      document.querySelectorAll('#portSystem .zone').forEach(button => {
        const option = document.createElement('option');
        option.value = button.dataset.zone;
        option.textContent = button.dataset.zone;
        select.appendChild(option);
      });
      const selected = document.querySelector('#portSystem .zone.sel');
      if (selected) select.value = selected.dataset.zone;
      select.addEventListener('change', () => { if (typeof render === 'function') render(select.value); });
      wrap.appendChild(select);
      head.appendChild(wrap);
      const requested = new URLSearchParams(location.search).get('zone');
      if (requested && typeof render === 'function') {
        const shown = (document.getElementById('selBig')?.textContent || '').trim();
        if (shown !== requested) render(requested);
        if ([...select.options].some(option => option.value === requested)) select.value = requested;
      }
      if (typeof render === 'function') {
        const original = render;
        window.render = function (zone) {
          const result = original(zone);
          const current = document.querySelector('#portSystem .zone.sel');
          if (current && $('zoneJump')) $('zoneJump').value = current.dataset.zone;
          document.querySelectorAll('.zone').forEach(button => button.setAttribute('aria-pressed', button.classList.contains('sel') ? 'true' : 'false'));
          return result;
        };
      }
    }
  }

  if (page === 'customs') {
    const tools = document.querySelector('#customsCodes .search-tools');
    if (tools && !$('customsHint')) {
      const hint = document.createElement('p');
      hint.className = 'search-hint';
      hint.id = 'customsHint';
      hint.textContent = 'พิมพ์รหัสเช่น 2811 หรือชื่อสถานที่ ผลจะแสดงแยกฝั่งนำเข้าและฝั่งส่งออก หรือกดแสดงทั้งหมด';
      tools.insertAdjacentElement('afterend', hint);
    }
    const results = $('portCodeResults');
    const syncHint = () => { if ($('customsHint') && results) $('customsHint').hidden = !results.hidden; };
    if (typeof renderPortCodes === 'function') {
      const original = renderPortCodes;
      window.renderPortCodes = function () { const result = original(); syncHint(); return result; };
    }
    syncHint();
  }

  if (page === 'icd') {
    const body = document.querySelector('#icdDepots .section-body');
    const results = $('depotResults');
    if (body && results && !$('depotExpand')) {
      const tools = document.createElement('div');
      tools.className = 'report-tools';
      const expand = document.createElement('button');
      expand.type = 'button';
      expand.className = 'secondary';
      expand.id = 'depotExpand';
      expand.textContent = 'ขยายทั้งหมด';
      const collapse = document.createElement('button');
      collapse.type = 'button';
      collapse.className = 'secondary';
      collapse.id = 'depotCollapse';
      collapse.textContent = 'ย่อทั้งหมด';
      tools.append(expand, collapse);
      results.before(tools);
      const groups = () => document.querySelectorAll('#depotResults .depot-group');
      expand.addEventListener('click', () => groups().forEach(group => { group.open = true; }));
      collapse.addEventListener('click', () => groups().forEach(group => { group.open = false; }));
    }
    const firstGroup = document.querySelector('#depotResults .depot-group');
    if (firstGroup && !document.querySelector('#depotResults .depot-group[open]')) firstGroup.open = true;

    try {
      const params = new URLSearchParams(location.search);
      const requested = params.get('zone') || params.get('q') || '';
      if (requested && typeof isICD === 'function' && isICD(requested) && typeof openDepot === 'function') {
        const input = $('depotSearch');
        if (input && input.value === requested) {
          input.value = '';
          depotQ = '';
          if (typeof renderDepots === 'function') renderDepots();
          const again = document.querySelector('#depotResults .depot-group');
          if (again) again.open = true;
        }
        openDepot(requested);
      }
    } catch (error) {}
  }

  const searchMessage = $('quickSearchMessage');
  if (searchMessage) searchMessage.tabIndex = -1;
})();
