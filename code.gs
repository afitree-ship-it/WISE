/* ================================================================== */
/* ระบบหลังบ้านของเว็บ WISE FST                                          */
/*                                                                    */
/* ไฟล์ในโปรเจกต์นี้มี 2 ไฟล์                                               */
/*   code.gs    ระบบที่เว็บเรียกใช้ (ไฟล์นี้)                                  */
/*   report.gs  หน้าสรุป กราฟ และการจัดแท็บในชีต                               */
/*                                                                    */
/* สารบัญ (กด Ctrl+F แล้วค้นคำในวงเล็บ)                                     */
/*   ชื่อแท็บ หัวตาราง และคำภาษาไทยในชีต ....... (ภาษาไทยในชีต)                */
/*   ตั้งค่าครั้งแรกและสิทธิ์ Google Drive ...... (setupDrive)                 */
/*   ช่องอาจารย์นิเทศที่แก้พร้อมกันหลายคน ...... (handleSupervisorSave)         */
/*   ลิงก์แชร์ให้อาจารย์ ..................... (shareKey)                     */
/*   โลโก้และการตั้งค่าเว็บ ................... (handleSettingsSave)          */
/*   อัปโหลด PDF เข้า Drive ................. (handleUpload)               */
/*   รหัสผ่านเจ้าหน้าที่ ...................... (handleAdminLogin)            */
/*   บัญชีและรหัสผ่านนักศึกษา ................. (registerStudent)            */
/*   คำร้องฝึกงานและสหกิจ .................... (saveRequest)                */
/*   ลงเวลา บันทึก และประเมิน ................. (handleStudent, handleEval)  */
/*   ข้อมูลการฝึก สถานที่ กำหนดการ เอกสาร ...... (handleSharedSave)           */
/*   จุดที่เว็บเรียกเข้ามา ..................... (doGet, doPost)              */
/*                                                                    */
/* แก้ไฟล์นี้แล้วเว็บจะยังไม่เปลี่ยน จนกว่าจะกด                                */
/* Deploy → Manage deployments → รูปดินสอ → New version → Deploy             */
/* ================================================================== */

var _ssInstance = null;
function getSS() {
  if (!_ssInstance) {
    _ssInstance = SpreadsheetApp.getActiveSpreadsheet();
  }
  return _ssInstance;
}

/* ------------------------------------------------------------------ */
/* ภาษาไทยในชีต                                                         */
/* ในชีตใช้ชื่อแท็บ หัวตาราง และสถานะเป็นภาษาไทย ส่วนเว็บใช้รหัสภาษาอังกฤษ      */
/* openTab() แปลให้ทั้งตอนอ่านและตอนเขียน ชีตที่ยังเป็นภาษาอังกฤษก็ใช้ได้เหมือนเดิม */
/* ถ้าจะเปลี่ยนคำ ให้แก้ที่นี่ที่เดียว แล้วสั่ง "จัดหน้าชีตใหม่" จากเมนู WISE          */
/* ------------------------------------------------------------------ */

// รหัสที่ระบบใช้ : [ชื่อแท็บภาษาไทย, ชื่อเดิม, ...]
var TABS = {
  studentStatuses: ["ข้อมูลการฝึก", "StudentStatuses", "studentStatuses"],
  accounts: ["บัญชีนักศึกษา", "StudentAccounts"],
  requests: ["คำร้อง", "StudentRequests"],
  files: ["ไฟล์แนบคำร้อง", "RequestFiles"],
  logbook: ["ข้อมูลในสมุดบันทึก", "Logbooks"],
  diary: ["บันทึกประจำวัน", "Diary"],
  workplace: ["จุดลงเวลา", "Workplaces"],
  attendance: ["ลงเวลา", "Attendance"],
  evalLinks: ["ลิงก์ประเมิน", "EvalLinks"],
  evaluations: ["ผลประเมิน", "Evaluations"],
  photo: ["รูปนักศึกษา", "StudentPhotos"],
  sessions: ["การเข้าสู่ระบบ", "StudentSessions"],
  sites: ["สถานประกอบการ", "Sites", "sites"],
  schedules: ["กำหนดการ", "Schedules", "schedules"],
  forms: ["เอกสาร", "Forms", "forms"],
  settings: ["ตั้งค่าเว็บ", "Settings", "settings"],
  admins: ["รหัสผ่านเจ้าหน้าที่", "Admins", "admins"]
};

var HEADERS_TH = {
  id: "รหัสระบบ", studentId: "รหัสนักศึกษา", name: "ชื่อ-สกุล", status: "สถานะ", major: "สาขาวิชา", internshipType: "ประเภทการฝึก",
  location: "สถานประกอบการ", position: "ตำแหน่ง", term: "เทอม", academicYear: "ปีการศึกษา", startDate: "วันเริ่ม", endDate: "วันสิ้นสุด",
  lastUpdated: "แก้ไขล่าสุด", remarks: "หมายเหตุ", supervisor: "อาจารย์นิเทศ",
  phone: "เบอร์โทร", email: "อีเมล", passHash: "รหัสผ่านที่เข้ารหัส", salt: "ค่าสุ่มของรหัสผ่าน", mustChange: "ต้องเปลี่ยนรหัสผ่าน",
  failed: "ใส่รหัสผิด", lockedUntil: "ล็อกถึง", createdAt: "สร้างเมื่อ", updatedAt: "แก้ไขเมื่อ",
  requestId: "เลขคำร้อง", type: "ประเภท", data: "ข้อมูล", staffNote: "ข้อความถึงนักศึกษา", recordId: "รหัสการฝึก",
  date: "วันที่", text: "ข้อความ", lat: "ละติจูด", lng: "ลองจิจูด", radius: "รัศมี", address: "ที่อยู่",
  workStart: "เวลาเริ่มงาน", workEnd: "เวลาเลิกงาน", lockedAt: "ยืนยันจุดเมื่อ",
  inTime: "เวลาเข้า", inLat: "ละติจูดเข้า", inLng: "ลองจิจูดเข้า", inAcc: "ความแม่นยำเข้า", inDist: "ระยะห่างเข้า",
  outTime: "เวลาออก", outLat: "ละติจูดออก", outLng: "ลองจิจูดออก", outAcc: "ความแม่นยำออก", outDist: "ระยะห่างออก",
  token: "รหัสลิงก์", evaluatorName: "ผู้ประเมิน", evaluatorPosition: "ตำแหน่งผู้ประเมิน", scores: "คะแนนรายข้อ", comment: "ความเห็น",
  avg: "คะแนนเฉลี่ย", percent: "ร้อยละ", level: "ระดับ", submittedAt: "ส่งเมื่อ",
  fileId: "รหัสไฟล์", mime: "ชนิดไฟล์", size: "ขนาดไฟล์", driveId: "รหัสไฟล์ใน Drive", tokenHash: "รหัสเข้าระบบที่เข้ารหัส", expiresAt: "หมดอายุเมื่อ",
  title: "ชื่อเอกสาร", category: "หมวด", url: "ลิงก์", description: "รายละเอียด", contactLink: "ลิงก์ติดต่อ",
  event: "กิจกรรม", rawStartDate: "วันเริ่ม (ระบบ)", rawEndDate: "วันสิ้นสุด (ระบบ)", password: "รหัสผ่าน", key: "รายการ", value: "ค่า"
};
// หัวตารางที่ใช้คำต่างจากด้านบนเฉพาะบางแท็บ
var TAB_HEADERS_TH = {
  sites: { name: "ชื่อสถานประกอบการ", location: "ที่ตั้ง" },
  files: { name: "ชื่อไฟล์" },
  admins: { name: "ชื่อเจ้าหน้าที่" }
};

var STATUS_TH = { pending: "รอตรวจสอบ", preparing: "กำลังจัดเตรียม", accepted: "ตอบรับแล้ว", rejected: "ปฏิเสธ" };
var MAJOR_TH = { halal_food: "อาหารฮาลาล", digital_tech: "เทคโนโลยีดิจิทัล", info_tech: "เทคโนโลยีสารสนเทศ", data_science: "วิทยาการข้อมูล" };
var TYPE_TH = { internship: "ฝึกงาน", coop: "สหกิจศึกษา" };
var CODED_COLS = {
  studentStatuses: { status: STATUS_TH, major: MAJOR_TH, internshipType: TYPE_TH },
  accounts: { status: { pending: "รออนุมัติ", approved: "ใช้งานได้", rejected: "ไม่อนุมัติ", suspended: "ระงับ" }, major: MAJOR_TH },
  requests: { status: { submitted: "รอตรวจ", returned: "ส่งกลับให้แก้", approved: "อนุมัติ", rejected: "ไม่อนุมัติ", cancelled: "ยกเลิก" }, type: TYPE_TH }
};
// คำอื่นที่เจ้าหน้าที่อาจพิมพ์เอง
var ALSO_MEANS = { "สหกิจ": "coop", "ไม่ตอบรับ": "rejected", "ตอบรับ": "accepted" };

function headerThai(tab, key) { return (TAB_HEADERS_TH[tab] || {})[key] || HEADERS_TH[key] || key; }
function headerKey(tab, label) {
  var text = String(label).trim(), own = TAB_HEADERS_TH[tab] || {}, found = "";
  Object.keys(own).forEach(function(k) { if (own[k] === text) found = k; });
  if (!found) Object.keys(HEADERS_TH).forEach(function(k) { if (HEADERS_TH[k] === text) found = k; });
  return found || text;
}
function valueThai(tab, key, v) {
  var words = (CODED_COLS[tab] || {})[key];
  return words && words[v] ? words[v] : v;
}
function valueCode(tab, key, v) {
  var words = (CODED_COLS[tab] || {})[key], text = String(v).trim();
  if (!words || !text || words[text]) return words ? text : v;
  for (var code in words) if (words[code] === text) return code;
  return words[ALSO_MEANS[text]] ? ALSO_MEANS[text] : v;
}

