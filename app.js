// ============================================================
// منطق سجل المواظبة المُحدث والمطوّر
// ============================================================

const STATUS_LABEL = {
  unexcused: "بدون عذر",
  excused: "بعذر"
};

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDate(iso) {
  const d = new Date(iso + "T00:00:00");
  const weekday = d.toLocaleDateString("ar-SA-u-nu-latn", { weekday: "long" });
  const gregorian = d.toLocaleDateString("en-GB"); // DD/MM/YYYY
  return `${weekday} ${gregorian}`;
}

function formatDateShort(iso) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB");
}

function hasDate(grade, date) {
  return Object.prototype.hasOwnProperty.call(ATTENDANCE_DATA[grade] || {}, date);
}

// إزالة الهمزات المختلفة لتسهيل البحث بالاسم
function normalizeForSearch(str) {
  return str
    .replace(/[أإآا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[ًٌٍَُِّْـ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const GRADES = Object.keys(ATTENDANCE_DATA);
const TODAY = todayISO();

// ============ Theme toggle ============
function setupTheme() {
  const btn = document.getElementById("themeToggle");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("site-theme", next);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", next === "dark" ? "#07090b" : "#1d474e");
    }
  });
}

// ============ Header stats ============
function renderHeaderStats() {
  const el = document.getElementById("headerStats");
  if (!el) return;
  let totalDays = new Set();
  GRADES.forEach(g => {
    Object.keys(ATTENDANCE_DATA[g] || {}).forEach(date => totalDays.add(date));
  });
  el.innerHTML = `
    <div class="stat-chip"><b>${GRADES.length}</b> صفوف</div>
    <div class="stat-chip"><b>${totalDays.size}</b> يوم مسجّل</div>
  `;
}

// ============ Today overview ============
function renderTodayOverview() {
  const el = document.getElementById("todayBanner");
  if (!el) return;
  const gradesWithToday = GRADES.filter(g => hasDate(g, TODAY));

  if (gradesWithToday.length === 0) {
    el.innerHTML = `
      <div class="today-card is-pending">
        <div class="today-left">
          <div class="today-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>
          </div>
          <div>
            <div class="today-date">${formatDate(TODAY)}</div>
            <div class="today-headline">بيانات اليوم لم تُضَف بعد</div>
            <div class="today-sub">سيظهر غياب اليوم هنا تلقائيًا فور رفعه</div>
          </div>
        </div>
      </div>`;
    return;
  }

  let total = 0;
  let chips = "";
  GRADES.forEach(g => {
    const rows = hasDate(g, TODAY) ? ATTENDANCE_DATA[g][TODAY] : null;
    const count = rows ? rows.length : null;
    if (count !== null) total += count;
    const zeroClass = count === 0 ? " zero" : "";
    const label = count === null ? "لم تُحدَّث" : String(count);
    chips += `<button class="today-grade-chip${zeroClass}" data-grade="${g}">${g}<b>${label}</b></button>`;
  });

  el.innerHTML = `
    <div class="today-card is-ready">
      <div class="today-left">
        <div class="today-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <div>
          <div class="today-date">${formatDate(TODAY)}</div>
          <div class="today-headline">إجمالي غياب اليوم: ${total} طالب</div>
          <div class="today-sub">اختر الصف لعرض التفاصيل</div>
        </div>
      </div>
      <div class="today-grades">${chips}</div>
    </div>`;

  el.querySelectorAll(".today-grade-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      document.querySelector('.tab[data-tab="byday"]')?.click();
      const gradeSelect = document.getElementById("gradeSelect");
      const dateSelect = document.getElementById("dateSelect");
      if (gradeSelect) gradeSelect.value = chip.dataset.grade;
      if (dateSelect) {
        dateSelect.value = TODAY;
        dateSelect.dispatchEvent(new Event("change"));
      }
      runDaySearch();
      document.getElementById("panel-byday")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

// ============ Tabs ============
function setupTabs() {
  const tabs = document.querySelectorAll(".tab");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => { t.classList.remove("active"); t.setAttribute("aria-selected", "false"); });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
      const targetPanel = document.getElementById("panel-" + tab.dataset.tab);
      if (targetPanel) targetPanel.classList.add("active");
    });
  });
}

