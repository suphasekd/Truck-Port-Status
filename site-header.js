(() => {
  if (!document.querySelector('link[data-yd-font]')) {
    const font = document.createElement('link');
    font.rel = 'stylesheet';
    font.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;500;600;700&display=swap';
    font.setAttribute('data-yd-font', '1');
    document.head.appendChild(font);
  }

  if (!document.querySelector('.site-footer')) {
    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.innerHTML = '<div class="site-footer-inner"><strong>YARDTH.COM</strong><nav aria-label="ท้ายหน้า"><a href="TruckPort_Status_updated.html">หน้าหลัก</a><a href="YardTH_Port.html">สถานการณ์ท่าเรือ</a><a href="YardTH_ICD.html">ลานตู้</a><a href="YardTH_Report.html">รายงาน</a><a href="YardTH_Report.html?mode=staff">วางข้อความเจ้าหน้าที่</a><a href="YardTH_News.html">ข่าวสาร</a><a href="YardTH_Customs.html">รหัสศุลกากร</a></nav><p>สถานะมาจากคนขับและเจ้าหน้าที่ ใช้ประกอบการเดินทาง และควรโทรยืนยันก่อนออกเดินทาง</p></div>';
    document.body.appendChild(footer);
  }

  const menuToggle = document.getElementById('systemMenuToggle');
  const systemMenu = document.getElementById('systemMenu');
  if (!menuToggle || !systemMenu) return;

  function closeSystemMenu() {
    systemMenu.hidden = true;
    menuToggle.setAttribute('aria-expanded', 'false');
    menuToggle.setAttribute('aria-label', 'เปิดเมนูระบบ');
  }

  document.querySelectorAll('a.header-report').forEach(link => {
    link.textContent = 'รายงานสถานการณ์';
  });

  document.querySelectorAll('.primary-nav, .system-menu').forEach(nav => {
    const fileOf = link => (link.getAttribute('href') || '').split('?')[0];
    if (nav.classList.contains('primary-nav') && !nav.dataset.tidied) {
      nav.dataset.tidied = '1';
      [...nav.querySelectorAll(':scope > a')].forEach(link => {
        if (/YardTH_Report\.html$/.test(fileOf(link))) link.remove();
      });
      const moreLinks = [...nav.querySelectorAll(':scope > a')].filter(link => /YardTH_News\.html|YardTH_Customs\.html/.test(fileOf(link)));
      let staff = [...nav.querySelectorAll('a')].find(link => (link.getAttribute('href') || '').indexOf('mode=staff') >= 0);
      if (!staff) {
        staff = document.createElement('a');
        staff.href = 'YardTH_Report.html?mode=staff';
        staff.textContent = 'วางข้อความเจ้าหน้าที่';
      }
      nav.appendChild(staff);
      if (moreLinks.length && !nav.querySelector('.nav-more')) {
        const details = document.createElement('details');
        details.className = 'nav-more';
        const summary = document.createElement('summary');
        summary.textContent = 'เพิ่มเติม';
        const panel = document.createElement('div');
        panel.className = 'nav-more-panel';
        moreLinks.forEach(link => panel.appendChild(link));
        details.append(summary, panel);
        nav.appendChild(details);
      }
      return;
    }
    if ([...nav.querySelectorAll('a')].some(link => (link.getAttribute('href') || '').indexOf('mode=staff') >= 0)) return;
    const link = document.createElement('a');
    link.href = 'YardTH_Report.html?mode=staff';
    link.textContent = 'วางข้อความเจ้าหน้าที่';
    nav.appendChild(link);
  });

  menuToggle.addEventListener('click', event => {
    event.stopPropagation();
    systemMenu.hidden = !systemMenu.hidden;
    menuToggle.setAttribute('aria-expanded', String(!systemMenu.hidden));
    menuToggle.setAttribute('aria-label', systemMenu.hidden ? 'เปิดเมนูระบบ' : 'ปิดเมนูระบบ');
  });
  systemMenu.addEventListener('click', event => {
    if (event.target.closest('a')) closeSystemMenu();
  });
  document.addEventListener('click', event => {
    if (!systemMenu.hidden && !event.target.closest('.head-actions')) closeSystemMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !systemMenu.hidden) {
      closeSystemMenu();
      menuToggle.focus();
    }
  });
})();
