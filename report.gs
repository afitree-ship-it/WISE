/* ================================================================== */
/* หน้าสรุป กราฟ และการจัดแท็บในชีต                                         */
/*                                                                    */
/* วิธีใช้: เมนู WISE ในชีต → "จัดหน้าชีตใหม่ (สรุป กราฟ รายชื่อ)"                */
/* สั่งซ้ำได้เสมอ ข้อมูลนักศึกษาไม่หาย และปีกับเทอมที่เลือกไว้ยังอยู่                  */
/*                                                                    */
/* ตัวเลขและกราฟเป็นสูตรที่อ่านจากแท็บ "ข้อมูลการฝึก" จึงเปลี่ยนตามเองทันที         */
/* ไฟล์นี้ไม่เกี่ยวกับการทำงานของเว็บ ถ้าลบออก เว็บยังใช้ได้ตามปกติ                   */
/* ================================================================== */

var REPORT_TABS = { summary: "สรุป", list: "รายชื่อ", guide: "คู่มือ", calc: "_คำนวณ" };
var SUPERVISOR_TAB = ["อาจารย์นิเทศ", "Supervisors"];
// แท็บของเว็บรุ่นเก่า ระบบตอนนี้ไม่ได้ใช้ จึงซ่อนไว้เฉย ๆ ไม่ลบ
var OLD_TABS = ["StudentAuth", "translate", "uploadForm", "auth", "news", "รูปภาพโลโก้"];

var ALL_YEARS = "ทุกปี", ALL_TERMS = "ทุกเทอม", TERM_CHOICES = ["1", "2"];
var FONT = "Sarabun";
var INK = "#2a0a17", SOFT_INK = "#6b5a62", MAROON = "#630330", GOLD = "#D4AF37", CREAM = "#faf8f5", LINE = "#e7dfd9", PICK = "#fff6d6";
// สีของกราฟ ตรวจแล้วว่าคนตาบอดสีแยกออก
var TYPE_COLORS = ["#0c87c4", "#b8408f"], TERM_COLORS = ["#c9809d", "#630330"];

/* ------------------------------------------------------------------ */
/* คำสั่งในเมนู WISE                                                     */
/* ------------------------------------------------------------------ */

function buildReport() {
  // แท็บจะเปลี่ยนเป็นชื่อไทย ซึ่งระบบรุ่นเก่าอ่านไม่ออก จึงต้องรอให้รุ่นนี้ออนไลน์ก่อน
  if (PropertiesService.getScriptProperties().getProperty("LIVE_VERSION") !== BACKEND_VERSION) {
    var stop = "ยังจัดหน้าชีตไม่ได้ เพราะเว็บยังใช้ระบบรุ่นเก่าอยู่ ให้กด Deploy → Manage deployments → รูปดินสอ → New version → Deploy แล้วเปิดเว็บหนึ่งครั้ง จากนั้นสั่งใหม่";
    say(stop, 20);
    throw new Error(stop);
  }
  say("กำลังจัดหน้าชีต ใช้เวลาประมาณ 1 นาที", 60);
  withScriptLock(sheetToThai);
  dressDataTabs();
  var chosen = chosenFilter(), calc = buildCalc();
  buildSummary(calc, chosen);
  buildList();
  buildGuide();
  arrangeTabs();
  refreshWebsite();
  say("เสร็จแล้ว เลือกปีการศึกษาและเทอมได้ที่ช่องสีเหลืองในแท็บ สรุป", 10);
}

function showSystemTabs() { systemTabs().forEach(function(s) { s.showSheet(); }); }
function hideSystemTabs() {
  getSS().setActiveSheet(getSS().getSheetByName(REPORT_TABS.summary) || openTab("studentStatuses").sheet);
  systemTabs().forEach(function(s) { s.hideSheet(); });
}

function isReportTab(name) {
  for (var k in REPORT_TABS) if (REPORT_TABS[k] === name) return true;
  return false;
}
function say(text, seconds) { Logger.log(text); try { getSS().toast(text, "WISE", seconds); } catch (err) {} }