// ============ Tab 1: by day ============
function setupByDay() {
  const gradeSelect = document.getElementById("gradeSelect");
  const dateSelect = document.getElementById("dateSelect");
  if (!gradeSelect || !dateSelect) return;

  gradeSelect.innerHTML = "";
  GRADES.forEach(g => {
    const opt = document.createElement("option");
    opt.value = g;
    opt.textContent = g;
    gradeSelect.appendChild(opt);
  });

  function refreshDates() {
    const grade = gradeSelect.value;
    const existing = Object.keys(ATTENDANCE_DATA[grade] || {});
    const dateSet = new Set(existing);
    dateSet.add(TODAY);
    const dates = Array.from(dateSet).sort().reverse();

    dateSelect.innerHTML = "";
    dates.forEach(d => {
      const opt = document.createElement("option");
      opt.value = d;
      const pendingTag = (d === TODAY && !existing.includes(d)) ? " (لم يُحدَّث بعد)" : "";
      opt.textContent = formatDate(d) + pendingTag;
      dateSelect.appendChild(opt);
    });
    dateSelect.value = TODAY;
  }

  gradeSelect.addEventListener("change", () => {
    refreshDates();
    runDaySearch();
  });
  
  dateSelect.addEventListener("change", runDaySearch);
  
  refreshDates();

  const searchDayBtn = document.getElementById("searchDayBtn");
  if (searchDayBtn) {
    searchDayBtn.addEventListener("click", runDaySearch);
  }

  runDaySearch();
}

// دالة البحث حسب اليوم لتصبح متاحة عالمياً
function runDaySearch() {
  const gradeSelect = document.getElementById("gradeSelect");
  const dateSelect = document.getElementById("dateSelect");
  if (!gradeSelect || !dateSelect) return;

  const grade = gradeSelect.value;
  const date = dateSelect.value;
  const head = document.getElementById("dayResultsHead");
  const title = document.getElementById("dayResultsTitle");
  const meta = document.getElementById("dayResultsMeta");
  const resultsEl = document.getElementById("dayResults");
  if (!head || !title || !meta || !resultsEl) return;

  head.hidden = false;
  title.textContent = `الغائبون — ${grade}`;

  if (!hasDate(grade, date)) {
    meta.textContent = formatDate(date);
    resultsEl.innerHTML = `
      <div class="empty-state">
        <div class="big">⏳</div>
        بيانات هذا اليوم لم تُضَف بعد لهذا الصف — الرجاء الانتظار حتى يتم التحديث
      </div>`;
    return;
  }

  const rows = ATTENDANCE_DATA[grade][date];
  const unexcused = rows.filter(r => r.status === "unexcused").length;
  const excused = rows.filter(r => r.status === "excused").length;
  
  // عرض الإحصائيات بتصميم الشارات (Badges) العصري
  meta.innerHTML = `
    <div class="results-meta-badges">
      <span class="meta-badge date">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        ${formatDate(date)}
      </span>
      <span class="meta-badge total">إجمالي الغياب: <b>${rows.length}</b></span>
      <span class="meta-badge unexcused">بدون عذر: <b>${unexcused}</b></span>
      <span class="meta-badge excused">بعذر: <b>${excused}</b></span>
    </div>
  `;

  if (rows.length === 0) {
    resultsEl.innerHTML = `
      <div class="empty-state">
        <div class="big">✅</div>
        لا يوجد غياب مسجّل لهذا الصف في هذا اليوم
      </div>`;
    return;
  }

  let html = `<div class="table-wrap"><table><thead><tr>
    <th class="col-num">#</th>
    <th>اسم الطالب</th>
    <th class="col-section">الفصل</th>
    <th>نوع الغياب</th>
  </tr></thead><tbody>`;

  rows.forEach((r, i) => {
    const pillClass = r.status === "unexcused" ? "pill-unexcused" : "pill-excused";
    html += `<tr>
      <td class="col-num">${i + 1}</td>
      <td>${r.name}</td>
      <td class="col-section">${r.section}</td>
      <td><span class="pill ${pillClass}">${STATUS_LABEL[r.status]}</span></td>
    </tr>`;
  });

  html += "</tbody></table></div>";
  resultsEl.innerHTML = html;
}