// สิ่งที่เขียนลงช่องจริง: รหัสเป็นคำไทย และวันฝึกเป็นวันที่จริง จะได้เรียงและเลือกจากปฏิทินได้
function cellOut(tab, key, v) {
  if (tab === "studentStatuses" && (key === "startDate" || key === "endDate") && /^'?\d{4}-\d\d-\d\d$/.test(v))
    return Utilities.parseDate(String(v).replace("'", ""), getSS().getSpreadsheetTimeZone(), "yyyy-MM-dd");
  return valueThai(tab, key, v);
}

function openTab(key) {
  var sheet = null;
  TABS[key].forEach(function(name) { sheet = sheet || getSS().getSheetByName(name); });
  return sheet ? thaiTab(key, sheet) : null;
}
function newTab(key, headers, hidden) {
  var tab = thaiTab(key, getSS().insertSheet(TABS[key][0]));
  tab.addHeaders(headers);
  tab.sheet.setFrozenRows(1);
  if (hidden) { try { tab.sheet.hideSheet(); } catch (err) {} }
  return tab;
}

// ใช้แทนแท็บจริง: อ่านออกมาเป็นรหัสที่เว็บรู้จัก เขียนกลับเป็นคำภาษาไทย
function thaiTab(key, sheet) {
  var heads = null; // รหัสหัวตารางของแต่ละคอลัมน์
  function head(c) {
    if (!heads) {
      var width = sheet.getLastColumn();
      heads = width ? sheet.getRange(1, 1, 1, width).getValues()[0].map(function(h) { return headerKey(key, h); }) : [];
    }
    return heads[c - 1];
  }
  function out(r, c, v) {
    if (r > 1) return cellOut(key, head(c), v);
    head(c);
    heads[c - 1] = String(v);
    return headerThai(key, v);
  }
  return {
    sheet: sheet,
    getDataRange: function() {
      return { getValues: function() {
        var data = sheet.getDataRange().getValues();
        if (!data.length) return data;
        heads = data[0].map(function(h) { return headerKey(key, h); });
        data[0] = heads.slice();
        if (CODED_COLS[key]) heads.forEach(function(h, c) {
          if (CODED_COLS[key][h]) for (var i = 1; i < data.length; i++) data[i][c] = valueCode(key, h, data[i][c]);
        });
        return data;
      } };
    },
    getRange: function(r, c, rows, cols) {
      var range = rows ? sheet.getRange(r, c, rows, cols) : sheet.getRange(r, c);
      return {
        setValue: function(v) { range.setValue(out(r, c, v)); },
        setValues: function(grid) { range.setValues(grid.map(function(row, i) { return row.map(function(v, j) { return out(r + i, c + j, v); }); })); }
      };
    },
    addHeaders: function(list) { heads = list.slice(); sheet.appendRow(list.map(function(h) { return headerThai(key, h); })); },
    appendRow: function(row) { sheet.appendRow(row.map(function(v, i) { return cellOut(key, head(i + 1), v); })); },
    deleteRow: function(n) { sheet.deleteRow(n); }
  };
}

function getDataVersion() {
  return CacheService.getScriptCache().get("data_version") || "1";
}

/* ------------------------------------------------------------------ */
/* Caches                                                              */
/* Each cached copy carries a stamp. Writers change the stamp only      */
/* after the sheet is really saved, and a reader keeps its copy only    */
/* when the stamp did not change while it was reading. So a copy that   */
/* was read just before a change can never be served after it.          */
/* ------------------------------------------------------------------ */

var _dirtyPriv = {}, _dirtyStudents = {}, _dirtyPub = {}, _newVersion = "";

function stampOf(key) { return CacheService.getScriptCache().get("gen_" + key) || "0"; }

// Marks a shared sheet as changed; the returned version is published by commitCaches()
function touchSheet(type) {
  _dirtyPub[type] = 1;
  if (!_newVersion) _newVersion = String(Date.now());
  if (!_insideLock) { var v = _newVersion; commitCaches(); return v; }
  return _newVersion;
}

function commitCaches() {
  var put = {}, drop = [], stamp = newToken().slice(0, 12), pub = Object.keys(_dirtyPub);
  Object.keys(_dirtyPriv).forEach(function(k) { put["gen_" + k] = stamp; drop.push("priv_rows_" + k); });
  Object.keys(_dirtyStudents).forEach(function(k) { put["gen_st_" + k] = stamp; drop.push("st_bnd_" + k); });
  if (pub.length) {
    pub.forEach(function(k) { put["gen_pub_" + k] = stamp; drop.push("pub_sheet_" + k); });
    drop.push("all_public_data");
    put.data_version = _newVersion || String(Date.now());
    put.last_changed_sheet = pub.length > 1 ? "several" : pub[0];
  }
  _dirtyPriv = {}; _dirtyStudents = {}; _dirtyPub = {}; _newVersion = "";
  if (!drop.length) return;
  var cache = CacheService.getScriptCache();
  cache.putAll(put, 21600);
  cache.removeAll(drop);
}

// Someone edited the sheet by hand: show it on the website at once
function onEdit(e) {
  try {
    // The summary pages only read the data, so choosing a year or a term there changes nothing on the website
    if (e && e.range && typeof isReportTab === "function" && isReportTab(e.range.getSheet().getName())) return;
    refreshWebsite();
  } catch (err) {}
}
function onOpen() {
  try {
    var menu = SpreadsheetApp.getUi().createMenu("WISE").addItem("อัปเดตเว็บให้ตรงกับชีต", "refreshWebsite");
    if (typeof buildReport === "function") {
      menu.addSeparator().addItem("จัดหน้าชีตใหม่ (สรุป กราฟ รายชื่อ)", "buildReport")
        .addItem("แสดงแท็บของระบบ", "showSystemTabs").addItem("ซ่อนแท็บของระบบ", "hideSystemTabs");
    }
    menu.addToUi();
  } catch (err) {}
}
function refreshWebsite() {
  ["sites", "schedules", "forms", "studentStatuses", "settings"].forEach(function(k) { _dirtyPub[k] = 1; });
  Object.keys(SHEETS).forEach(function(k) { _dirtyPriv[k] = 1; });
  CacheService.getScriptCache().remove("admin_keys");
  commitCaches();
}

var BACKEND_VERSION = "2026-12-30";

/* ================================================================== */
/* ขั้นตอนครั้งแรก: อนุญาตให้สคริปต์ใช้ Google Drive                   */
/* 0. Project Settings (รูปเฟือง) → Script Properties → Add property   */
/*    ชื่อ DRIVE_ROOT_ID ค่า = ลิงก์หรือ ID ของโฟลเดอร์ Drive ที่เก็บไฟล์  */
/* 1. เลือกฟังก์ชัน setupDrive ในแถบด้านบน แล้วกด Run                  */
/* 2. Google จะขอสิทธิ์ → Review permissions → เลือกบัญชี → Allow       */
/*    (ถ้าขึ้น "Google hasn't verified this app" ให้กด Advanced →        */
/*     Go to ... (unsafe) เพราะเป็นสคริปต์ของเราเอง)                     */
/* 3. ดูผลใน Execution log ว่าขึ้น "พร้อมใช้งาน"                         */
/* 4. Deploy → Manage deployments → ดินสอ → New version → Deploy          */
/* ================================================================== */
function setupDrive() {
  CacheService.getScriptCache().remove("drive_status");
  // Forget cached folder ids, in case the shared folder became reachable
  CacheService.getScriptCache().removeAll(Object.keys(DRIVE_FOLDERS).map(function(k) { return "fld_" + k; }));
  var root = driveRoot();
  var head = root.fallback
    ? "⚠ เปิดโฟลเดอร์ที่กำหนดไม่ได้ (" + root.reason + ")\n" +
      (driveRootId()
        ? "  บัญชี " + Session.getEffectiveUser().getEmail() + " ต้องมีสิทธิ์ Editor ในโฟลเดอร์ https://drive.google.com/drive/folders/" + driveRootId() + "\n"
        : "  ไปที่ Project Settings (รูปเฟือง) → Script Properties → Add script property: DRIVE_ROOT_ID = ลิงก์หรือ ID ของโฟลเดอร์\n") +
      "  ระหว่างนี้ไฟล์จะถูกเก็บที่ " + root.folder.getUrl() + " แทน"
    : "✓ โฟลเดอร์หลัก: " + root.folder.getName();
  var lines = Object.keys(DRIVE_FOLDERS).map(function(k) {
    var folder = driveFolder(k);
    // Create and remove a small test file so every Drive permission the site needs is granted now
    var test = folder.createFile(Utilities.newBlob("WISE test", "text/plain", "wise-permission-test.txt"));
    shareByLink(test);
    test.setTrashed(true);
    return "พร้อมใช้งาน · " + DRIVE_FOLDERS[k] + " · " + folder.getUrl();
  });
  lines.unshift(head);
  Logger.log(lines.join("\n"));
  return lines;
}

// ระยะเวลาที่ช่อง "อาจารย์นิเทศ" ถูกล็อกไว้ให้ผู้กรอก (ต่ออายุอัตโนมัติด้วย heartbeat จากหน้าเว็บ)
var LOCK_TTL_MS = 45 * 1000;
var LOCK_CACHE_KEY = "supervisor_locks";

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Sheets turns "2026-06-15" into a date; the website expects the text back
var DATE_COLS = { startDate: 1, endDate: 1, rawStartDate: 1, rawEndDate: 1, date: 1 };
function cellValue(header, v) {
  return DATE_COLS[header] && Object.prototype.toString.call(v) === "[object Date]" ? Utilities.formatDate(v, getSS().getSpreadsheetTimeZone(), "yyyy-MM-dd") : v;
}

function sheetToObjects(sheet) {
  var data = sheet.getDataRange().getValues();
  if (data.length === 0) return [];
  var headers = data[0];
  // Empty rows between the data are skipped, and so are rows with only a system id left in them
  return data.slice(1).filter(function(row) { return row.some(function(v, i) { return v !== "" && headers[i] !== "id"; }); }).map(function(row) {
    var obj = {};
    headers.forEach(function(header, i) { if (String(header) !== "") obj[header] = cellValue(header, row[i]); });
    return obj;
  });
}

/* ------------------------------------------------------------------ */
/* Supervisor field locks (stored in CacheService, auto-expire)        */
/* ------------------------------------------------------------------ */

function readLocks() {
  var raw = CacheService.getScriptCache().get(LOCK_CACHE_KEY);
  var locks = raw ? JSON.parse(raw) : {};
  var now = Date.now();
  Object.keys(locks).forEach(function(id) {
    if (!locks[id] || locks[id].until < now) delete locks[id];
  });
  return locks;
}

function writeLocks(locks) {
  // cache max lifetime 6 hours; individual entries carry their own expiry
  CacheService.getScriptCache().put(LOCK_CACHE_KEY, JSON.stringify(locks), 21600);
}

function withScriptLock(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  // Rows read before the lock may be out of date, so read them from the sheet again
  _memPrivRows = {};
  _memStatusRows = null;
  _insideLock = true;
  try {
    return fn();
  } finally {
    SpreadsheetApp.flush();
    _insideLock = false;
    commitCaches();
    lock.releaseLock();
  }
}

function handleLock(params) {
  if (!canSeeStudents(params)) return { status: "unauthorized" };
  var id = String(params.id || "");
  var clientId = String(params.clientId || "");
  if (!id || !clientId) return { status: "error", message: "missing id/clientId" };

  return withScriptLock(function() {
    var locks = readLocks();
    var current = locks[id];
    if (params.action === "release") {
      if (current && current.by === clientId) {
        delete locks[id];
        writeLocks(locks);
      }
      return { status: "success" };
    }
    // acquire / heartbeat
    if (current && current.by !== clientId) {
      return { status: "locked", lock: current };
    }
    locks[id] = { by: clientId, name: String(params.name || ""), until: Date.now() + LOCK_TTL_MS };
    writeLocks(locks);
    return { status: "success", until: locks[id].until };
  });
}

function handleSupervisorSave(params) {
  if (!canSeeStudents(params)) return { status: "unauthorized" };
  var id = String(params.id || "");
  var clientId = String(params.clientId || "");
  return withScriptLock(function() {
    var locks = readLocks();
    if (locks[id] && locks[id].by !== clientId) {
      return { status: "locked", lock: locks[id] };
    }

    var sheet = openTab("studentStatuses");
    if (!sheet) return { status: "error", message: "Sheet not found" };

    var data = sheet.getDataRange().getValues();
    if (data.length === 0) return { status: "error", message: "Empty sheet" };
    var headers = data[0];
    var supCol = headers.indexOf("supervisor");
    if (supCol === -1) {
      sheet.getRange(1, headers.length + 1).setValue("supervisor");
      supCol = headers.length;
      headers.push("supervisor");
    }
    var idCol = headers.indexOf("id");
    var sidCol = headers.indexOf("studentId");
    var updCol = headers.indexOf("lastUpdated");

    var rowIndex = -1;
    for (var i = 1; i < data.length; i++) {
      if (idCol !== -1 && String(data[i][idCol]).trim() === id) { rowIndex = i + 1; break; }
    }
    if (rowIndex === -1 && params.studentId && sidCol !== -1) {
      for (var j = 1; j < data.length; j++) {
        if (String(data[j][sidCol]).trim() === String(params.studentId).trim()) { rowIndex = j + 1; break; }
      }
    }
    if (rowIndex === -1) return { status: "error", message: "Row not found" };

    var now = Date.now();
    sheet.getRange(rowIndex, supCol + 1).setValue(safeCell(str(params.supervisor, 200)));
    if (updCol !== -1) sheet.getRange(rowIndex, updCol + 1).setValue(now);

    if (locks[id]) {
      delete locks[id];
      writeLocks(locks);
    }
    if (sidCol !== -1) invalidateStudentBundle(data[rowIndex - 1][sidCol]);
    return { status: "success", lastUpdated: now, version: touchSheet("studentStatuses") };
  });
}

// full = true only for staff and shared-link holders; everyone else gets rows without names or IDs
function handleLive(params, full) {
  var cache = CacheService.getScriptCache();
  var currentVersion = getDataVersion();
  var clientVersion = (params && params.v) ? String(params.v).trim() : "";
  var locks = readLocks();

  if (clientVersion && clientVersion === currentVersion) {
    return {
      status: "success",
      serverTime: Date.now(),
      version: currentVersion,
      unchanged: true,
      locks: full ? locks : {}
    };
  }

  var statuses = getCachedSheet("studentStatuses");
  if (!full) statuses = publicStatuses(statuses);
  var changedSheet = cache.get("last_changed_sheet") || "studentStatuses";
  return {
    status: "success",
    serverTime: Date.now(),
    version: currentVersion,
    unchanged: false,
    changedSheet: changedSheet,
    studentStatuses: statuses,
    rows: full ? statuses.map(function(r) {
      return { id: r.id, studentId: r.studentId, supervisor: r.supervisor || "", lastUpdated: r.lastUpdated };
    }) : [],
    locks: full ? locks : {}
  };
}

/* ------------------------------------------------------------------ */
/* Who may see student names: staff sessions and shared-link holders   */
/* ------------------------------------------------------------------ */

// Public pages only need totals and places, so names, IDs, remarks and supervisors stay on the server.
// The "anon-" ids also mark these rows: handlePost refuses to write them back over the real ones.
function publicStatuses(rows) {
  return rows.map(function(r, i) {
    return {
      id: "anon-" + (i + 1), status: r.status, major: r.major, internshipType: r.internshipType,
      location: r.location, position: r.position, term: r.term, academicYear: r.academicYear,
      startDate: r.startDate, endDate: r.endDate, lastUpdated: 0
    };
  });
}

// Key inside the "share with lecturers" link. Staff can replace it on the share screen, which closes all old links.
function shareKey() { return secretProp("SHARE_KEY"); }
function secretProp(name) {
  var props = PropertiesService.getScriptProperties();
  var k = props.getProperty(name);
  if (!k) { k = newToken().slice(0, 32); props.setProperty(name, k); }
  return k;
}

function canSeeStudents(params) {
  if (isAdminKey(params.adminKey)) return true;
  var k = String(params.shareKey || "");
  return k.length >= 32 && k === shareKey();
}

function handleStaffData(params) {
  if (!canSeeStudents(params)) return { status: "unauthorized" };
  if (params.op === "shareKey") {
    return isAdminKey(params.adminKey) ? { status: "success", shareKey: shareKey() } : { status: "unauthorized" };
  }
  // A new key closes every link shared before
  if (params.op === "newShareKey") {
    if (!isAdminKey(params.adminKey)) return { status: "unauthorized" };
    PropertiesService.getScriptProperties().deleteProperty("SHARE_KEY");
    return { status: "success", shareKey: shareKey() };
  }
  return handleLive(params, true);
}

/* ------------------------------------------------------------------ */
/* Site settings (logo / favicon / title) - key/value sheet           */
/* ------------------------------------------------------------------ */

function handleSettingsSave(params) {
  var items = params.data || [], big = items.filter(function(it) { return String(it.value || "").length > 49000; })[0]; // a cell holds 50,000 characters
  if (big) return { status: "error", message: "setting_too_long", key: String(big.key) };
  return withScriptLock(function() {
    var sheet = openTab("settings") || newTab("settings", ["key", "value"], true);
    var data = sheet.getDataRange().getValues(), rowOf = {};
    for (var i = 1; i < data.length; i++) rowOf[String(data[i][0])] = i + 1;
    items.forEach(function(it) {
      var value = safeCell(String(it.value || ""));
      if (rowOf[it.key]) sheet.getRange(rowOf[it.key], 2).setValue(value);
      else sheet.appendRow([String(it.key), value]);
    });
    return { status: "success", version: touchSheet("settings") };
  });
}

/* ------------------------------------------------------------------ */
/* Translation (Google's built-in LanguageApp: free, no API key)       */
/* ------------------------------------------------------------------ */

var TRANSLATE_LANGS = ["th", "en", "ar", "ms"];

// params.items = { key: "text", ... }, params.source = "th" (default)
// returns { status, data: { key: { th, en, ar, ms } } }
function handleTranslate(params) {
  var items = params.items || {};
  var source = TRANSLATE_LANGS.indexOf(params.source) >= 0 ? params.source : "th";
  var cache = CacheService.getScriptCache();
  var out = {};
  Object.keys(items).forEach(function(key) {
    var text = String(items[key] == null ? "" : items[key]).trim();
    var result = { th: "", en: "", ar: "", ms: "" };
    result[source] = text;
    TRANSLATE_LANGS.forEach(function(lang) {
      if (lang === source || !text) { result[lang] = text; return; }
      var cacheKey = "tr_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, source + ">" + lang + ":" + text, Utilities.Charset.UTF_8));
      var hit = cache.get(cacheKey);
      if (hit !== null) { result[lang] = hit; return; }
      try {
        result[lang] = LanguageApp.translate(text, source, lang);
        cache.put(cacheKey, result[lang], 21600);
      } catch (err) {
        result[lang] = text;
      }
    });
    out[key] = result;
  });
  return { status: "success", data: out };
}

/* ------------------------------------------------------------------ */
/* PDF upload to Google Drive (documents centre)                       */
/* ------------------------------------------------------------------ */

var UPLOAD_MAX_BYTES = 20 * 1024 * 1024;

// All uploads live in this Drive folder, one sub-folder per kind of file
var DRIVE_ROOT_ID = "1Tmz9c0uTuXyR2Qq6Z0UZF2Km23nQ5kpr";

function driveRootId() {
  var v = String(PropertiesService.getScriptProperties().getProperty("DRIVE_ROOT_ID") || DRIVE_ROOT_ID || "").trim();
  var m = /folders\/([\w-]+)/.exec(v);
  return m ? m[1] : v;
}
var DRIVE_FOLDERS = {
  documents: "เอกสารดาวน์โหลด",
  photos: "รูปภาพนักศึกษา"
};

// The shared WISE folder; if the script owner cannot open it, a "WISE uploads" folder in the
// owner's own Drive is used instead so uploads still work (the admin page says which one is in use)
function driveRoot() {
  try {
    if (!driveRootId()) throw new Error("ยังไม่ได้ตั้ง DRIVE_ROOT_ID ใน Script Properties");
    return { folder: DriveApp.getFolderById(driveRootId()), fallback: false };
  } catch (err) {
    if (/permission.*DriveApp|auth\/drive/i.test(String(err && err.message || err))) throw err; // Drive not authorised yet
    var props = PropertiesService.getScriptProperties();
    var id = props.getProperty("WISE_FALLBACK_ROOT");
    if (id) { try { return { folder: DriveApp.getFolderById(id), fallback: true, reason: String(err.message || err) }; } catch (e2) {} }
    var made = DriveApp.createFolder("WISE uploads");
    props.setProperty("WISE_FALLBACK_ROOT", made.getId());
    return { folder: made, fallback: true, reason: String(err.message || err) };
  }
}

// Folder ids are cached, so an upload opens its folder in one Drive call instead of a search
function cachedFolder(key, find) {
  var cache = CacheService.getScriptCache();
  var id = cache.get("fld_" + key);
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) {} }
  var folder = find();
  cache.put("fld_" + key, folder.getId(), 21600);
  return folder;
}