// แท็บที่ปกติไม่ต้องเปิด: ข้อมูลที่เว็บดูแลเอง หน้าคำนวณ และแท็บของเว็บรุ่นเก่า
function systemTabs() {
  var list = Object.keys(TABS).filter(function(k) { return k !== "studentStatuses"; }).map(function(k) { var t = openTab(k); return t && t.sheet; });
  return list.concat([REPORT_TABS.calc].concat(OLD_TABS).map(function(n) { return getSS().getSheetByName(n); })).filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* เปลี่ยนชื่อแท็บ หัวตาราง และสถานะเป็นภาษาไทย (คำอยู่ใน code.gs)               */
/* ------------------------------------------------------------------ */

function sheetToThai() {
  var props = PropertiesService.getScriptProperties(), before = JSON.parse(props.getProperty("OLD_TAB_NAMES") || "{}");
  Object.keys(TABS).forEach(function(key) {
    var tab = openTab(key);
    if (!tab) {
      var heads = SHEETS[key] || (SHARED_SHEETS[key] || {}).headers;
      if (heads) newTab(key, heads, key !== "studentStatuses");
      return;
    }
    var name = tab.sheet.getName();
    if (name !== TABS[key][0]) { before[key] = name; tab.sheet.setName(TABS[key][0]); }
    translateTab(key, tab.sheet, headerThai, valueThai);
  });
  props.setProperty("OLD_TAB_NAMES", JSON.stringify(before));
  tidyDates();
  var sup = supervisorTab();
  if (sup && sup.getName() !== SUPERVISOR_TAB[0]) sup.setName(SUPERVISOR_TAB[0]);
}

// ใช้เฉพาะตอนต้องถอยกลับไปใช้ระบบรุ่นเก่า: เลือกฟังก์ชันนี้ในแถบด้านบนแล้วกด Run ก่อนเปลี่ยน Deploy
function sheetToEnglish() {
  withScriptLock(function() {
    var props = PropertiesService.getScriptProperties(), before = JSON.parse(props.getProperty("OLD_TAB_NAMES") || "{}");
    Object.keys(TABS).forEach(function(key) {
      var tab = openTab(key);
      if (!tab) return;
      translateTab(key, tab.sheet, function(t, h) { return h; }, valueCode);
      if (tab.sheet.getName() === TABS[key][0]) tab.sheet.setName(before[key] || TABS[key][1]);
    });
    var sup = supervisorTab();
    if (sup && sup.getName() === SUPERVISOR_TAB[0]) sup.setName(SUPERVISOR_TAB[1]);
  });
  refreshWebsite();
}

function translateTab(key, sheet, header, value) {
  var width = sheet.getLastColumn(), rows = sheet.getLastRow();
  if (!width || !rows) return;
  var heads = sheet.getRange(1, 1, 1, width).getValues()[0];
  heads.forEach(function(label, c) {
    if (String(label).trim() === "") return;
    var h = headerKey(key, label), next = header(key, h);
    if (next !== label) sheet.getRange(1, c + 1).setValue(next);
    if (rows < 2 || !(CODED_COLS[key] || {})[h]) return;
    var range = sheet.getRange(2, c + 1, rows - 1, 1), old = range.getValues();
    var fresh = old.map(function(r) { return [value(key, h, valueCode(key, h, r[0]))]; });
    if (fresh.some(function(r, i) { return r[0] !== old[i][0]; })) range.setValues(fresh);
  });
}

// วันเริ่มและวันสิ้นสุดเคยมีสองแบบปนกัน ทำให้เป็นวันที่จริงแบบเดียว จะได้เรียงและเลือกจากปฏิทินได้
function tidyDates() {
  var sheet = openTab("studentStatuses").sheet, rows = sheet.getLastRow();
  ["startDate", "endDate"].forEach(function(h) {
    var c = columnOf(sheet, "studentStatuses", h);
    if (!c) return;
    sheet.getRange(2, c, sheet.getMaxRows() - 1, 1).setNumberFormat("d mmm yyyy");
    if (rows < 2) return;
    var range = sheet.getRange(2, c, rows - 1, 1), changed = false;
    var fresh = range.getValues().map(function(r) {
      var v = r[0], text = String(v).trim();
      if (typeof v !== "string" || !/^\d{4}-\d\d-\d\d(T.*)?$/.test(text)) return [v];
      var day = text.length > 10 ? Utilities.formatDate(new Date(text), TZ, "yyyy-MM-dd") : text;
      changed = true;
      return [cellOut("studentStatuses", h, day)];
    });
    if (changed) range.setValues(fresh);
  });
}

function columnOf(sheet, key, h) {
  var width = sheet.getLastColumn();
  if (!width) return 0;
  return sheet.getRange(1, 1, 1, width).getValues()[0].map(function(x) { return headerKey(key, x); }).indexOf(h) + 1;
}
function supervisorTab() { return getSS().getSheetByName(SUPERVISOR_TAB[0]) || getSS().getSheetByName(SUPERVISOR_TAB[1]); }

/* ------------------------------------------------------------------ */
/* แท็บข้อมูล: หัวตาราง ช่องตัวเลือก และคำอธิบาย                              */
/* ------------------------------------------------------------------ */

function dressDataTabs() {
  Object.keys(TABS).forEach(function(key) { var t = openTab(key); if (t) dressHeader(t.sheet); });
  var sup = supervisorTab();
  if (sup) dressHeader(sup);

  var sheet = openTab("studentStatuses").sheet, last = sheet.getMaxRows() - 1;
  var col = function(h) { return columnOf(sheet, "studentStatuses", h); };
  sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).setFontFamily(FONT);
  var widths = { studentId: 110, name: 210, status: 125, major: 165, internshipType: 115, location: 240, position: 180, term: 60, academicYear: 95, startDate: 105, endDate: 105, remarks: 180, supervisor: 190 };
  Object.keys(widths).forEach(function(h) { if (col(h)) sheet.setColumnWidth(col(h), widths[h]); });
  ["id", "lastUpdated"].forEach(function(h) { if (col(h)) sheet.hideColumns(col(h)); });
  sheet.setFrozenColumns(col("name") > 0 && col("name") <= 3 ? col("name") : 0);

  var choose = function(h, list) {
    if (!col(h)) return;
    var rule = SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(true).setHelpText("เลือกจากรายการ").build();
    sheet.getRange(2, col(h), last, 1).setDataValidation(rule);
  };
  var words = function(o) { return Object.keys(o).map(function(k) { return o[k]; }); };
  choose("status", words(STATUS_TH));
  choose("major", words(MAJOR_TH));
  choose("internshipType", words(TYPE_TH));
  choose("term", TERM_CHOICES);
  if (sup && col("supervisor")) {
    var heads = sup.getRange(1, 1, 1, Math.max(1, sup.getLastColumn())).getValues()[0], nameCol = 1;
    heads.forEach(function(h, i) { if (/^(name|ชื่อ.*)$/i.test(String(h).trim())) nameCol = i + 1; });
    var names = SpreadsheetApp.newDataValidation().requireValueInRange(sup.getRange(2, nameCol, sup.getMaxRows() - 1, 1), true)
      .setAllowInvalid(true).setHelpText("เลือกจากแท็บ " + SUPERVISOR_TAB[0] + " หรือพิมพ์ชื่อเอง").build();
    sheet.getRange(2, col("supervisor"), last, 1).setDataValidation(names);
  }
  ["startDate", "endDate"].forEach(function(h) {
    if (col(h)) sheet.getRange(2, col(h), last, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(true).setHelpText("ดับเบิลคลิกเพื่อเลือกจากปฏิทิน").build());
  });

  var notes = {
    studentId: "ต้องตรงกับรหัสที่นักศึกษาใช้สมัคร ระบบใช้รหัสนี้จับคู่ข้อมูลกับบัญชี",
    status: "ตอบรับแล้ว = นักศึกษาเริ่มใช้สมุดบันทึกและลงเวลาได้",
    term: "ใส่แค่ตัวเลข 1 หรือ 2", academicYear: "ปี พ.ศ. 4 หลัก เช่น 2569",
    supervisor: "เลือกจากรายการ หรือเพิ่มชื่อใหม่ในแท็บ " + SUPERVISOR_TAB[0]
  };
  Object.keys(notes).forEach(function(h) { if (col(h)) sheet.getRange(1, col(h)).setNote(notes[h]); });
  guard(sheet, sheet.getRange(1, 1, 1, sheet.getMaxColumns()), "WISE หัวตาราง: เว็บใช้ชื่อหัวตารางหาข้อมูล เปลี่ยนแล้วเว็บอาจอ่านไม่เจอ");
}

