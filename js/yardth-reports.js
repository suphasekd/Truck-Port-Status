/* Read source/raw on old and new rows, prefer a nearby staff report, and show its detail. */
(function () {
  if (typeof normalizeReport !== 'function' || typeof latest !== 'function') return;
  const preferMs = (window.YardTHConfig && YardTHConfig.STATUS_THRESHOLDS && YardTHConfig.STATUS_THRESHOLDS.preferStaffMs) || (3 * 60 * 60 * 1000);
  const baseNormalize = normalizeReport;

  normalizeReport = function (r) {
    if (!r || !r.zone) return null;
    const source = r.source === 'staff' ? 'staff' : 'driver';
    let row = baseNormalize(r);
    if (!row && source === 'staff' && (r.status === 'unknown' || r.status === '' || r.status == null)) {
      row = baseNormalize(Object.assign({}, r, { status: 'clear' }));
      if (row) row.status = 'unknown';
    }
    if (!row) return null;
    row.source = source;
    row.raw = typeof r.raw === 'string' ? r.raw : '';
    return row;
  };

  latest = function (z) {
    const rows = zoneReports(z).filter(r => Date.now() - r.t < STALE);
    if (!rows.length) return null;
    const newest = rows[rows.length - 1];
    if (newest.source === 'staff') return newest;
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i].source === 'staff' && newest.t - rows[i].t <= preferMs) return rows[i];
    }
    return newest;
  };

  function statusText(status) {
    if (typeof LABEL !== 'undefined' && LABEL[status]) return LABEL[status];
    if (status === 'unknown') return 'ไม่ระบุ';
    return status || '';
  }
  function clock(t) {
    try { return new Date(t).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function badge(r) {
    return r && r.source === 'staff' ? '<span class="staff-badge">ยืนยันโดยเจ้าหน้าที่</span>' : '';
  }
  function staffBits(d) {
    if (!d || typeof esc !== 'function') return '';
    const parts = [];
    (Array.isArray(d.lanes) ? d.lanes : []).forEach(lane => {
      if (!lane) return;
      const bits = [];
      if (lane.count != null && lane.count !== '') bits.push(lane.count + ' คัน');
      if (lane.location) bits.push(lane.location);
      if (lane.state) bits.push(lane.state);
      parts.push('<div class="preview-item"><b>' + esc(bits.join(' · ') || '-') + '</b>' + esc(lane.label || 'เลน') + '</div>');
    });
    if (d.ships != null && d.ships !== '') parts.push('<div class="preview-item"><b>' + esc(d.ships) + ' ' + esc(d.shipUnit || 'ลำ') + '</b>เรือปฏิบัติงาน</div>');
    const gates = d.gates || {};
    if (gates.in != null || gates.out != null) {
      const g = [];
      if (gates.in != null) g.push('เข้า ' + gates.in + ' ช่อง');
      if (gates.out != null) g.push('ออก ' + gates.out + ' ช่อง');
      parts.push('<div class="preview-item"><b>' + esc(g.join(' · ')) + '</b>เปิดเกท</div>');
    }
    (gates.lanes || []).forEach(lane => {
      const text = (lane.count != null ? lane.count + ' ช่อง' : '') + (lane.label ? (lane.count != null ? ' · ' : '') + lane.label : '');
      if (text) parts.push('<div class="preview-item"><b>' + esc(text) + '</b>เกทรายเลน</div>');
    });
    if (d.dg) parts.push('<div class="preview-item"><b>' + esc(d.dg) + '</b>DG สินค้าอันตราย</div>');
    if (!parts.length) return '';
    return '<div class="truck-detail"><strong>รายละเอียดจากเจ้าหน้าที่</strong><div class="preview-grid">' + parts.join('') + '</div></div>';
  }

  if (typeof repHTML === 'function') {
    const baseRep = repHTML;
    repHTML = function (r) {
      if (r && r.source === 'staff') {
        const wait = r.wait != null && typeof fmtWait === 'function' ? '<span class="rep-wait">รอ ' + esc(fmtWait(r.wait)) + '</span>' : '';
        return '<div class="rep"><div class="rep-top">' + badge(r) + '<span><i class="dot ' + esc(r.status) + '"></i><b>' + esc(statusText(r.status)) + '</b></span>' + wait + '<span class="rep-time">อัปเดต ' + esc(clock(r.t)) + ' น. · ' + esc(ago(r.t)) + '</span></div>' + staffBits(r.details) + (r.note ? '<div class="rep-note">' + esc(r.note) + '</div>' : '') + '</div>';
      }
      return baseRep(r).replace(/<span class="rep-time">[^<]*<\/span>/, '<span class="rep-time">อัปเดต ' + clock(r.t) + ' น. · ' + ago(r.t) + '</span>');
    };
  }

  if (typeof dotStatus === 'function') {
    dotStatus = function (r) {
      if (!r) return 'ยังไม่มีรายงานล่าสุด';
      const wait = r.wait != null && typeof fmtWait === 'function' ? ' · รอ ' + fmtWait(r.wait) : '';
      const who = r.source === 'staff' ? ' · ยืนยันโดยเจ้าหน้าที่' : '';
      return '<i class="dot ' + esc(r.status) + '"></i>' + esc(statusText(r.status)) + wait + who + ' · อัปเดต ' + esc(clock(r.t)) + ' น. (' + esc(ago(r.t)) + ')';
    };
  }

  if (typeof dots === 'function') {
    const baseDots = dots;
    dots = function () {
      const result = baseDots();
      document.querySelectorAll('.zone').forEach(button => {
        const report = latest(button.dataset.zone);
        if (!report) return;
        if (report.status === 'unknown') button.removeAttribute('data-status');
        const who = report.source === 'staff' ? ' · ยืนยันโดยเจ้าหน้าที่' : '';
        const text = 'โซน ' + button.dataset.zone + ' · ' + statusText(report.status) + ' · อัปเดต ' + clock(report.t) + ' น.' + who;
        button.title = text;
        button.setAttribute('aria-label', text);
      });
      return result;
    };
  }

  if (typeof dashboard === 'function') {
    const baseDashboard = dashboard;
    dashboard = function (kind) {
      baseDashboard(kind);
      const table = document.getElementById((kind === 'icd' ? 'icd' : 'port') + 'Table');
      if (!table) return;
      table.querySelectorAll('tr[data-z]').forEach(tr => {
        const report = latest(tr.dataset.z);
        if (!report) return;
        const cells = tr.children;
        if (report.source === 'staff' && cells[2] && !cells[2].querySelector('.staff-badge')) {
          cells[2].insertAdjacentHTML('beforeend', ' <span class="staff-badge">ยืนยันโดยเจ้าหน้าที่</span>');
        }
        if (cells[4]) cells[4].textContent = clock(report.t) + ' น. · ' + ago(report.t);
      });
    };
  }

  if (typeof invalidate === 'function') invalidate();
  if (typeof dots === 'function') dots();
  if (typeof render === 'function' && typeof cur !== 'undefined') {
    try { render(cur); } catch (e) {}
  }
})();
