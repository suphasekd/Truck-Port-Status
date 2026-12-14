/* Shared status rules for driver reports and staff paste.
   Change the numbers here to retune คล่องตัว / ปานกลาง / หนาแน่น. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YardTHConfig = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var KNOWN_ZONES = ['A0','A1','A2','A3','A4','A5','B1','B2','B3','B4','B5','C0','C1','C2','C3','D1','D2','D3'];

  /* Short names from the Port Authority of Thailand operator list. */
  var TERMINAL_NAMES = {
    A0: 'LCMT',
    A1: 'NYK',
    A2: 'TLT',
    A3: 'ฮัทชิสัน',
    A4: 'อ่าวไทย',
    A5: 'นามยง',
    B1: 'LCB1',
    B2: 'เอเวอร์กรีน',
    B3: 'ESCO',
    B4: 'TIPS',
    B5: 'LCIT',
    C0: 'โรโร',
    C1: 'ฮัทชิสัน',
    C2: 'ฮัทชิสัน',
    C3: 'LCIT',
    D1: 'ฮัทชิสัน',
    D2: 'ฮัทชิสัน',
    D3: 'ฮัทชิสัน'
  };

  var STATUS_LABEL = {
    clear: 'คล่องตัว',
    busy: 'ปานกลาง',
    jam: 'หนาแน่น',
    unknown: 'ไม่ระบุ'
  };

  var STATUS_THRESHOLDS = {
    /* Busiest lane, in trucks. <= clearMax is คล่องตัว, <= busyMax is ปานกลาง, above is หนาแน่น. */
    clearMax: 10,
    busyMax: 25,
    /* If a driver report and a staff report for the same zone are this close, show the staff one. */
    preferStaffMs: 3 * 60 * 60 * 1000,
    driverCooldownMs: 60 * 1000
  };

  function statusFromCounts(counts, thresholds) {
    var rules = thresholds || STATUS_THRESHOLDS;
    var nums = (counts || []).filter(function (n) { return typeof n === 'number' && isFinite(n) && n >= 0; });
    if (!nums.length) return 'unknown';
    var max = Math.max.apply(null, nums);
    if (max <= rules.clearMax) return 'clear';
    if (max <= rules.busyMax) return 'busy';
    return 'jam';
  }

  return {
    KNOWN_ZONES: KNOWN_ZONES,
    TERMINAL_NAMES: TERMINAL_NAMES,
    STATUS_LABEL: STATUS_LABEL,
    STATUS_THRESHOLDS: STATUS_THRESHOLDS,
    statusFromCounts: statusFromCounts
  };
});