function subFolder(parent, name) {
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function driveFolder(kind) {
  return cachedFolder(kind, function() { return subFolder(driveRoot().folder, DRIVE_FOLDERS[kind]); });
}

// Read-only health check shown on the admin upload screen
function driveStatus() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get("drive_status");
  if (hit) {
    try { return JSON.parse(hit); } catch (e) {}
  }
  var res;
  if (!driveRootId()) {
    res = { status: "success", drive: true, fallback: true, reason: "no_folder" };
  } else {
    try {
      var r = DriveApp.getFolderById(driveRootId());
      res = { status: "success", drive: true, fallback: false, folder: r.getName() };
    } catch (err) {
      var msg = String(err && err.message || err);
      if (/permission.*DriveApp|auth\/drive/i.test(msg)) res = { status: "success", drive: false, reason: "not_authorized" };
      else res = { status: "success", drive: true, fallback: true, reason: "no_access" };
    }
  }
  try { cache.put("drive_status", JSON.stringify(res), 1800); } catch (e) {}
  return res;
}

function shareByLink(file) {
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (err) {
    // Some Workspace domains block public links; fall back to people in the domain
    try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (err2) {}
  }
}

// params.fileName, params.data (data URL or bare base64) -> { status, id, url }
function handleUpload(params) {
  try {
    return uploadPdf(params);
  } catch (err) {
    return { status: "error", message: "drive: " + String(err && err.message || err) };
  }
}