// ============ Tab 2: by name ============
function setupByName() {
  const input = document.getElementById("nameInput");
  const btn = document.getElementById("searchNameBtn");
  const resultsEl = document.getElementById("nameResults");
  if (!input || !resultsEl) return;

  function runSearch() {
    const query = normalizeForSearch(input.value);
    resultsEl.innerHTML = "";

    if (!query) {
      resultsEl.innerHTML = `
        <div class="empty-state">
          <div class="big">🔍</div>
          اكتب اسم الطالب أو جزءًا منه للبحث في جميع الصفوف والأيام
        </div>`;
      return;
    }

    const matches = {};

    GRADES.forEach(grade => {
      Object.keys(ATTENDANCE_DATA[grade] || {}).forEach(date => {
        ATTENDANCE_DATA[grade][date].forEach(rec => {
          if (normalizeForSearch(rec.name).includes(query)) {
            const key = grade + "||" + rec.name;
            if (!matches[key]) {
              matches[key] = { name: rec.name, grade, section: rec.section, entries: [] };
            }
            matches[key].entries.push({ date, status: rec.status });
          }
        });
      });
    });

    const matchList = Object.values(matches);

    if (matchList.length === 0) {
      resultsEl.innerHTML = `
        <div class="empty-state">
          <div class="big">🚫</div>
          لا توجد نتائج مطابقة لهذا الاسم
        </div>`;
      return;
    }

    matchList.sort((a, b) => b.entries.length - a.entries.length);

    matchList.forEach(m => {
      m.entries.sort((a, b) => b.date.localeCompare(a.date));
      const unexcused = m.entries.filter(e => e.status === "unexcused").length;
      const excused = m.entries.filter(e => e.status === "excused").length;

      let tagsHtml = "";
      m.entries.forEach(e => {
        const pillClass = e.status === "unexcused" ? "pill-unexcused" : "pill-excused";
        tagsHtml += `
          <button class="absence-tag clickable-date" data-grade="${m.grade}" data-date="${e.date}" title="اضغط للانتقال لتفاصيل غياب هذا اليوم">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <span>${formatDate(e.date)}</span>
            <span class="pill ${pillClass}">${STATUS_LABEL[e.status]}</span>
          </button>`;
      });

      resultsEl.innerHTML += `
        <div class="student-card">
          <div class="student-card-head">
            <div>
              <div class="student-name">${m.name}</div>
              <div class="results-meta">${m.grade} · فصل ${m.section}</div>
            </div>
            <div class="student-total">إجمالي أيام الغياب: <b>${m.entries.length}</b> (بدون عذر ${unexcused} — بعذر ${excused})</div>
          </div>
          <div class="absence-list">${tagsHtml}</div>
        </div>`;
    });

    // إضافة التفاعل عند النقر على أي يوم لفتح سجل ذلك اليوم
    resultsEl.querySelectorAll(".clickable-date").forEach(btn => {
      btn.addEventListener("click", () => {
        const grade = btn.dataset.grade;
        const date = btn.dataset.date;
        
        document.querySelector('.tab[data-tab="byday"]')?.click();
        const gradeSelect = document.getElementById("gradeSelect");
        const dateSelect = document.getElementById("dateSelect");
        
        if (gradeSelect) gradeSelect.value = grade;
        
        // إعادة تحديث خيارات التواريخ لضمان وجود التاريخ المختار
        gradeSelect.dispatchEvent(new Event("change"));
        
        if (dateSelect) {
          dateSelect.value = date;
          dateSelect.dispatchEvent(new Event("change"));
        }
        
        document.getElementById("panel-byday")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  input.addEventListener("input", runSearch);
  if (btn) {
    btn.addEventListener("click", runSearch);
  }
  input.addEventListener("keydown", e => { if (e.key === "Enter") runSearch(); });
}

// ============ Init ============
document.addEventListener("DOMContentLoaded", () => {
  setupTheme();
  renderHeaderStats();
  renderTodayOverview();
  setupTabs();
  setupByDay();
  setupByName();
});