function dressHeader(sheet) {
  var width = sheet.getLastColumn();
  if (!width) return;
  sheet.getRange(1, 1, 1, width).setBackground(MAROON).setFontColor("#ffffff").setFontWeight("bold").setFontFamily(FONT).setVerticalAlignment("middle").setWrap(true);
  sheet.setRowHeight(1, 36);
  sheet.setFrozenRows(1);
}

// เตือนก่อนแก้ แต่ไม่ห้าม
function guard(sheet, range, why, free) {
  [SpreadsheetApp.ProtectionType.RANGE, SpreadsheetApp.ProtectionType.SHEET].forEach(function(type) {
    sheet.getProtections(type).forEach(function(p) { if (/^WISE /.test(p.getDescription())) p.remove(); });
  });
  var p = (range || sheet).protect().setDescription(why).setWarningOnly(true);
  if (free) p.setUnprotectedRanges(free);
}

/* ------------------------------------------------------------------ */
/* แท็บที่ไฟล์นี้สร้างเอง                                                   */
/* ------------------------------------------------------------------ */

function reportTab(key, rows, cols) {
  var ss = getSS(), props = PropertiesService.getScriptProperties(), sheet = ss.getSheetByName(REPORT_TABS[key]);
  // มีแท็บชื่อเดียวกันที่คนอื่นสร้างไว้: เก็บของเดิมไว้ในชื่ออื่น
  if (sheet && props.getProperty("REPORT_" + key) !== String(sheet.getSheetId())) { sheet.setName(REPORT_TABS[key] + " (เดิม " + Date.now() + ")"); sheet = null; }
  if (!sheet) { sheet = ss.insertSheet(REPORT_TABS[key]); props.setProperty("REPORT_" + key, String(sheet.getSheetId())); }
  sheet.getCharts().forEach(function(c) { sheet.removeChart(c); });
  sheet.setFrozenRows(0);
  var all = sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns());
  all.breakApart();
  all.clear().clearDataValidations().clearNote();
  sheet.clearConditionalFormatRules();
  if (sheet.getMaxRows() > rows) sheet.deleteRows(rows + 1, sheet.getMaxRows() - rows);
  if (sheet.getMaxRows() < rows) sheet.insertRowsAfter(sheet.getMaxRows(), rows - sheet.getMaxRows());
  if (sheet.getMaxColumns() > cols) sheet.deleteColumns(cols + 1, sheet.getMaxColumns() - cols);
  if (sheet.getMaxColumns() < cols) sheet.insertColumnsAfter(sheet.getMaxColumns(), cols - sheet.getMaxColumns());
  sheet.getRange(1, 1, rows, cols).setFontFamily(FONT).setFontSize(11).setFontColor(INK).setVerticalAlignment("middle");
  return sheet;
}
function letter(c) { var s = ""; while (c > 0) { s = String.fromCharCode(65 + (c - 1) % 26) + s; c = Math.floor((c - 1) / 26); } return s; }

/* ---------- หน้าคำนวณ (ซ่อนไว้) ---------- */
/* A-O รายชื่อที่จัดรูปแล้ว   R-S ปีและเทอมที่เลือก   U ตัวเลือกปี   X เป็นต้นไป ตัวเลขของกราฟ */