function uploadPdf(params) {
  var name = String(params.fileName || "document.pdf").replace(/[\\\/:*?"<>|]/g, "_");
  if (!/\.pdf$/i.test(name)) name += ".pdf";
  var b64 = String(params.data || "");
  var comma = b64.indexOf(",");
  if (comma >= 0) b64 = b64.slice(comma + 1);
  var bytes = Utilities.base64Decode(b64);
  if (!bytes.length) return { status: "error", message: "empty file" };
  if (bytes.length > UPLOAD_MAX_BYTES) return { status: "error", message: "file too large" };
  // PDF files start with "%PDF"
  if (!(bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70)) return { status: "error", message: "not a pdf" };

  // One sub-folder per document category, e.g. เอกสารดาวน์โหลด/เอกสารสมัครงาน
  var sub = String(params.folder || "").replace(/[\\\/:*?"<>|]/g, "_").trim().slice(0, 60);
  var folder = driveFolder("documents");
  if (sub) { var parent = folder; folder = cachedFolder(parent.getId() + "/" + sub, function() { return subFolder(parent, sub); }); }
  var file = folder.createFile(Utilities.newBlob(bytes, "application/pdf", name));
  shareByLink(file);
  return { status: "success", id: file.getId(), url: "https://drive.google.com/file/d/" + file.getId() + "/view" };
}

/* ------------------------------------------------------------------ */
/* Staff authentication (checked on the server, never in the browser)  */
/* ------------------------------------------------------------------ */

var ADMIN_MAX_FAILS = 30;      // wrong staff passwords accepted from everyone together ...
var ADMIN_FAIL_WINDOW = 600;   // ... per 10 minutes, so passwords cannot be guessed by a program

// Read from the "Admins" tab: header "password" in A1, one password per row, and "name" in B1 for whose it is.
// Only a hash of each password is kept in the cache, and the passwords are never sent to a browser.
function adminKeys() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get("admin_keys");
  if (hit) {
    try { return JSON.parse(hit); } catch (e) {}
  }
  var sheet = adminSheet();
  var list = sheet ? sheetToObjects(sheet)
    .map(function(a, i) { return { pass: String(a.password || "").trim(), name: str(a.name, 80), row: i + 1 }; })
    .filter(function(a) { return a.pass; })
    .map(function(a) { return { hash: sha256Hex(a.pass), name: a.name, row: a.row }; }) : [];
  try { cache.put("admin_keys", JSON.stringify(list), 300); } catch (e) {}
  return list;
}
function adminSheet() { return openTab("admins"); }
function adminId(hash) { return sha256Hex(secretProp("ADMIN_LIST_KEY") + hash).slice(0, 16); }

// What the staff screen lists: whose password it is, never the password
function adminList(adminKey) {
  var mine = CacheService.getScriptCache().get("adm_" + String(adminKey || ""));
  return adminKeys().map(function(a) { return { id: adminId(a.hash), name: a.name, row: a.row, mine: a.hash === mine }; });
}

// adminKey is a session token from handleAdminLogin, never the password itself.
// Removing a password from the Admins tab also ends the sessions opened with it.
function isAdminKey(key) {
  var k = String(key || "").trim();
  if (k.length < 32) return false;
  var cache = CacheService.getScriptCache();
  var owner = cache.get("adm_" + k);
  if (!owner) return false;
  var ok = adminKeys().some(function(a) { return a.hash === owner; });
  if (ok) cache.put("adm_" + k, owner, SESSION_TTL);
  return ok;
}

function handleAdminsSave(params) {
  var item = params.item || {};
  return withScriptLock(function() {
    CacheService.getScriptCache().remove("admin_keys");
    var sheet = adminSheet() || newTab("admins", ["password", "name"], true);
    var data = sheet.getDataRange().getValues(), headers = data[0] || [];
    var pc = headers.indexOf("password"), nc = headers.indexOf("name");
    if (pc < 0) return { status: "error", message: "no_admins" };
    if (nc < 0) { nc = headers.length; sheet.getRange(1, nc + 1).setValue("name"); }
    var hashes = data.map(function(r, i) { var p = String(r[pc] || "").trim(); return i && p ? sha256Hex(p) : ""; });
    if (params.action === "add") {
      var pass = String(item.password || "").trim();
      if (pass.length < 8 || pass.length > 100) return { status: "error", message: "password_format" };
      if (weakPassword(pass)) return { status: "error", message: "password_weak" };
      if (hashes.indexOf(sha256Hex(pass)) >= 0) return { status: "error", message: "password_used" };
      var row = headers.map(function() { return ""; });
      row[pc] = "'" + pass; row[nc] = safeCell(str(item.name, 80));
      sheet.appendRow(row);
    } else if (params.action === "delete") {
      var at = -1;
      hashes.forEach(function(h, i) { if (h && adminId(h) === String(item.id)) at = i; });
      if (at < 0) return { status: "error", message: "not_found" };
      if (hashes.filter(String).length <= 1) return { status: "error", message: "last_admin" };
      sheet.deleteRow(at + 1);
    } else return { status: "error", message: "unknown op" };
    SpreadsheetApp.flush();
    return { status: "success", admins: adminList(params.adminKey) };
  });
}

function handleAdminLogin(params) {
  var cache = CacheService.getScriptCache();
  if (params.op === "logout") { cache.remove("adm_" + String(params.adminKey || "")); return { status: "success" }; }
  // Page reload in a staff session: hand the list back without asking for the password again
  if (params.adminKey) {
    return isAdminKey(params.adminKey) ? { status: "success", token: String(params.adminKey), admins: adminList(params.adminKey) } : { status: "unauthorized" };
  }
  var fails = Number(cache.get("adm_fails") || 0);
  if (fails >= ADMIN_MAX_FAILS) return { status: "error", message: "locked" };
  var list = adminKeys();
  if (!list.length) return { status: "error", message: "no_admins" };
  var pass = String(params.password || "").trim(), hash = sha256Hex(pass);
  if (!pass || !list.some(function(a) { return a.hash === hash; })) {
    cache.put("adm_fails", String(fails + 1), ADMIN_FAIL_WINDOW);
    return { status: "error", message: "wrong_password" };
  }
  var token = newToken();
  cache.put("adm_" + token, hash, SESSION_TTL);
  return { status: "success", token: token, admins: adminList(token) };
}

/* ------------------------------------------------------------------ */
/* Students: accounts, requests, logbook, diary, attendance, evaluation */
/* ------------------------------------------------------------------ */

var TZ = "Asia/Bangkok";
var SESSION_TTL = 21600; // 6 hours (CacheService maximum)
var REMEMBER_MS = 30 * 86400000; // "stay signed in on this device"
var PASS_MAX_FAILS = 5;
var PASS_LOCK_MS = 15 * 60 * 1000;
var SHEETS = {
  accounts: ["studentId", "name", "major", "phone", "email", "status", "passHash", "salt", "mustChange", "failed", "lockedUntil", "createdAt", "updatedAt"],
  requests: ["requestId", "studentId", "type", "status", "data", "staffNote", "recordId", "createdAt", "updatedAt"],
  logbook: ["studentId", "recordId", "data", "updatedAt"],
  diary: ["studentId", "recordId", "date", "text", "updatedAt"],
  workplace: ["studentId", "recordId", "lat", "lng", "radius", "address", "workStart", "workEnd", "lockedAt", "updatedAt"],
  attendance: ["studentId", "recordId", "date", "inTime", "inLat", "inLng", "inAcc", "inDist", "outTime", "outLat", "outLng", "outAcc", "outDist"],
  evalLinks: ["token", "studentId", "recordId", "createdAt"],
  evaluations: ["token", "studentId", "recordId", "evaluatorName", "evaluatorPosition", "scores", "comment", "avg", "percent", "level", "submittedAt"],
  photo: ["studentId", "fileId", "updatedAt"],
  sessions: ["tokenHash", "studentId", "salt", "expiresAt", "createdAt"],
  files: ["fileId", "studentId", "requestId", "name", "mime", "size", "driveId", "createdAt"]
};

var PHOTO_MAX_BYTES = 2 * 1024 * 1024;
function photoUrl(fileId) {
  if (!fileId) return "";
  return "https://lh3.googleusercontent.com/d/" + fileId;
}

// Saves the student's profile photo in Drive: รูปภาพนักศึกษา/<studentId> <name>.jpg, replacing the old one
function savePhoto(studentId, dataUrl) {
  var m = /^data:(image\/(jpeg|png|webp));base64,(.+)$/.exec(String(dataUrl || ""));
  if (!m) return { status: "error", message: "photo_format" };
  var bytes = Utilities.base64Decode(m[3]);
  if (!bytes.length || bytes.length > PHOTO_MAX_BYTES) return { status: "error", message: "photo_size" };
  var rec = studentRecords(studentId)[0];
  var ext = m[2] === "jpeg" ? "jpg" : m[2];
  var name = (String(studentId) + " " + String(rec ? rec.name : "")).trim().replace(/[\\\/:*?"<>|]/g, "_") + "." + ext;
  var file;
  try {
    file = driveFolder("photos").createFile(Utilities.newBlob(bytes, m[1], name));
    shareByLink(file);
  } catch (err) {
    return { status: "error", message: "drive: " + String(err && err.message || err) };
  }
  return withScriptLock(function() {
    var row = null;
    privRows("photo").forEach(function(r) { if (sameId(r.studentId, studentId)) row = r; });
    if (row && row.fileId) { try { DriveApp.getFileById(String(row.fileId)).setTrashed(true); } catch (err) {} }
    privWrite("photo", row && row._row, { studentId: studentId, fileId: file.getId(), updatedAt: Date.now() });
    invalidateStudentBundle(studentId);
    return { status: "success", photo: photoUrl(file.getId()) };
  });
}

function studentPhoto(studentId) {
  var url = "";
  privRows("photo").forEach(function(r) { if (sameId(r.studentId, studentId) && r.fileId) url = photoUrl(String(r.fileId)); });
  return url;
}

var _memPrivRows = {};
var _insideLock = false;
var _memStatusRows = null;

function invalidateStudentBundle(studentId) {
  _dirtyStudents[normId(studentId)] = 1;
  if (!_insideLock) commitCaches();
}

function getCachedSheet(key) {
  var cache = CacheService.getScriptCache(), stamp = stampOf("pub_" + key);
  var cached = cache.get("pub_sheet_" + key);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  var sheet = openTab(key);
  if (sheet && key !== "settings") fillIds(sheet, key);
  var rows = sheet ? sheetToObjects(sheet) : [];
  cacheIfCurrent("pub_sheet_" + key, "pub_" + key, stamp, rows);
  return rows;
}

function cacheIfCurrent(cacheKey, stampKey, stamp, value) {
  try {
    var text = JSON.stringify(value);
    if (text.length < 95000 && stampOf(stampKey) === stamp) CacheService.getScriptCache().put(cacheKey, text, 1800);
  } catch (e) {} // over the 100 KB limit: read from the sheet next time
}

// Rows typed into the sheet by hand have no id. Without one the website cannot edit or delete them, so give them one.
function fillIds(sheet, key) {
  try {
    var need = function() {
      var data = sheet.getDataRange().getValues(), col = (data[0] || []).indexOf("id"), seen = {}, todo = [];
      if (col < 0) return { col: col, todo: todo };
      for (var i = 1; i < data.length; i++) {
        var id = String(data[i][col]).trim();
        if (!data[i].some(function(v, c) { return v !== "" && c !== col; })) continue;
        if (!id || seen[id]) todo.push(i + 1);
        seen[id] = 1;
      }
      return { col: col, todo: todo };
    };
    if (!need().todo.length) return;
    var fix = function() { var n = need(); n.todo.forEach(function(r) { sheet.getRange(r, n.col + 1).setValue(key.slice(0, 3) + "-" + newToken().slice(0, 12)); }); };
    if (_insideLock) fix(); else withScriptLock(fix);
  } catch (err) {}
}

function privSheet(key) {
  return openTab(key) || newTab(key, SHEETS[key], true);
}

// Rows as objects, each with _row (1-based sheet row)
function privRows(key) {
  if (_memPrivRows[key]) return _memPrivRows[key];
  var cache = CacheService.getScriptCache(), stamp = stampOf(key);
  var cached = _insideLock ? null : cache.get("priv_rows_" + key);
  if (cached) {
    try {
      var parsed = JSON.parse(cached);
      _memPrivRows[key] = parsed;
      return parsed;
    } catch (e) {}
  }
  var sheet = privSheet(key);
  var data = sheet.getDataRange().getValues();
  if (data.length === 0) return [];
  var headers = data[0];
  var out = [];
  for (var i = 1; i < data.length; i++) {
    var o = { _row: i + 1 };
    headers.forEach(function(h, j) { o[h] = data[i][j]; });
    out.push(o);
  }
  _memPrivRows[key] = out;
  if (!_insideLock) cacheIfCurrent("priv_rows_" + key, key, stamp, out);
  return out;
}

// Columns Sheets must keep as plain text (IDs with leading zeros, dates, clock times, tokens)
var TEXT_COLS = { studentId: 1, phone: 1, salt: 1, passHash: 1, requestId: 1, recordId: 1, date: 1, workStart: 1, workEnd: 1, token: 1, tokenHash: 1, fileId: 1, driveId: 1 };

function privWrite(key, row, obj) {
  delete _memPrivRows[key];
  _dirtyPriv[key] = 1; // the cached copy is dropped once the lock ends and the sheet is saved
  var sheet = privSheet(key);
  var headers = SHEETS[key];
  var values = [headers.map(function(h) {
    var v = obj[h] === undefined || obj[h] === null ? "" : obj[h];
    if (TEXT_COLS[h] && v !== "") { v = String(v); if (v.charAt(0) !== "'") v = "'" + v; }
    return v;
  })];
  values[0] = values[0].map(safeCell);
  if (row) sheet.getRange(row, 1, 1, headers.length).setValues(values);
  else sheet.appendRow(values[0]);
}

// Text typed by students must never run as a formula inside the sheet
function safeCell(v) {
  return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
}

// Sheets may store a numeric ID as a number and drop leading zeros, so compare digits loosely
function normId(v) {
  var s = String(v === null || v === undefined ? "" : v).trim();
  return /^\d+$/.test(s) ? s.replace(/^0+(?=\d)/, "") : s;
}
function sameId(a, b) { return normId(a) === normId(b); }

function sha256Hex(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  var hex = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i];
    if (b < 0) b += 256;
    var s = b.toString(16);
    hex += (s.length === 1 ? "0" + s : s);
  }
  return hex;
}

function hashPassword(pass, salt) {
  var h = salt + ":" + pass;
  for (var i = 0; i < 1000; i++) h = sha256Hex(h + salt);
  return h;
}

function newToken() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ""); }

function statusRows() {
  if (_memStatusRows) return _memStatusRows;
  var sheet = openTab("studentStatuses");
  _memStatusRows = sheet ? sheetToObjects(sheet) : [];
  return _memStatusRows;
}

function studentRecords(studentId) {
  return statusRows().filter(function(r) { return sameId(r.studentId, studentId); });
}

// The session remembers the password salt, so changing or resetting the password signs out every old session.
// remember = also keep it for 30 days in the StudentSessions tab, as a hash (call this inside withScriptLock).
function startSession(account, remember) {
  var token = newToken(), now = Date.now();
  CacheService.getScriptCache().put("st_" + token, JSON.stringify({ s: String(account.studentId), k: String(account.salt) }), SESSION_TTL);
  if (remember) {
    var free = null;
    privRows("sessions").forEach(function(r) { if (!free && !(Number(r.expiresAt) > now)) free = r; }); // reuse a finished row
    privWrite("sessions", free && free._row, { tokenHash: sha256Hex(token), studentId: account.studentId, salt: account.salt, expiresAt: now + REMEMBER_MS, createdAt: now });
  }
  return token;
}

function keptSession(token) {
  if (String(token).length < 32) return null;
  var hash = sha256Hex(String(token)), found = null;
  privRows("sessions").forEach(function(r) { if (String(r.tokenHash) === hash && Number(r.expiresAt) > Date.now()) found = r; });
  return found;
}

function endSession(token) {
  CacheService.getScriptCache().remove("st_" + String(token));
  if (!keptSession(token)) return;
  withScriptLock(function() {
    var row = keptSession(token);
    if (row) privWrite("sessions", row._row, {});
  });
}

function findAccount(studentId) {
  var found = null;
  privRows("accounts").forEach(function(r) { if (r.studentId !== "" && sameId(r.studentId, studentId)) found = r; });
  return found;
}

// The approved account behind a token, or null
function sessionAccount(token) {
  if (!token) return null;
  var cache = CacheService.getScriptCache();
  var ses = parseJson(cache.get("st_" + String(token)), null);
  if (!ses) {
    var kept = keptSession(token);
    if (!kept) return null;
    ses = { s: String(kept.studentId), k: String(kept.salt) };
    cache.put("st_" + String(token), JSON.stringify(ses), SESSION_TTL);
  }
  var acc = findAccount(ses.s);
  return acc && acc.status === "approved" && String(acc.salt) === ses.k ? acc : null;
}

function publicAccount(a) {
  return { studentId: String(a.studentId), name: String(a.name || ""), major: String(a.major || ""), phone: String(a.phone || ""),
    email: String(a.email || ""), status: String(a.status || ""), mustChange: String(a.mustChange) === "1", createdAt: Number(a.createdAt) || 0 };
}

function todayStr() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd"); }

function haversine(lat1, lng1, lat2, lng2) {
  var R = 6371000, toRad = Math.PI / 180;
  var dLat = (lat2 - lat1) * toRad, dLng = (lng2 - lng1) * toRad;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

var DEFAULT_CRITERIA = [
  { id: "work", title: "การปฏิบัติงาน", items: [] },
  { id: "skill", title: "ความรู้ความสามารถ", items: [] },
  { id: "duty", title: "ความรับผิดชอบต่อหน้าที่", items: [] },
  { id: "person", title: "ลักษณะส่วนบุคคล", items: [] }
];

function evalCriteria() {
  var sheet = openTab("settings");
  if (sheet) {
    var rows = sheetToObjects(sheet);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].key) === "evalCriteria" && rows[i].value) {
        try {
          var c = JSON.parse(rows[i].value);
          if (Array.isArray(c) && c.length) return c;
        } catch (err) {}
      }
    }
  }
  return DEFAULT_CRITERIA;
}

// A category with no sub-items is scored as a single question
function criteriaQuestions(criteria) {
  var qs = [];
  criteria.forEach(function(cat) {
    var items = (cat.items || []).filter(function(it) { return it && String(it.title || "").trim(); });
    if (!items.length) qs.push({ id: cat.id, cat: cat.id });
    else items.forEach(function(it) { qs.push({ id: cat.id + "." + it.id, cat: cat.id }); });
  });
  return qs;
}

function evalLevel(avg) {
  if (avg >= 4.5) return "ดีมาก";
  if (avg >= 3.5) return "ดี";
  if (avg >= 2.5) return "ปานกลาง";
  if (avg >= 1.5) return "พอใช้";
  return "ควรปรับปรุง";
}

// Overall average = mean of the category averages (each ด้าน weighs the same)
function scoreEvaluation(criteria, scores) {
  var qs = criteriaQuestions(criteria);
  var byCat = {};
  for (var i = 0; i < qs.length; i++) {
    var v = Number(scores[qs[i].id]);
    if (!(v >= 1 && v <= 5)) return null;
    (byCat[qs[i].cat] = byCat[qs[i].cat] || []).push(v);
  }
  var cats = Object.keys(byCat).map(function(k) {
    var arr = byCat[k];
    return arr.reduce(function(a, b) { return a + b; }, 0) / arr.length;
  });
  var avg = cats.reduce(function(a, b) { return a + b; }, 0) / cats.length;
  avg = Math.round(avg * 100) / 100;
  return { avg: avg, percent: Math.round(avg / 5 * 10000) / 100, level: evalLevel(avg) };
}

function cleanRecord(r) {
  return {
    id: r.id, studentId: r.studentId, name: r.name, status: r.status, major: r.major,
    internshipType: r.internshipType, location: r.location, position: r.position, term: r.term,
    academicYear: r.academicYear, startDate: r.startDate, endDate: r.endDate, supervisor: r.supervisor || ""
  };
}

function parseJson(s, fallback) { try { return s ? JSON.parse(s) : fallback; } catch (err) { return fallback; } }

// Everything one student owns, grouped by status record id
function studentBundle(studentId) {
  var sidNorm = normId(studentId);
  var cache = CacheService.getScriptCache();
  // Staff changes to records, criteria or settings count too, so the data version is part of the stamp
  var stamp = _insideLock ? "" : getDataVersion() + "|" + stampOf("st_" + sidNorm);
  var cached = _insideLock ? null : cache.get("st_bnd_" + sidNorm);
  if (cached) {
    try {
      var hit = JSON.parse(cached), parsed = hit.bundle;
      if (hit.stamp !== stamp || !parsed) throw new Error("old");
      parsed.serverTime = Date.now();
      parsed.today = todayStr();
      return parsed;
    } catch (e) {}
  }

  var records = studentRecords(studentId).map(cleanRecord);
  var mine = function(key) { return privRows(key).filter(function(r) { return sameId(r.studentId, studentId); }); };
  var out = { studentId: String(studentId), photo: studentPhoto(studentId), records: records, logbooks: {}, diary: {}, workplaces: {}, attendance: {}, evalLinks: {}, evaluations: {}, criteria: evalCriteria(), today: todayStr(), serverTime: Date.now(), requests: [], account: null };
  var acc = findAccount(studentId);
  if (acc) out.account = publicAccount(acc);
  mine("requests").forEach(function(r) { if (r.requestId !== "") out.requests.push(publicRequest(r)); });
  mine("logbook").forEach(function(r) { out.logbooks[r.recordId] = { data: parseJson(r.data, {}), updatedAt: r.updatedAt }; });
  mine("diary").forEach(function(r) { (out.diary[r.recordId] = out.diary[r.recordId] || {})[String(r.date)] = String(r.text || ""); });
  mine("workplace").forEach(function(r) {
    out.workplaces[r.recordId] = { lat: Number(r.lat), lng: Number(r.lng), radius: Number(r.radius), address: r.address, workStart: r.workStart, workEnd: r.workEnd, locked: !!r.lockedAt };
  });
  mine("attendance").forEach(function(r) {
    (out.attendance[r.recordId] = out.attendance[r.recordId] || []).push({
      date: String(r.date), inTime: Number(r.inTime) || null, outTime: Number(r.outTime) || null,
      inDist: Number(r.inDist) || 0, outDist: Number(r.outDist) || 0,
      inLat: Number(r.inLat) || null, inLng: Number(r.inLng) || null, outLat: Number(r.outLat) || null, outLng: Number(r.outLng) || null
    });
  });
  mine("evalLinks").forEach(function(r) { out.evalLinks[r.recordId] = String(r.token); });
  mine("evaluations").forEach(function(r) {
    (out.evaluations[r.recordId] = out.evaluations[r.recordId] || []).push({
      evaluatorName: r.evaluatorName, evaluatorPosition: r.evaluatorPosition, scores: parseJson(r.scores, {}),
      comment: r.comment, avg: Number(r.avg), percent: Number(r.percent), level: r.level, submittedAt: Number(r.submittedAt)
    });
  });

  try {
    var text = JSON.stringify({ stamp: stamp, bundle: out });
    if (!_insideLock && text.length < 95000) cache.put("st_bnd_" + sidNorm, text, 1800);
  } catch (e) {}

  return out;
}

function ownsRecord(studentId, recordId) {
  return studentRecords(studentId).some(function(r) { return sameId(r.id, recordId); });
}

var MAJORS = ["halal_food", "digital_tech", "info_tech", "data_science"];

function str(v, max) { return String(v === null || v === undefined ? "" : v).trim().slice(0, max); }

// Passwords that a guesser tries first
function weakPassword(pass) {
  var low = pass.toLowerCase();
  if (/^(.)\1+$/.test(low) || /^(..)\1+$/.test(low) || "0123456789012345678901234567890".indexOf(low) >= 0 || "9876543210987654321098765432109".indexOf(low) >= 0) return true;
  return /^(password|passw0rd|qwerty|qwertyui|qwertyuiop|asdfghjk|asdfghjkl|abcdefgh|iloveyou|1q2w3e4r|1qaz2wsx|admin|welcome|fatoni|student)[0-9!@#$._-]{0,4}$/.test(low);
}
function passwordProblem(pass, studentId, phone) {
  if (pass.length < 8 || pass.length > 100) return "password_format";
  if (normId(pass) === normId(studentId)) return "password_is_id";
  if (weakPassword(pass) || (phone && pass.replace(/\D/g, "") === String(phone).replace(/\D/g, "") && /^[\d\s-]+$/.test(pass))) return "password_weak";
  return "";
}

// A new account waits for staff approval. A refused one may register again.
function registerStudent(params) {
  var sid = str(params.studentId, 20).replace(/[-\s]/g, "");
  var pass = String(params.password || "");
  var acc = { studentId: sid, name: str(params.name, 150), major: str(params.major, 40), phone: str(params.phone, 30), email: str(params.email, 120) };
  if (!/^\d{6,15}$/.test(sid)) return { status: "error", message: "id_format" };
  if (acc.name.length < 4 || MAJORS.indexOf(acc.major) < 0 || acc.phone.replace(/\D/g, "").length < 9) return { status: "error", message: "missing" };
  if (acc.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acc.email)) return { status: "error", message: "email" };
  var bad = passwordProblem(pass, sid, acc.phone);
  if (bad) return { status: "error", message: bad };

  var cache = CacheService.getScriptCache();
  var recent = Number(cache.get("reg_count") || 0);
  if (recent >= 300) return { status: "error", message: "busy" }; // stops a program filling the sheet
  cache.put("reg_count", String(recent + 1), 600);

  // The same form sent twice (the first answer got lost on the way): it is already saved
  var sent = findAccount(sid);
  if (sent && sent.status === "pending" && hashPassword(pass, String(sent.salt)) === String(sent.passHash)) return { status: "success", accountStatus: "pending" };

  acc.salt = newToken().slice(0, 16);
  acc.passHash = hashPassword(pass, acc.salt);
  return withScriptLock(function() {
    var old = findAccount(sid);
    if (old && old.status !== "rejected") return { status: "error", message: "exists" };
    acc.status = "pending"; acc.mustChange = ""; acc.failed = 0; acc.lockedUntil = ""; acc.createdAt = Date.now(); acc.updatedAt = Date.now();
    privWrite("accounts", old && old._row, acc);
    return { status: "success", accountStatus: "pending" };
  });
}