function buildCalc() {
  var sheet = reportTab("calc", 5000, 40), src = openTab("studentStatuses").sheet;
  // ทั้งคอลัมน์ เช่น 'ข้อมูลการฝึก'!C:C แทรกหรือลบแถวแล้วสูตรยังถูก
  var col = function(h) { var c = columnOf(src, "studentStatuses", h); return c ? "'" + TABS.studentStatuses[0] + "'!" + letter(c) + ":" + letter(c) : ""; };
  var text = function(h) { return col(h) ? "TRIM(" + col(h) + '&"")' : 'IF(ROW(' + col("name") + ')>0,"","")'; };
  var raw = function(h) { return col(h) || text(h); };
  sheet.getRange("A1:O1").setValues([["รหัสนักศึกษา", "ชื่อ-สกุล", "สาขาวิชา", "ประเภท", "สถานะ", "สถานประกอบการ", "ตำแหน่ง", "เทอม", "ปีการศึกษา", "วันเริ่ม", "วันสิ้นสุด", "อาจารย์นิเทศ", "หมายเหตุ", "คีย์ปี", "คีย์เทอม"]]);
  var parts = ["studentId", "name", "major", "internshipType", "status", "location", "position", "term", "academicYear"].map(text)
    .concat([raw("startDate"), raw("endDate"), text("supervisor"), text("remarks"), '"y"&' + text("academicYear"), '"t"&' + text("term")]);
  sheet.getRange("A2").setFormula("=ARRAYFORMULA(IFERROR(SORT(FILTER(HSTACK(" + parts.join(",") + "),ROW(" + col("name") + ")>1,LEN(" + col("name") + "&" + col("studentId") + ")>0),9,FALSE,8,FALSE,3,TRUE,2,TRUE)))");

  var pick = "'" + REPORT_TABS.summary + "'!";
  sheet.getRange("R1:R2").setValues([["ปีที่เลือก"], ["เทอมที่เลือก"]]);
  sheet.getRange("S1").setFormula('=IF(OR(' + pick + 'C5="",' + pick + 'C5="' + ALL_YEARS + '"),"y*","y"&TRIM(SUBSTITUTE(' + pick + 'C5,"ปี","")))');
  sheet.getRange("S2").setFormula('=IF(OR(' + pick + 'F5="",' + pick + 'F5="' + ALL_TERMS + '"),"t*","t"&TRIM(SUBSTITUTE(' + pick + 'F5,"เทอม","")))');
  sheet.getRange("U1").setValue(ALL_YEARS);
  sheet.getRange("U2").setFormula('=ARRAYFORMULA(IFERROR("ปี "&SORT(UNIQUE(FILTER(I2:I,I2:I<>"")),1,FALSE)))');

  // กราฟ 1: สถานะ
  sheet.getRange("X1:Y1").setValues([["สถานะ", "จำนวน"]]);
  ["pending", "preparing", "accepted", "rejected"].forEach(function(s, i) {
    sheet.getRange(i + 2, 24).setValue(STATUS_TH[s]);
    sheet.getRange(i + 2, 25).setFormula("=" + count("E:E,X" + (i + 2)));
  });
  // กราฟ 2: สาขาวิชา แยกฝึกงานกับสหกิจ
  sheet.getRange("AA1:AC1").setValues([["สาขาวิชา", TYPE_TH.internship, TYPE_TH.coop]]);
  Object.keys(MAJOR_TH).forEach(function(m, i) {
    var r = i + 2;
    sheet.getRange(r, 27).setValue(MAJOR_TH[m]);
    sheet.getRange(r, 28, 1, 2).setFormulas([[blankIfZero(count("C:C,AA" + r + ",D:D,AB$1")), blankIfZero(count("C:C,AA" + r + ",D:D,AC$1"))]]);
  });
  // กราฟ 3: แต่ละปีการศึกษา แยกเทอม (ทุกปีเสมอ มากสุด 6 ปีล่าสุด)
  sheet.getRange(1, 31, 1, TERM_CHOICES.length + 1).setValues([["ปีการศึกษา"].concat(TERM_CHOICES.map(function(t) { return "เทอม " + t; }))]);
  sheet.getRange("AE2").setFormula('=IFERROR(SORT(ARRAY_CONSTRAIN(SORT(UNIQUE(FILTER(I2:I,I2:I<>"")),1,FALSE),6,1),1,TRUE))');
  for (var y = 2; y <= 7; y++) sheet.getRange(y, 32, 1, TERM_CHOICES.length).setFormulas([TERM_CHOICES.map(function(t) { return '=IF(AE' + y + '="",,' + blankIfZero('COUNTIFS(N:N,"y"&AE' + y + ',O:O,"t' + t + '")').slice(1) + ")"; })]);
  // กราฟ 4: สถานประกอบการที่มีนักศึกษามากที่สุด 8 แห่ง
  sheet.getRange("AJ1:AK1").setValues([["สถานประกอบการ", "จำนวน"]]);
  sheet.getRange("AJ2").setFormula('=ARRAYFORMULA(IFERROR(LET(u,UNIQUE(FILTER(F2:F,F2:F<>"",' + chosenRows("") + ')),n,COUNTIFS(F2:F,u,N2:N,S1,O2:O,S2),ARRAY_CONSTRAIN(SORT(HSTACK(IF(LEN(u)>36,LEFT(u,35)&"…",u),n),2,FALSE,1,TRUE),8,2))))');
  return sheet;
}
// นับแถวตามปีและเทอมที่เลือก บวกเงื่อนไขอื่นที่ส่งมา
function count(more, prefix) {
  var p = prefix || "";
  return "COUNTIFS(" + p + "N:N," + p + "$S$1," + p + "O:O," + p + "$S$2" + (more ? "," + more : "") + ")";
}
function blankIfZero(f) { return "=LET(k," + f + ",IF(k=0,,k))"; }
function chosenRows(p) { return '((' + p + '$S$1="y*")+(' + p + 'N2:N=' + p + '$S$1))>0,((' + p + '$S$2="t*")+(' + p + 'O2:O=' + p + '$S$2))>0'; }
function chosenFilter() {
  var old = getSS().getSheetByName(REPORT_TABS.summary);
  if (!old || PropertiesService.getScriptProperties().getProperty("REPORT_summary") !== String(old.getSheetId())) return {};
  return { year: String(old.getRange("C5").getValue()), term: String(old.getRange("F5").getValue()) };
}