function loginStudent(params) {
  var sid = str(params.studentId, 20).replace(/[-\s]/g, "");
  var pass = String(params.password || "");
  if (!sid || !pass) return { status: "error", message: "missing" };
  var acc = findAccount(sid);
  if (!acc) return { status: "error", message: "wrong_login" };
  var now = Date.now();
  if (Number(acc.lockedUntil) > now) return { status: "error", message: "locked", until: Number(acc.lockedUntil) };
  var hash = hashPassword(pass, String(acc.salt)), remember = params.remember === true;

  // The usual case writes nothing, so it does not wait for other students' writes
  if (!remember && hash === String(acc.passHash) && acc.status === "approved" && !Number(acc.failed) && !acc.lockedUntil) {
    return { status: "success", token: startSession(acc), bundle: studentBundle(acc.studentId) };
  }
  var res = withScriptLock(function() {
    acc = findAccount(sid);
    if (!acc) return { status: "error", message: "wrong_login" };
    if (hash !== String(acc.passHash)) {
      var failed = Number(acc.failed || 0) + 1, lock = failed >= PASS_MAX_FAILS;
      acc.failed = lock ? 0 : failed;
      acc.lockedUntil = lock ? now + PASS_LOCK_MS : "";
      privWrite("accounts", acc._row, acc);
      return lock ? { status: "error", message: "locked", until: acc.lockedUntil } : { status: "error", message: "wrong_login" };
    }
    if (Number(acc.failed) || acc.lockedUntil) { acc.failed = 0; acc.lockedUntil = ""; privWrite("accounts", acc._row, acc); }
    if (acc.status !== "approved") return { status: "error", message: "account_" + acc.status };
    return { status: "success", token: startSession(acc, remember) };
  });
  if (res.status === "success") res.bundle = studentBundle(acc.studentId);
  return res;
}

function changePassword(acc, params) {
  if (hashPassword(String(params.current || ""), String(acc.salt)) !== String(acc.passHash)) return { status: "error", message: "wrong_password" };
  var next = String(params.password || "");
  var bad = passwordProblem(next, acc.studentId, acc.phone);
  if (bad) return { status: "error", message: bad };
  var salt = newToken().slice(0, 16), hash = hashPassword(next, salt), remember = !!keptSession(params.token);
  return withScriptLock(function() {
    var row = findAccount(acc.studentId);
    if (!row) return { status: "expired" };
    row.salt = salt; row.passHash = hash; row.mustChange = ""; row.updatedAt = Date.now();
    privWrite("accounts", row._row, row);
    invalidateStudentBundle(acc.studentId);
    return { status: "success", token: startSession(row, remember), bundle: studentBundle(acc.studentId) };
  });
}

/* ---------- requests for an internship or co-op placement ---------- */

// Field name -> longest accepted text. Anything else sent by the browser is dropped.
var REQUEST_FIELDS = {
  term: 1, academicYear: 4, studyYear: 2, gpa: 5, credits: 4, prepHours: 4, phone: 30, email: 120, address: 400,
  emergencyName: 150, emergencyPhone: 30, orgName: 200, orgAddress: 400, orgContact: 150, orgContactPosition: 150,
  orgPhone: 30, orgEmail: 120, position: 150, jobDetail: 2000, projectTopic: 500, startDate: 10, endDate: 10, note: 1000
};
var REQUEST_REQUIRED = ["term", "academicYear", "studyYear", "gpa", "phone", "orgName", "orgAddress", "position", "startDate", "endDate"];

function publicRequest(r, files) {
  return { files: files || filesOf(r.requestId), id: String(r.requestId), type: String(r.type), status: String(r.status), data: parseJson(r.data, {}), staffNote: String(r.staffNote || ""),
    recordId: String(r.recordId || ""), createdAt: Number(r.createdAt) || 0, updatedAt: Number(r.updatedAt) || 0 };
}

function cleanRequest(type, input) {
  var d = {};
  Object.keys(REQUEST_FIELDS).forEach(function(k) { d[k] = str((input || {})[k], REQUEST_FIELDS[k]); });
  var need = REQUEST_REQUIRED.concat(type === "coop" ? ["credits", "prepHours"] : []);
  var missing = need.filter(function(k) { return !d[k]; });
  if (missing.length) return { error: "missing", fields: missing };
  if (!/^[12]$/.test(d.term) || !/^25\d\d$/.test(d.academicYear)) return { error: "term" };
  if (!(Number(d.gpa) >= 0 && Number(d.gpa) <= 4)) return { error: "gpa" };
  var day = /^\d{4}-\d{2}-\d{2}$/;
  if (!day.test(d.startDate) || !day.test(d.endDate) || d.endDate <= d.startDate) return { error: "dates" };
  return { data: d };
}

function saveRequest(acc, params) {
  var type = params.requestType === "coop" ? "coop" : params.requestType === "internship" ? "internship" : "";
  if (!type) return { status: "error", message: "type" };
  var clean = cleanRequest(type, params.data);
  if (clean.error) return { status: "error", message: clean.error, fields: clean.fields };
  return withScriptLock(function() {
    var now = Date.now(), row = null, open = false;
    privRows("requests").forEach(function(r) {
      if (!sameId(r.studentId, acc.studentId)) return;
      if (params.requestId && String(r.requestId) === String(params.requestId)) row = r;
      else if (r.status === "submitted" || r.status === "returned") open = true;
    });
    // "nonce" is made by the browser once per form, so a form sent twice is saved once
    var nonce = /^[a-z0-9]{12}$/.test(String(params.nonce || "")) ? String(params.nonce) : newToken().slice(0, 12);
    if (!params.requestId) {
      var twin = null;
      privRows("requests").forEach(function(r) { if (String(r.requestId) === "rq-" + nonce && sameId(r.studentId, acc.studentId)) twin = r; });
      if (twin) return { status: "success", request: publicRequest(twin) };
    }
    if (params.requestId && !row) return { status: "error", message: "not_found" };
    if (row && row.status !== "submitted" && row.status !== "returned") return { status: "error", message: "closed" };
    if (open) return { status: "error", message: "has_open" };
    var next = row || { requestId: "rq-" + nonce, studentId: acc.studentId, createdAt: now, staffNote: "", recordId: "" };
    next.type = type; next.status = "submitted"; next.data = JSON.stringify(clean.data); next.updatedAt = now;
    privWrite("requests", row && row._row, next);
    if (Array.isArray(params.files)) attachFiles(acc.studentId, next.requestId, params.files.map(String));
    invalidateStudentBundle(acc.studentId);
    return { status: "success", request: publicRequest(next) };
  });
}

function cancelRequest(acc, params) {
  return withScriptLock(function() {
    var row = null;
    privRows("requests").forEach(function(r) { if (sameId(r.studentId, acc.studentId) && String(r.requestId) === String(params.requestId)) row = r; });
    if (!row) return { status: "error", message: "not_found" };
    if (row.status !== "submitted" && row.status !== "returned") return { status: "error", message: "closed" };
    row.status = "cancelled"; row.updatedAt = Date.now();
    privWrite("requests", row._row, row);
    invalidateStudentBundle(acc.studentId);
    return { status: "success", request: publicRequest(row) };
  });
}

/* ---------- files sent with a request (PDF or picture) ---------- */

// These hold personal details, so they stay in a private Drive folder of the script owner, are never shared by link,
// and are only read through this script by their owner or by staff.
var FILE_MAX_BYTES = 5 * 1024 * 1024;
var FILES_PER_REQUEST = 5;

function requestFolder() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty("REQUEST_FILES_FOLDER");
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) {} }
  var made = DriveApp.createFolder("WISE เอกสารแนบคำร้อง (ส่วนตัว)");
  props.setProperty("REQUEST_FILES_FOLDER", made.getId());
  return made;
}
function publicFile(f) { return { id: String(f.fileId), name: String(f.name), mime: String(f.mime), size: Number(f.size) || 0 }; }
function filesOf(requestId) {
  return privRows("files").filter(function(f) { return f.fileId !== "" && String(f.requestId) === String(requestId); }).map(publicFile);
}
function dropFile(f) {
  try { DriveApp.getFileById(String(f.driveId)).setTrashed(true); } catch (err) {}
  privWrite("files", f._row, {});
}
// Binds the chosen files to the request and removes the ones taken off it
function attachFiles(studentId, requestId, ids) {
  var keep = 0;
  privRows("files").slice().forEach(function(f) {
    if (f.fileId === "" || !sameId(f.studentId, studentId) || (f.requestId !== "" && String(f.requestId) !== requestId)) return;
    if (ids.indexOf(String(f.fileId)) >= 0 && keep < FILES_PER_REQUEST) { keep++; f.requestId = requestId; privWrite("files", f._row, f); }
    else if (String(f.requestId) === requestId) dropFile(f);
  });
}

function fileType(b) {
  var at = function(i, list) { return list.every(function(v, j) { return ((b[i + j] + 256) % 256) === v; }); };
  if (at(0, [0x25, 0x50, 0x44, 0x46])) return { mime: "application/pdf", ext: "pdf" };
  if (at(0, [0xFF, 0xD8, 0xFF])) return { mime: "image/jpeg", ext: "jpg" };
  if (at(0, [0x89, 0x50, 0x4E, 0x47])) return { mime: "image/png", ext: "png" };
  return null;
}

function addFile(acc, params) {
  var b64 = String(params.data || ""), comma = b64.indexOf(",");
  if (comma >= 0) b64 = b64.slice(comma + 1);
  if (b64.length > FILE_MAX_BYTES * 1.4) return { status: "error", message: "file_size" };
  var bytes = Utilities.base64Decode(b64);
  if (!bytes.length || bytes.length > FILE_MAX_BYTES) return { status: "error", message: "file_size" };
  var type = fileType(bytes);
  if (!type) return { status: "error", message: "file_type" };
  var loose = privRows("files").filter(function(f) { return f.fileId !== "" && f.requestId === "" && sameId(f.studentId, acc.studentId); });
  var old = loose.filter(function(f) { return Date.now() - Number(f.createdAt) > 86400000; }); // chosen, but the form was never sent
  if (loose.length - old.length >= FILES_PER_REQUEST * 2) return { status: "error", message: "file_count" };
  var name = str(String(params.name || "").replace(/[\\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\.[A-Za-z0-9]{1,5}$/, ""), 80) || "เอกสาร";
  name += "." + type.ext;
  var file;
  try { file = requestFolder().createFile(Utilities.newBlob(bytes, type.mime, String(acc.studentId) + " " + name)); }
  catch (err) { return { status: "error", message: "drive" }; }
  return withScriptLock(function() {
    old.forEach(function(o) { privRows("files").slice().forEach(function(f) { if (String(f.fileId) === String(o.fileId) && f.requestId === "") dropFile(f); }); });
    var row = { fileId: "fl-" + newToken().slice(0, 20), studentId: acc.studentId, requestId: "", name: name, mime: type.mime, size: bytes.length, driveId: file.getId(), createdAt: Date.now() };
    privWrite("files", null, row);
    return { status: "success", file: publicFile(row) };
  });
}

// studentId = null for staff, who may open any file
function readFile(fileId, studentId) {
  var f = null;
  privRows("files").forEach(function(r) { if (r.fileId !== "" && String(r.fileId) === String(fileId) && (studentId === null || sameId(r.studentId, studentId))) f = r; });
  if (!f) return { status: "error", message: "not_found" };
  try { return { status: "success", file: publicFile(f), data: Utilities.base64Encode(DriveApp.getFileById(String(f.driveId)).getBlob().getBytes()) }; }
  catch (err) { return { status: "error", message: "drive" }; }
}

// Approval puts the student in the StudentStatuses tab, which opens the logbook, time clock and evaluation.
// If staff already recorded that term, only the empty cells are filled in.
function placementFromRequest(acc, req) {
  var d = parseJson(req.data, {});
  var item = {
    id: "st-" + req.requestId, studentId: String(acc.studentId), name: acc.name, status: "preparing", major: acc.major,
    internshipType: req.type, location: d.orgName, position: d.position, term: d.term, academicYear: d.academicYear,
    startDate: d.startDate, endDate: d.endDate, lastUpdated: Date.now(), remarks: "", supervisor: ""
  };
  var sheet = openTab("studentStatuses");
  if (!sheet) sheet = newTab("studentStatuses", Object.keys(item));
  var data = sheet.getDataRange().getValues();
  var headers = data[0];
  var col = function(h) { return headers.indexOf(h); };
  var rowIndex = -1;
  for (var i = 1; i < data.length; i++) {
    if (sameId(data[i][col("studentId")], acc.studentId) && String(data[i][col("term")]).trim() === d.term && String(data[i][col("academicYear")]).trim() === d.academicYear) { rowIndex = i; break; }
  }
  var cell = function(h) { var v = item[h] === undefined ? "" : item[h]; return h === "studentId" || h === "startDate" || h === "endDate" ? "'" + v : safeCell(v); };
  var id = item.id;
  if (rowIndex > 0) {
    if (String(data[rowIndex][col("id")]).trim()) id = String(data[rowIndex][col("id")]).trim();
    headers.forEach(function(h, c) { if (data[rowIndex][c] === "" && item[h]) sheet.getRange(rowIndex + 1, c + 1).setValue(cell(h)); });
  } else {
    sheet.appendRow(headers.map(cell));
  }
  _memStatusRows = null;
  touchSheet("studentStatuses");
  return id;
}

function clockStudent(me, recordId, params) {
  var kind = params.kind === "out" ? "out" : "in";
  var lat = Number(params.lat), lng = Number(params.lng), acc = Math.max(0, Number(params.acc) || 0);
  var place = null;
  privRows("workplace").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId)) place = r; });
  if (!place) return { status: "error", message: "no_workplace" };
  if (!params.lat || !params.lng || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return { status: "error", message: "coords" };
  var dist = Math.round(haversine(Number(place.lat), Number(place.lng), lat, lng));
  // Allow for GPS error, capped so a vague fix cannot stretch the area too far
  if (dist > Number(place.radius) + Math.min(acc, 75)) return { status: "error", message: "outside", distance: dist, radius: Number(place.radius) };
  var now = Date.now(), day = todayStr(); // the time the student tapped, not the time after waiting for the lock
  return withScriptLock(function() {
    var att = null;
    privRows("attendance").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId) && String(r.date) === day) att = r; });
    if (kind === "in") {
      if (att && att.inTime) return { status: "error", message: "already_in", time: Number(att.inTime) };
      privWrite("attendance", att && att._row, { studentId: me, recordId: recordId, date: day, inTime: now, inLat: lat, inLng: lng, inAcc: Math.round(acc), inDist: dist });
    } else {
      if (!att || !att.inTime) return { status: "error", message: "not_in" };
      if (att.outTime) return { status: "error", message: "already_out", time: Number(att.outTime) };
      att.date = day; att.outTime = now; att.outLat = lat; att.outLng = lng; att.outAcc = Math.round(acc); att.outDist = dist;
      privWrite("attendance", att._row, att);
    }
    invalidateStudentBundle(me);
    return { status: "success", time: now, distance: dist };
  });
}

function handleStudent(params) {
  var op = String(params.op || "");
  if (op === "register") return registerStudent(params);
  if (op === "login") return loginStudent(params);

  // Everything else needs a signed-in, approved account
  var acc = sessionAccount(params.token);
  if (!acc) return { status: "expired" };
  var me = String(acc.studentId);

  if (op === "logout") { endSession(params.token); return { status: "success" }; }
  if (op === "me") return { status: "success", bundle: studentBundle(me) };
  if (op === "changePassword") return changePassword(acc, params);
  if (String(acc.mustChange) === "1") return { status: "error", message: "must_change" };
  if (op === "setPhoto") return savePhoto(me, params.data);
  if (op === "saveRequest") return saveRequest(acc, params);
  if (op === "cancelRequest") return cancelRequest(acc, params);
  if (op === "addFile") return addFile(acc, params);
  if (op === "getFile") return readFile(params.fileId, me);

  var recordId = String(params.recordId || "");
  if (!ownsRecord(me, recordId)) return { status: "error", message: "record" };
  var now2 = Date.now();
  if (op === "clock") return clockStudent(me, recordId, params);

  return withScriptLock(function() {
    if (op === "saveLogbook") {
      var data = JSON.stringify(params.data || {});
      if (data.length > 45000) return { status: "error", message: "too_long" };
      var lb = null;
      privRows("logbook").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId)) lb = r; });
      privWrite("logbook", lb && lb._row, { studentId: me, recordId: recordId, data: data, updatedAt: now2 });
      invalidateStudentBundle(me);
      return { status: "success", updatedAt: now2 };
    }

    if (op === "saveDiary") {
      var date = String(params.date || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { status: "error", message: "date" };
      if (date > todayStr()) return { status: "error", message: "future" };
      var text = String(params.text || "").slice(0, 5000);
      var dr = null;
      privRows("diary").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId) && String(r.date) === date) dr = r; });
      // Keep dates as text so Sheets does not turn them into Date objects
      privWrite("diary", dr && dr._row, { studentId: me, recordId: recordId, date: date, text: text, updatedAt: now2 });
      invalidateStudentBundle(me);
      return { status: "success", updatedAt: now2 };
    }

    if (op === "setWorkplace") {
      var lat = Number(params.lat), lng = Number(params.lng), radius = Math.round(Number(params.radius) || 200);
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180) || (lat === 0 && lng === 0)) return { status: "error", message: "coords" };
      radius = Math.max(50, Math.min(radius, 1000));
      var wp = null;
      privRows("workplace").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId)) wp = r; });
      if (wp && wp.lockedAt) return { status: "error", message: "locked" };
      privWrite("workplace", wp && wp._row, {
        studentId: me, recordId: recordId, lat: lat, lng: lng, radius: radius, address: String(params.address || "").slice(0, 500),
        workStart: wp ? wp.workStart : "", workEnd: wp ? wp.workEnd : "", lockedAt: now2, updatedAt: now2
      });
      invalidateStudentBundle(me);
      return { status: "success" };
    }

    if (op === "setHours") {
      var okTime = function(t) { return t === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(t); };
      var ws = String(params.workStart || ""), we = String(params.workEnd || "");
      if (!okTime(ws) || !okTime(we)) return { status: "error", message: "time" };
      var wp2 = null;
      privRows("workplace").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId)) wp2 = r; });
      if (!wp2) return { status: "error", message: "no_workplace" };
      wp2.workStart = ws; wp2.workEnd = we; wp2.updatedAt = now2;
      privWrite("workplace", wp2._row, wp2);
      invalidateStudentBundle(me);
      return { status: "success" };
    }

    if (op === "evalLink") {
      var link = null;
      privRows("evalLinks").forEach(function(r) { if (sameId(r.studentId, me) && sameId(r.recordId, recordId)) link = r; });
      if (link) return { status: "success", token: String(link.token) };
      var t = newToken().slice(0, 24);
      privWrite("evalLinks", null, { token: t, studentId: me, recordId: recordId, createdAt: now2 });
      invalidateStudentBundle(me);
      return { status: "success", token: t };
    }

    return { status: "error", message: "unknown op" };
  });
}

/* Mentor evaluation: public, but only with the unguessable link token */
function handleEval(params) {
  var t = String(params.t || "").trim();
  if (!t) return { status: "error", message: "missing" };
  var link = null;
  privRows("evalLinks").forEach(function(r) { if (String(r.token) === t) link = r; });
  if (!link) return { status: "error", message: "not_found" };
  var rec = null;
  studentRecords(link.studentId).forEach(function(r) { if (sameId(r.id, link.recordId)) rec = r; });
  var criteria = evalCriteria();
  var done = null;
  privRows("evaluations").forEach(function(r) { if (String(r.token) === t) done = r; });

  if (params.op === "submit") {
    if (done) return { status: "error", message: "already" };
    var name = String(params.evaluatorName || "").trim().slice(0, 200);
    if (!name) return { status: "error", message: "name" };
    var result = scoreEvaluation(criteria, params.scores || {});
    if (!result) return { status: "error", message: "incomplete" };
    if (!rec) return { status: "error", message: "not_found" };
    return withScriptLock(function() {
      if (privRows("evaluations").some(function(r) { return String(r.token) === t; })) return { status: "error", message: "already" };
      if (!privRows("evalLinks").some(function(r) { return String(r.token) === t; })) return { status: "error", message: "not_found" };
      privWrite("evaluations", null, {
        token: t, studentId: link.studentId, recordId: link.recordId, evaluatorName: name,
        evaluatorPosition: String(params.evaluatorPosition || "").slice(0, 200), scores: JSON.stringify(params.scores),
        comment: String(params.comment || "").slice(0, 5000), avg: result.avg, percent: result.percent, level: result.level, submittedAt: Date.now()
      });
      invalidateStudentBundle(link.studentId);
      return { status: "success", result: result };
    });
  }

  var lb = null;
  privRows("logbook").forEach(function(r) { if (sameId(r.studentId, link.studentId) && sameId(r.recordId, link.recordId)) lb = r; });
  var lbData = lb ? parseJson(lb.data, {}) : {};
  return {
    status: "success",
    student: rec ? { name: rec.name, studentId: rec.studentId, major: rec.major, internshipType: rec.internshipType, position: rec.position, startDate: rec.startDate, endDate: rec.endDate } : null,
    org: lbData.orgName || (rec && rec.location) || "",
    mentor: { name: lbData.mentorName || "", position: lbData.mentorPosition || "" },
    criteria: criteria,
    submitted: done ? { evaluatorName: done.evaluatorName, submittedAt: Number(done.submittedAt), avg: Number(done.avg), percent: Number(done.percent), level: done.level } : null
  };
}