/* ---------- แท็บ "สรุป" ---------- */

function buildSummary(calc, chosen) {
  var sheet = reportTab("summary", 62, 13), C = "'" + REPORT_TABS.calc + "'!";
  sheet.setHiddenGridlines(true);
  [18, 120, 120, 12, 120, 120, 12, 120, 120, 12, 120, 120, 18].forEach(function(w, i) { sheet.setColumnWidth(i + 1, w); });
  var height = function(from, n, px) { sheet.setRowHeights(from, n, px); };
  var merge = function(a1) { return sheet.getRange(a1).merge(); };
  height(1, 1, 12); height(2, 1, 40); height(3, 1, 24); height(4, 1, 10); height(5, 1, 38); height(6, 1, 12);

  merge("B2:L2").setValue("สรุปการฝึกงานและสหกิจศึกษา").setFontSize(20).setFontWeight("bold").setFontColor(MAROON);
  merge("B3:L3").setFormula('="กำลังแสดง: ปีการศึกษา "&SUBSTITUTE(C5,"ปี ","")&" · "&F5&" · "&' + count("", C) + '&" รายการ"').setFontColor(SOFT_INK);

  // ช่องเลือกปีและเทอม
  var label = function(a1, t) { sheet.getRange(a1).setValue(t).setFontWeight("bold").setHorizontalAlignment("right"); };
  label("B5", "ปีการศึกษา  "); label("E5", "เทอม  ");
  var years = SpreadsheetApp.newDataValidation().requireValueInRange(calc.getRange("U1:U30"), true).setAllowInvalid(false).setHelpText("เลือกปีการศึกษาจากรายการ").build();
  var terms = SpreadsheetApp.newDataValidation().requireValueInList([ALL_TERMS].concat(TERM_CHOICES.map(function(t) { return "เทอม " + t; })), true).setAllowInvalid(false).setHelpText("เลือกเทอมจากรายการ").build();
  sheet.getRange("C5").setValue(/^ปี \d{4}$/.test(chosen.year) ? chosen.year : ALL_YEARS).setDataValidation(years);
  sheet.getRange("F5").setValue(TERM_CHOICES.indexOf(String(chosen.term).replace("เทอม ", "")) >= 0 ? chosen.term : ALL_TERMS).setDataValidation(terms);
  ["C5", "F5"].forEach(function(a) { sheet.getRange(a).setBackground(PICK).setFontWeight("bold").setFontSize(12).setHorizontalAlignment("center").setBorder(true, true, true, true, false, false, GOLD, SpreadsheetApp.BorderStyle.SOLID_MEDIUM); });
  merge("H5:L5").setValue("เลือกจากช่องสีเหลือง ตัวเลขและกราฟจะเปลี่ยนตาม").setFontColor(SOFT_INK);

  // ตัวเลขหลัก
  height(7, 1, 28); height(8, 1, 52); height(9, 1, 24); height(10, 1, 14);
  var blocks = [["B", "C"], ["E", "F"], ["H", "I"], ["K", "L"]];
  var total = count("", C), share = function(f) { return '=IF(' + total + '=0,"",TEXT(' + f + "/" + total + ',"0%")&" ของทั้งหมด")'; };
  var accepted = count(C + 'E:E,"' + STATUS_TH.accepted + '"', C), rejected = count(C + 'E:E,"' + STATUS_TH.rejected + '"', C);
  var working = "(" + count(C + 'E:E,"' + STATUS_TH.pending + '"', C) + "+" + count(C + 'E:E,"' + STATUS_TH.preparing + '"', C) + ")";
  [["ทั้งหมด", total, '="รายการ"'], ["ตอบรับแล้ว", accepted, share(accepted)], ["กำลังดำเนินการ", working, share(working)], ["ปฏิเสธ", rejected, share(rejected)]].forEach(function(k, i) {
    var a = blocks[i][0], b = blocks[i][1];
    sheet.getRange(a + "7:" + b + "9").setBackground(CREAM);
    sheet.getRange(a + "7:" + b + "7").setBorder(true, null, null, null, null, null, MAROON, SpreadsheetApp.BorderStyle.SOLID_THICK);
    merge(a + "7:" + b + "7").setValue(k[0]).setHorizontalAlignment("center").setFontColor(SOFT_INK);
    merge(a + "8:" + b + "8").setFormula("=" + k[1]).setHorizontalAlignment("center").setFontSize(28).setFontWeight("bold").setFontColor(MAROON).setNumberFormat("#,##0");
    merge(a + "9:" + b + "9").setFormula(k[2]).setHorizontalAlignment("center").setFontSize(10).setFontColor(SOFT_INK);
  });

  // งานที่รอเจ้าหน้าที่
  height(11, 1, 30); height(12, 1, 26); height(13, 1, 36); height(14, 1, 14);
  title("B11:L11", "เรื่องที่ต้องติดตาม");
  var waiting = function(key, h, word) {
    var tab = openTab(key), c = tab ? columnOf(tab.sheet, key, h) : 0;
    return c ? "=COUNTIF('" + TABS[key][0] + "'!" + letter(c) + ":" + letter(c) + ',"' + word + '")' : "=0";
  };
  [["ตอบรับแล้ว ยังไม่มีอาจารย์นิเทศ", "=" + count(C + 'E:E,"' + STATUS_TH.accepted + '"', C) + "-" + count(C + 'E:E,"' + STATUS_TH.accepted + '",' + C + 'L:L,"?*"', C)],
   ["คำร้องรอตรวจ", waiting("requests", "status", CODED_COLS.requests.status.submitted)],
   ["บัญชีรออนุมัติ", waiting("accounts", "status", CODED_COLS.accounts.status.pending)],
   ["ช่องข้อมูลที่ยังว่างหรือซ้ำ", "=SUM(H54:H58)"]].forEach(function(k, i) {
    var a = blocks[i][0], b = blocks[i][1];
    sheet.getRange(a + "12:" + b + "13").setBorder(true, true, true, true, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
    merge(a + "12:" + b + "12").setValue(k[0]).setHorizontalAlignment("center").setFontSize(10).setFontColor(SOFT_INK);
    merge(a + "13:" + b + "13").setFormula(k[1]).setHorizontalAlignment("center").setFontSize(18).setFontWeight("bold").setNumberFormat("#,##0");
  });

  // กราฟ 4 ภาพ
  height(15, 28, 21);
  chart(sheet, calc.getRange("X1:Y5"), Charts.ChartType.BAR, 15, 2, "สถานะการฝึก", [MAROON]);
  chart(sheet, calc.getRange("AA1:AC5"), Charts.ChartType.BAR, 15, 8, "สาขาวิชา แยกฝึกงานและสหกิจศึกษา", TYPE_COLORS);
  chart(sheet, calc.getRange(1, 31, 7, TERM_CHOICES.length + 1), Charts.ChartType.COLUMN, 29, 2, "จำนวนแต่ละปีการศึกษา แยกตามเทอม (ทุกปี)", TERM_COLORS);
  chart(sheet, calc.getRange("AJ1:AK9"), Charts.ChartType.BAR, 29, 8, "สถานประกอบการที่มีนักศึกษามากที่สุด", [MAROON]);

  // ตารางตัวเลขแยกสาขา
  height(43, 1, 14); height(44, 7, 28);
  title("B44:L44", "จำนวนแยกตามสาขาวิชา");
  var cols = [["B", "C"], ["D", "E"], ["F", "F"], ["G", "H"], ["I", "I"], ["J", "K"], ["L", "L"]];
  var heads = ["สาขาวิชา", TYPE_TH.internship, TYPE_TH.coop, "รวม", "ตอบรับแล้ว", "กำลังดำเนินการ", "ปฏิเสธ"];
  var cell = function(k, r) { return cols[k][0] === cols[k][1] ? sheet.getRange(cols[k][0] + r) : merge(cols[k][0] + r + ":" + cols[k][1] + r); };
  heads.forEach(function(h, k) { cell(k, 45).setValue(h).setHorizontalAlignment(k ? "center" : "left"); });
  sheet.getRange("B45:L45").setBackground(MAROON).setFontColor("#ffffff").setFontWeight("bold");
  var major = Object.keys(MAJOR_TH).map(function(m) { return MAJOR_TH[m]; });
  major.concat(["รวมทุกสาขา"]).forEach(function(name, i) {
    var r = 46 + i, m = i < major.length ? C + "C:C,$B" + r + "," : "", on = function(x) { return count((m + x).replace(/,$/, ""), C); };
    var st = function(s) { return on(C + 'E:E,"' + STATUS_TH[s] + '"'); };
    var f = [on(C + 'D:D,"' + TYPE_TH.internship + '"'), on(C + 'D:D,"' + TYPE_TH.coop + '"'), on(""), st("accepted"), st("pending") + "+" + st("preparing"), st("rejected")];
    cell(0, r).setValue(name);
    f.forEach(function(x, k) { cell(k + 1, r).setFormula("=" + x).setHorizontalAlignment("center").setNumberFormat("#,##0"); });
    sheet.getRange("B" + r + ":L" + r).setBorder(null, null, true, null, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
  });
  sheet.getRange("B50:L50").setFontWeight("bold").setBackground(CREAM);

  // ข้อมูลที่ควรเติม
  height(51, 1, 14); height(52, 7, 28);
  title("B52:L52", "ข้อมูลที่ควรเติมหรือแก้");
  merge("B53:F53").setValue("เรื่อง"); merge("G53:H53").setValue("จำนวน"); merge("I53:L53").setValue("แก้ที่ไหน");
  sheet.getRange("B53:L53").setFontColor(SOFT_INK).setFontSize(10).setBorder(null, null, true, null, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
  var blank = function(c) { return "=" + total + "-" + count(C + c + ":" + c + ',"?*"', C); };
  var data = TABS.studentStatuses[0];
  [["ไม่มีรหัสนักศึกษา", blank("A"), "แท็บ " + data + " คอลัมน์ รหัสนักศึกษา"],
   ["ไม่ระบุสาขาวิชา", blank("C"), "แท็บ " + data + " คอลัมน์ สาขาวิชา"],
   ["ไม่ระบุสถานประกอบการ", blank("F"), "แท็บ " + data + " คอลัมน์ สถานประกอบการ"],
   ["ไม่ระบุปีการศึกษาหรือเทอม", '=COUNTIFS(' + C + 'N2:N,"y")+COUNTIFS(' + C + 'O2:O,"t",' + C + 'N2:N,"y?*")', "แท็บ " + data + " คอลัมน์ เทอม และ ปีการศึกษา"],
   ["รหัสเดียวกันซ้ำในเทอมเดียวกัน", "=ARRAYFORMULA(SUM(IF(" + C + "A2:A2000=\"\",0,IF(COUNTIFS(" + C + "A2:A2000," + C + "A2:A2000," + C + "N2:N2000," + C + "N2:N2000," + C + "O2:O2000," + C + "O2:O2000)>1,1,0))))", "แท็บ " + data + " ลบแถวที่ซ้ำ"]].forEach(function(k, i) {
    var r = 54 + i;
    merge("B" + r + ":F" + r).setValue(k[0]);
    sheet.getRange("H" + r).setFormula(k[1]).setHorizontalAlignment("left").setFontWeight("bold").setNumberFormat("#,##0");
    merge("I" + r + ":L" + r).setValue(k[2]).setFontColor(SOFT_INK).setFontSize(10);
    sheet.getRange("B" + r + ":L" + r).setBorder(null, null, true, null, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID);
  });
  guard(sheet, null, "WISE หน้าสรุป: เป็นสูตรทั้งหน้า แก้ได้เฉพาะช่องสีเหลือง", [sheet.getRange("C5"), sheet.getRange("F5")]);

  function title(a1, t) { merge(a1).setValue(t).setFontSize(13).setFontWeight("bold").setFontColor(MAROON); }
}

function chart(sheet, range, type, row, col, name, colors) {
  var many = colors.length > 1, bar = type === Charts.ChartType.BAR, series = {};
  colors.forEach(function(c, i) { series[i] = { color: c, dataLabel: "value" }; });
  var ink = { color: INK, fontName: FONT, fontSize: 11 };
  var b = sheet.newChart().setChartType(type).addRange(range).setNumHeaders(1)
    .setHiddenDimensionStrategy(Charts.ChartHiddenDimensionStrategy.SHOW_BOTH)
    .setPosition(row, col, 0, 0)
    .setOption("title", name).setOption("titleTextStyle", { color: MAROON, fontName: FONT, fontSize: 14, bold: true })
    .setOption("width", 492).setOption("height", 284).setOption("fontName", FONT)
    .setOption("series", series).setOption("colors", colors)
    .setOption("isStacked", many).setOption("bar.groupWidth", "62%")
    .setOption("legend", { position: many ? "top" : "none", textStyle: ink })
    // ตัวเลขอยู่บนแท่งแล้ว จึงไม่ต้องมีเส้นและตัวเลขที่แกน
    .setOption(bar ? "hAxis" : "vAxis", { textPosition: "none", minValue: 0, viewWindow: { min: 0 }, gridlines: { color: "#ffffff" }, title: "" })
    .setOption(bar ? "vAxis" : "hAxis", { textStyle: ink, title: "" });
  sheet.insertChart(b.build());
}

/* ---------- แท็บ "รายชื่อ" ---------- */

function buildList() {
  var sheet = reportTab("list", 3000, 13), C = "'" + REPORT_TABS.calc + "'!", S = "'" + REPORT_TABS.summary + "'!";
  sheet.setHiddenGridlines(true);
  [110, 210, 165, 100, 125, 240, 180, 60, 95, 95, 95, 190, 220].forEach(function(w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.setRowHeight(1, 38); sheet.setRowHeight(2, 26); sheet.setRowHeight(3, 34);
  sheet.getRange("A1").setValue("รายชื่อนักศึกษา").setFontSize(18).setFontWeight("bold").setFontColor(MAROON);
  sheet.getRange("A2").setFormula('="ปีการศึกษา "&SUBSTITUTE(' + S + 'C5,"ปี ","")&" · "&' + S + 'F5&" · "&' + count("", C) + '&" รายการ · เปลี่ยนปีและเทอมได้ที่แท็บ ' + REPORT_TABS.summary + '"').setFontColor(SOFT_INK);
  sheet.getRange("A3:M3").setValues([["รหัสนักศึกษา", "ชื่อ-สกุล", "สาขาวิชา", "ประเภท", "สถานะ", "สถานประกอบการ", "ตำแหน่ง", "เทอม", "ปีการศึกษา", "วันเริ่ม", "วันสิ้นสุด", "อาจารย์นิเทศ", "หมายเหตุ"]])
    .setBackground(MAROON).setFontColor("#ffffff").setFontWeight("bold");
  var part = function(c) { return C + c + "2:" + c; };
  // วันที่แสดงเป็น วัน/เดือน/ปี พ.ศ.
  var day = function(c) { return "IF(ISNUMBER(" + part(c) + "),DAY(" + part(c) + ')&"/"&MONTH(' + part(c) + ')&"/"&(YEAR(' + part(c) + ")+543)," + part(c) + '&"")'; };
  var parts = ["A", "B", "C", "D", "E", "F", "G", "H", "I"].map(part).concat([day("J"), day("K"), part("L"), part("M")]);
  sheet.getRange("A4").setFormula("=ARRAYFORMULA(IFERROR(FILTER(HSTACK(" + parts.join(",") + ")," + part("N") + '<>"",' + chosenRows(C) + '),"ไม่มีข้อมูลตามปีและเทอมที่เลือก"))');
  sheet.getRange("H4:K3000").setHorizontalAlignment("center");
  sheet.setFrozenRows(3);
  sheet.setFrozenColumns(2);
  var status = sheet.getRange("E4:E3000"), rule = function(word, bg, ink) { return SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(word).setBackground(bg).setFontColor(ink).setRanges([status]).build(); };
  sheet.setConditionalFormatRules([
    rule(STATUS_TH.accepted, "#dcf5e7", "#0b6b3a"), rule(STATUS_TH.preparing, "#dff0fb", "#0b5c8a"),
    rule(STATUS_TH.pending, "#fdf0cd", "#7a5200"), rule(STATUS_TH.rejected, "#fbe0e0", "#9b1c1c"),
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($B4<>"",ISODD(ROW()))').setBackground(CREAM).setRanges([sheet.getRange("A4:M3000")]).build()
  ]);
  guard(sheet, null, "WISE รายชื่อ: เป็นสูตร ถ้าจะแก้ข้อมูลให้แก้ในแท็บ " + TABS.studentStatuses[0]);
}

/* ---------- แท็บ "คู่มือ" ---------- */

function buildGuide() {
  var data = TABS.studentStatuses[0], n = function(k) { return TABS[k][0]; };
  var rows = [
    ["#", "ใช้ชีตนี้อย่างไร", ""],
    ["ดูตัวเลขและกราฟ", "แท็บ " + REPORT_TABS.summary + " เลือกปีการศึกษาและเทอมที่ช่องสีเหลือง", ""],
    ["ดูว่ามีใครบ้าง", "แท็บ " + REPORT_TABS.list + " แสดงตามปีและเทอมที่เลือกในแท็บ " + REPORT_TABS.summary, ""],
    ["เพิ่มหรือแก้ข้อมูลการฝึก", "แก้ในหน้าเจ้าหน้าที่บนเว็บ หรือในแท็บ " + data + " ก็ได้ เว็บจะเปลี่ยนตาม", ""],
    ["เพิ่มชื่ออาจารย์นิเทศ", "พิมพ์ชื่อต่อท้ายในแท็บ " + SUPERVISOR_TAB[0] + " แล้วชื่อจะขึ้นเป็นตัวเลือกในแท็บ " + data, ""],
    ["หน้าตาเพี้ยน", "เมนู WISE → จัดหน้าชีตใหม่ (สรุป กราฟ รายชื่อ)", ""],
    ["ห้ามทำ", "อย่าเปลี่ยนชื่อแท็บหรือหัวตาราง เพราะเว็บใช้ชื่อเหล่านี้หาข้อมูล", ""],
    ["", "", ""],
    ["#", "แต่ละแท็บเก็บอะไร", "แก้ที่ไหน"],
    [data, "นักศึกษาแต่ละคน แต่ละเทอม สถานะ สถานประกอบการ และอาจารย์นิเทศ", "เว็บหรือชีต"],
    [SUPERVISOR_TAB[0], "รายชื่ออาจารย์ที่ให้เลือก", "ชีต"],
    [n("accounts"), "บัญชีที่นักศึกษาสมัคร", "เว็บ"],
    [n("requests"), "คำร้องขอฝึกงานและสหกิจศึกษา", "เว็บ"],
    [n("files"), "รายการไฟล์ที่แนบมากับคำร้อง ตัวไฟล์อยู่ใน Google Drive", "เว็บ"],
    [n("logbook") + ", " + n("diary"), "สมุดบันทึกการฝึกของนักศึกษา", "เว็บ"],
    [n("workplace") + ", " + n("attendance"), "จุดที่ฝึกและเวลาเข้าออก", "เว็บ"],
    [n("evalLinks") + ", " + n("evaluations"), "ลิงก์และผลประเมินจากพี่เลี้ยง", "เว็บ"],
    [n("photo") + ", " + n("sessions"), "รูปประจำตัว และเครื่องที่เข้าสู่ระบบค้างไว้", "ไม่ต้องแก้"],
    [n("sites") + ", " + n("schedules") + ", " + n("forms"), "ข้อมูลที่แสดงในหน้าแรกของเว็บ มี 4 ภาษาในช่องเดียว", "เว็บ"],
    [n("settings"), "โลโก้และการตั้งค่าเว็บ", "เว็บ"],
    [n("admins"), "รหัสผ่านของเจ้าหน้าที่ อย่าแชร์แท็บนี้ให้ใคร", "เว็บ"],
    [OLD_TABS.filter(function(t) { return getSS().getSheetByName(t); }).join(", ") || "-", "แท็บของเว็บรุ่นเก่า ระบบไม่ได้ใช้แล้ว", "ไม่ต้องแก้"],
    ["", "", ""],
    ["#", "แท็บของระบบถูกซ่อนไว้ เปิดดูได้จากเมนู WISE → แสดงแท็บของระบบ", ""]
  ];
  var sheet = reportTab("guide", rows.length + 2, 3);
  sheet.setHiddenGridlines(true);
  [250, 560, 130].forEach(function(w, i) { sheet.setColumnWidth(i + 1, w); });
  sheet.getRange("A1").setValue("คู่มือการใช้ชีต").setFontSize(18).setFontWeight("bold").setFontColor(MAROON);
  sheet.setRowHeight(1, 40);
  rows.forEach(function(r, i) {
    var line = sheet.getRange(i + 3, 1, 1, 3), head = r[0] === "#";
    line.setValues([head ? [r[1], "", r[2]] : r]).setWrap(!head);
    if (head) line.setFontWeight("bold").setFontColor(MAROON).setFontSize(13);
    else if (r[0]) { line.setBorder(null, null, true, null, null, null, LINE, SpreadsheetApp.BorderStyle.SOLID); sheet.getRange(i + 3, 1).setFontWeight("bold"); }
  });
}

/* ---------- ลำดับแท็บ ---------- */

function arrangeTabs() {
  var ss = getSS(), S = REPORT_TABS;
  var show = [ss.getSheetByName(S.summary), ss.getSheetByName(S.list), openTab("studentStatuses").sheet, supervisorTab(), ss.getSheetByName(S.guide)].filter(Boolean);
  show.forEach(function(sheet, i) {
    sheet.showSheet();
    ss.setActiveSheet(sheet);
    ss.moveActiveSheet(i + 1);
    sheet.setTabColor(i < 2 ? MAROON : GOLD);
  });
  systemTabs().forEach(function(s) { s.hideSheet(); });
  ss.setActiveSheet(show[0]);
}