/* Staff tools for student records */
function handleStudentAdmin(params) {
  if (!isAdminKey(params.adminKey)) return { status: "unauthorized" };
  var op = String(params.op || "");
  var sid = String(params.studentId || "").trim();

  if (op === "list") {
    var sum = {};
    var touch = function(id) { id = String(id).trim(); return (sum[id] = sum[id] || { hasAccount: false, logbook: 0, diary: 0, days: 0, evals: 0, avg: null, level: "" }); };
    privRows("accounts").forEach(function(r) { if (r.status === "approved") touch(r.studentId).hasAccount = true; });
    privRows("logbook").forEach(function(r) { touch(r.studentId).logbook++; });
    privRows("diary").forEach(function(r) { if (String(r.text || "").trim()) touch(r.studentId).diary++; });
    privRows("attendance").forEach(function(r) { if (r.inTime) touch(r.studentId).days++; });
    privRows("evaluations").forEach(function(r) { if (/^cancelled:/.test(String(r.recordId))) return; var s = touch(r.studentId); s.evals++; s.avg = Number(r.avg); s.level = r.level; });
    return { status: "success", summary: sum };
  }
  if (op === "view") return { status: "success", bundle: studentBundle(sid) };
  if (op === "inbox") {
    var known = {};
    statusRows().forEach(function(r) { known[normId(r.studentId)] = String(r.name || ""); });
    var accounts = privRows("accounts").filter(function(r) { return r.studentId !== ""; });
    var byId = {};
    accounts.forEach(function(a) { byId[normId(a.studentId)] = a; });
    return {
      status: "success",
      // knownName: the name staff already recorded for this ID, to compare before approving
      accounts: accounts.map(function(a) { var p = publicAccount(a); p.knownName = known[normId(a.studentId)] || ""; return p; }),
      requests: privRows("requests").filter(function(r) { return r.requestId !== ""; }).map(function(r) {
        var q = publicRequest(r), a = byId[normId(r.studentId)] || {};
        q.studentId = String(r.studentId); q.name = String(a.name || ""); q.major = String(a.major || "");
        return q;
      })
    };
  }
  if (op === "setAccount") {
    var want = String(params.status || "");
    if (["approved", "rejected", "suspended"].indexOf(want) < 0) return { status: "error", message: "status" };
    return withScriptLock(function() {
      var a = findAccount(sid);
      if (!a) return { status: "error", message: "not_found" };
      a.status = want; a.updatedAt = Date.now();
      privWrite("accounts", a._row, a);
      invalidateStudentBundle(sid);
      return { status: "success" };
    });
  }
  if (op === "resetPassword") {
    var temp = String(parseInt(newToken().slice(0, 10), 16) % 90000000 + 10000000);
    var tSalt = newToken().slice(0, 16), tHash = hashPassword(temp, tSalt);
    return withScriptLock(function() {
      var a = findAccount(sid);
      if (!a) return { status: "error", message: "no_account" };
      a.salt = tSalt; a.passHash = tHash; a.mustChange = "1"; a.failed = 0; a.lockedUntil = ""; a.updatedAt = Date.now();
      privWrite("accounts", a._row, a);
      invalidateStudentBundle(sid);
      return { status: "success", password: temp };
    });
  }
  if (op === "setRequest") {
    var decision = String(params.status || "");
    if (["approved", "returned", "rejected"].indexOf(decision) < 0) return { status: "error", message: "status" };
    var note = str(params.note, 1000);
    if (decision !== "approved" && !note) return { status: "error", message: "note" };
    return withScriptLock(function() {
      var q = null;
      privRows("requests").forEach(function(r) { if (String(r.requestId) === String(params.requestId)) q = r; });
      if (!q) return { status: "error", message: "not_found" };
      if (q.status !== "submitted" && q.status !== "returned") return { status: "error", message: "closed" };
      if (Number(params.seenAt) !== Number(q.updatedAt)) return { status: "error", message: "changed" }; // the student edited it meanwhile
      if (decision === "approved") {
        var owner = findAccount(q.studentId);
        if (!owner || owner.status !== "approved") return { status: "error", message: "no_account" };
        q.recordId = placementFromRequest(owner, q);
      }
      q.status = decision; q.staffNote = note; q.updatedAt = Date.now();
      privWrite("requests", q._row, q);
      invalidateStudentBundle(q.studentId);
      return { status: "success", request: publicRequest(q) };
    });
  }
  if (op === "getFile") return readFile(params.fileId, null);
  // The mentor's link reaches staff and mentor through the student. If a result looks wrong, staff cancel it here:
  // the old link stops working and the student gets a new one. The cancelled answers stay in the sheet.
  if (op === "resetEval") {
    return withScriptLock(function() {
      var found = false;
      privRows("evaluations").slice().forEach(function(r) {
        if (sameId(r.studentId, sid) && sameId(r.recordId, params.recordId)) { r.recordId = "cancelled:" + r.recordId; privWrite("evaluations", r._row, r); found = true; }
      });
      privRows("evalLinks").slice().forEach(function(r) {
        if (sameId(r.studentId, sid) && sameId(r.recordId, params.recordId)) { r.token = newToken().slice(0, 24); r.createdAt = Date.now(); privWrite("evalLinks", r._row, r); found = true; }
      });
      if (!found) return { status: "error", message: "not_found" };
      invalidateStudentBundle(sid);
      return { status: "success" };
    });
  }
  if (op === "unlockWorkplace") {
    return withScriptLock(function() {
      privRows("workplace").slice().forEach(function(r) {
        if (sameId(r.studentId, sid) && sameId(r.recordId, params.recordId)) { r.lockedAt = ""; privWrite("workplace", r._row, r); }
      });
      invalidateStudentBundle(sid);
      return { status: "success" };
    });
  }
  return { status: "error", message: "unknown op" };
}

/* ------------------------------------------------------------------ */
/* HTTP entry points                                                   */
/* ------------------------------------------------------------------ */

// Remembers which version the website really talks to; report.gs waits for it before renaming the tabs
function markLive() {
  var cache = CacheService.getScriptCache();
  if (cache.get("live_version") === BACKEND_VERSION) return;
  cache.put("live_version", BACKEND_VERSION, 21600);
  PropertiesService.getScriptProperties().setProperty("LIVE_VERSION", BACKEND_VERSION);
}

function doGet(e) {
  var type = (e && e.parameter) ? e.parameter.type : null;
  markLive();

  if (type === "live") return jsonOut(handleLive(e ? e.parameter : null, false));
  // Capability probe: lets the web app know this deployment can translate
  if (type === "translate") return jsonOut({ status: "success", translate: true });
  if (type === "upload") return jsonOut({ status: "success", upload: true, version: BACKEND_VERSION });
  if (type === "student") return jsonOut({ status: "success", student: true, accounts: true, adminLogin: true, files: true, version: BACKEND_VERSION });
  if (type === "drive") return jsonOut(driveStatus());

  // Public sheets only: admin passwords and student records stay on the server
  var open = ["sites", "schedules", "forms", "studentStatuses", "settings"];

  // ดึงข้อมูลทุกชีตพร้อมกัน
  if (!type) {
    var cache = CacheService.getScriptCache(), version = getDataVersion();
    var cached = cache.get("all_public_data");
    if (cached) {
      try {
        var parsed = JSON.parse(cached);
        parsed.serverTime = Date.now();
        return jsonOut(parsed);
      } catch (e) {}
    }

    var result = {};
    open.forEach(function(key) {
      result[key] = getCachedSheet(key);
      if (key === "studentStatuses") result[key] = publicStatuses(result[key]);
    });
    result.version = version;
    result.serverTime = Date.now();
    try {
      var str = JSON.stringify(result);
      if (str.length < 95000 && getDataVersion() === version) cache.put("all_public_data", str, 1800);
    } catch (e) {}
    return jsonOut(result);
  }

  if (open.indexOf(type) < 0) return jsonOut({ status: "error", message: "Not available: " + type });
  var rows = getCachedSheet(type);
  return jsonOut(type === "studentStatuses" ? publicStatuses(rows) : rows);
}

// Always answer with JSON, so the web page can show what went wrong
function doPost(e) {
  try {
    return handlePost(e);
  } catch (err) {
    var msg = String(err && err.message || err);
    // Many people saving at the same moment: the website tries again by itself
    return jsonOut({ status: "error", message: /lock timeout|holding the lock|too many simultaneous/i.test(msg) ? "busy" : msg });
  }
}

function handlePost(e) {
  var params = JSON.parse(e.postData.contents);
  var type = params.type;

  if (type === "lock") return jsonOut(handleLock(params));
  if (type === "supervisor") return jsonOut(handleSupervisorSave(params));
  if (type === "adminLogin") return jsonOut(handleAdminLogin(params));
  if (type === "student") return jsonOut(handleStudent(params));
  if (type === "staffData") return jsonOut(handleStaffData(params));
  if (type === "eval") return jsonOut(handleEval(params));
  if (type === "studentAdmin") return jsonOut(handleStudentAdmin(params));

  // Everything below changes shared data: staff only
  if (!isAdminKey(params.adminKey)) return jsonOut({ status: "unauthorized" });
  if (type === "translate") return jsonOut(handleTranslate(params));
  if (type === "settings") return jsonOut(handleSettingsSave(params));
  if (type === "upload") return jsonOut(handleUpload(params));
  if (type === "admins") return jsonOut(handleAdminsSave(params));
  if (!SHARED_SHEETS[type]) return jsonOut({ status: "error", message: "Unknown type: " + type });
  return jsonOut(handleSharedSave(type, String(params.action || ""), params));
}

/* ------------------------------------------------------------------ */
/* Lists that staff manage: placements, sites, dates, documents         */
/* Every action touches only the rows and cells it names. The website   */
/* can no longer send a whole list, which could wipe rows added by      */
/* someone else a moment before.                                        */
/* ------------------------------------------------------------------ */

var SHARED_SHEETS = {
  studentStatuses: { headers: ["id", "studentId", "name", "status", "major", "internshipType", "location", "position", "term", "academicYear", "startDate", "endDate", "lastUpdated", "remarks", "supervisor"] },
  forms: { headers: ["id", "title", "category", "url"] },
  sites: { headers: ["id", "name", "location", "description", "position", "status", "major", "contactLink", "email", "phone", "createdAt"] },
  schedules: { headers: ["id", "event", "startDate", "endDate", "rawStartDate", "rawEndDate", "status", "createdAt"] }
};
var PLAIN_TEXT = { studentId: 1, phone: 1, startDate: 1, endDate: 1, rawStartDate: 1, rawEndDate: 1 };

function sharedCell(header, v) {
  if (v === undefined || v === null) return "";
  if (typeof v === "object") v = JSON.stringify(v);
  if (typeof v === "string" && v.length > 49000) throw new Error("too_long");
  return PLAIN_TEXT[header] && v !== "" ? "'" + v : safeCell(v);
}

function handleSharedSave(type, action, params) {
  var items = params.items || (params.item ? [params.item] : []);
  if (["add", "update", "delete", "reorder"].indexOf(action) < 0) return { status: "error", message: "unknown action" };
  if (action !== "reorder" && !items.length) return { status: "error", message: "empty" };
  // Rows from the public feed have no names or IDs: saving them would wipe the real data
  if (items.some(function(it) { return !it || /^anon-/.test(String(it.id)); })) return { status: "error", message: "anonymous rows" };

  return withScriptLock(function() {
    var def = SHARED_SHEETS[type];
    var sheet = openTab(type) || newTab(type, def.headers);
    if (action === "add" || action === "update") fillIds(sheet, type);
    var data = sheet.getDataRange().getValues();
    if (!data.length || !data[0].some(function(h) { return String(h) !== ""; })) { sheet.addHeaders(def.headers); data = [def.headers.slice()]; }
    var headers = data[0].map(String);
    def.headers.forEach(function(h) { if (headers.indexOf(h) < 0) { headers.push(h); sheet.getRange(1, headers.length).setValue(h); } });
    var ic = headers.indexOf("id"), sc = headers.indexOf("studentId");
    var rowOf = {};
    for (var i = 1; i < data.length; i++) { var id = String(data[i][ic] === undefined ? "" : data[i][ic]).trim(); if (id && !rowOf[id]) rowOf[id] = i; }
    var touched = function(i) { if (type === "studentStatuses" && data[i] && sc >= 0) invalidateStudentBundle(data[i][sc]); };
    var saved = 0, missing = 0;

    if (action === "add") {
      items.forEach(function(it) {
        var key = String(it.id || "").trim();
        if (key && rowOf[key]) { saved++; return; } // the same item sent twice
        var full = {}; Object.keys(it).forEach(function(k) { full[k] = it[k]; });
        if (!key) full.id = type.slice(0, 3) + "-" + newToken().slice(0, 12);
        sheet.appendRow(headers.map(function(h) { return sharedCell(h, full[h]); }));
        rowOf[full.id] = -1;
        if (type === "studentStatuses") invalidateStudentBundle(it.studentId);
        saved++;
      });
    } else if (action === "update") {
      items.forEach(function(it) {
        var r = rowOf[String(it.id || "").trim()];
        if (!r) { missing++; return; }
        touched(r);
        headers.forEach(function(h, c) {
          if (h === "" || h === "id" || it[h] === undefined) return; // cells that were not sent stay as they are
          var before = cellValue(h, data[r][c]);
          if (String(before === undefined ? "" : before) !== String(typeof it[h] === "object" && it[h] ? JSON.stringify(it[h]) : it[h])) sheet.getRange(r + 1, c + 1).setValue(sharedCell(h, it[h]));
        });
        if (type === "studentStatuses" && it.studentId !== undefined) invalidateStudentBundle(it.studentId);
        saved++;
      });
      if (!saved) return { status: "error", message: "not_found" };
    } else if (action === "delete") {
      items.map(function(it) { return rowOf[String(it.id || "").trim()]; }).filter(Boolean).sort(function(a, b) { return b - a; })
        .forEach(function(r) { touched(r); sheet.deleteRow(r + 1); saved++; });
    } else {
      // Rows named in params.order come in that order, in the places those rows had before
      var order = (params.order || []).map(String).filter(function(id) { return rowOf[id]; });
      var places = order.map(function(id) { return rowOf[id]; }).sort(function(a, b) { return a - b; });
      var width = headers.length, copy = order.map(function(id) { return data[rowOf[id]]; });
      places.forEach(function(place, k) {
        var row = headers.map(function(h, c) { return sharedCell(h, cellValue(h, copy[k][c] === undefined ? "" : copy[k][c])); });
        if (copy[k] !== data[place]) sheet.getRange(place + 1, 1, 1, width).setValues([row]);
      });
      saved = order.length;
    }
    if (type === "studentStatuses") _memStatusRows = null;
    return { status: "success", version: touchSheet(type), saved: saved, missing: missing };
  });
}
