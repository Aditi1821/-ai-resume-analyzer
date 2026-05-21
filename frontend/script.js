/* ============================================
   AI Resume Analyzer — Frontend Script
   ============================================ */

const API_URL = window.location.hostname === 'localhost' || window.location.hostname === '0.0.0.0'
  ? "http://localhost:5000"
  : `http://${window.location.hostname}:5000`;

// ── State ──────────────────────────────────────
let selectedFile = null;

// ── DOM refs ────────────────────────────────────
const dropZone      = document.getElementById("dropZone");
const dzEmpty       = document.getElementById("dzEmpty");
const dzSelected    = document.getElementById("dzSelected");
const fileInput     = document.getElementById("fileInput");
const fileName      = document.getElementById("fileName");
const fileSize      = document.getElementById("fileSize");
const removeFile    = document.getElementById("removeFile");
const analyzeBtn    = document.getElementById("analyzeBtn");
const analyzeNote   = document.getElementById("analyzeNote");
const jobDesc       = document.getElementById("jobDescription");
const resultsDiv    = document.getElementById("results");
const loadingOverlay = document.getElementById("loadingOverlay");
const toast         = document.getElementById("toast");

// ── File handling ───────────────────────────────
function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function setFile(file) {
  const allowed = ["application/pdf", "text/plain"];
  const ext = file.name.split(".").pop().toLowerCase();
  if (!allowed.includes(file.type) && !["pdf", "txt"].includes(ext)) {
    showToast("Only PDF and TXT files are supported.", "error");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showToast("File is too large. Maximum size is 10MB.", "error");
    return;
  }
  selectedFile = file;
  fileName.textContent = file.name;
  fileSize.textContent = formatBytes(file.size);
  dzEmpty.style.display = "none";
  dzSelected.style.display = "block";
  analyzeBtn.disabled = false;
  analyzeNote.textContent = "Click Analyze to get your report";
}

function clearFile() {
  selectedFile = null;
  fileInput.value = "";
  dzEmpty.style.display = "flex";
  dzSelected.style.display = "none";
  analyzeBtn.disabled = true;
  analyzeNote.textContent = "Upload a resume to get started";
}

// File input
fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) setFile(e.target.files[0]);
});

// Remove button
removeFile.addEventListener("click", (e) => {
  e.stopPropagation();
  clearFile();
});

// Drag & drop
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("drag-over");
});
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const file = e.dataTransfer.files[0];
  if (file) setFile(file);
});
dropZone.addEventListener("click", (e) => {
  if (!e.target.closest(".btn-remove") && !e.target.closest(".btn-browse") && !selectedFile) fileInput.click();
});

// ── Loading steps animation ─────────────────────
let stepTimer = null;

function showLoading() {
  loadingOverlay.style.display = "flex";
  const steps = ["lstep1", "lstep2", "lstep3"];
  steps.forEach((id) => {
    const el = document.getElementById(id);
    el.classList.remove("active", "done");
  });

  let i = 0;
  document.getElementById(steps[0]).classList.add("active");

  stepTimer = setInterval(() => {
    if (i < steps.length - 1) {
      document.getElementById(steps[i]).classList.remove("active");
      document.getElementById(steps[i]).classList.add("done");
      i++;
      document.getElementById(steps[i]).classList.add("active");
    }
  }, 3000);
}

function hideLoading() {
  clearInterval(stepTimer);
  loadingOverlay.style.display = "none";
}

// ── Toast ───────────────────────────────────────
let toastTimer = null;
function showToast(msg, type = "default") {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className = "toast show" + (type === "error" ? " error" : "");
  toastTimer = setTimeout(() => { toast.className = "toast"; }, 4000);
}

// ── Analyze ─────────────────────────────────────
analyzeBtn.addEventListener("click", analyze);

async function analyze() {
  if (!selectedFile) return;

  showLoading();
  analyzeBtn.disabled = true;

  const formData = new FormData();
  formData.append("resume", selectedFile);
  const jd = jobDesc.value.trim();
  if (jd) formData.append("job_description", jd);

  try {
    const res = await fetch(`${API_URL}/analyze`, {
      method: "POST",
      body: formData,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Analysis failed. Please try again.");
    }

    hideLoading();
    renderResults(data, !!jd);
  } catch (err) {
    hideLoading();
    showToast(err.message || "Could not connect to backend. Make sure it's running.", "error");
  } finally {
    analyzeBtn.disabled = false;
  }
}

// ── Render Results ──────────────────────────────
function renderResults(data, hasJobDesc) {
  resultsDiv.style.display = "block";
  resultsDiv.innerHTML = buildResultsHTML(data, hasJobDesc);

  // Scroll to results
  setTimeout(() => resultsDiv.scrollIntoView({ behavior: "smooth", block: "start" }), 100);

  // Animate score circles
  animateAllScores();

  // Accordion
  document.querySelectorAll(".suggestion-header").forEach((header) => {
    header.addEventListener("click", () => {
      header.closest(".suggestion-item").classList.toggle("open");
    });
  });

  // Copy keyword on click
  document.querySelectorAll(".pill.keyword").forEach((pill) => {
    pill.addEventListener("click", () => {
      navigator.clipboard.writeText(pill.textContent.trim()).then(() => {
        showToast(`"${pill.textContent.trim()}" copied to clipboard`);
      }).catch(() => {});
    });
  });
}

function buildResultsHTML(data, hasJobDesc) {
  const overall = data.overall_score || 0;
  const ats = data.ats_score || 0;

  let html = `
    <div class="results-header">
      <div>
        <h2 class="results-title">Analysis Complete</h2>
        <p class="results-sub">Powered by Claude AI &bull; ${new Date().toLocaleString()}</p>
      </div>
      <button class="btn-reanalyze" onclick="document.getElementById('results').style.display='none'; window.scrollTo({top:0,behavior:'smooth'})">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/>
        </svg>
        Analyze Again
      </button>
    </div>

    <!-- Scores -->
    <div class="scores-row">
      ${buildScoreCard(overall, "Overall Score", "General resume quality")}
      ${buildScoreCard(ats, "ATS Score", "Applicant tracking compatibility")}
    </div>

    <!-- Summary -->
    ${data.summary ? `
    <div class="summary-card">
      <div class="summary-icon">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/>
        </svg>
      </div>
      <p class="summary-text">${escHtml(data.summary)}</p>
    </div>` : ""}

    <!-- Strengths & Weaknesses -->
    <div class="two-col">
      <div class="list-card">
        <h4 class="list-card-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
          Strengths
        </h4>
        <div class="list-items">
          ${buildList(data.strengths, "success")}
        </div>
      </div>
      <div class="list-card">
        <h4 class="list-card-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
          Weaknesses
        </h4>
        <div class="list-items">
          ${buildList(data.weaknesses, "danger")}
        </div>
      </div>
    </div>
  `;

  // Skills (show if there are matching or gap skills)
  const hasSkills = (data.matching_skills && data.matching_skills.length > 0) ||
                    (data.skill_gaps && data.skill_gaps.length > 0);
  if (hasSkills) {
    html += `
    <div class="skills-section">
      <h4 class="section-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
        </svg>
        Skills Analysis
      </h4>
      <div class="skills-grid">
        <div>
          <p class="skills-group-title match">&#10003; Matching Skills</p>
          <div class="pills">
            ${(data.matching_skills || []).map(s => `<span class="pill match">${escHtml(s)}</span>`).join("") || '<span class="empty-state">None identified</span>'}
          </div>
        </div>
        <div>
          <p class="skills-group-title gap">&#8722; Skill Gaps${hasJobDesc ? "" : " (add JD for targeted gaps)"}</p>
          <div class="pills">
            ${(data.skill_gaps || []).map(s => `<span class="pill gap">${escHtml(s)}</span>`).join("") || '<span class="empty-state">No gaps found</span>'}
          </div>
        </div>
      </div>
    </div>`;
  }

  // Suggestions
  if (data.suggestions && data.suggestions.length > 0) {
    html += `
    <div class="suggestions-section">
      <h4 class="section-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
        Improvement Suggestions
      </h4>
      <div class="suggestion-list">
        ${data.suggestions.map((s, i) => `
          <div class="suggestion-item${i === 0 ? " open" : ""}">
            <div class="suggestion-header">
              <span class="suggestion-section-tag">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z"/>
                </svg>
                ${escHtml(s.section || "General")}
              </span>
              <svg class="suggestion-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </div>
            <div class="suggestion-body">
              <p class="suggestion-issue">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2" style="flex-shrink:0;margin-top:1px">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                ${escHtml(s.issue || "")}
              </p>
              <p class="suggestion-fix">
                <span class="fix-label">Fix:</span>
                ${escHtml(s.fix || "")}
              </p>
            </div>
          </div>`).join("")}
      </div>
    </div>`;
  }

  // Keywords to add
  if (data.keywords_to_add && data.keywords_to_add.length > 0) {
    html += `
    <div class="keywords-section">
      <h4 class="section-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/>
          <line x1="7" y1="7" x2="7.01" y2="7"/>
        </svg>
        Keywords to Add
      </h4>
      <p class="keywords-hint">Click any keyword to copy it to your clipboard</p>
      <div class="pills">
        ${data.keywords_to_add.map(k => `<span class="pill keyword" title="Click to copy">${escHtml(k)}</span>`).join("")}
      </div>
    </div>`;
  }

  // Formatting issues
  if (data.formatting_issues && data.formatting_issues.length > 0) {
    html += `
    <div class="formatting-section">
      <h4 class="section-title">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d97706" stroke-width="2">
          <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
        Formatting Issues
      </h4>
      <div class="list-items">
        ${buildList(data.formatting_issues, "warning")}
      </div>
    </div>`;
  }

  return html;
}

function buildList(items, type) {
  if (!items || items.length === 0) return '<span class="empty-state">None found</span>';
  return items.map(item => `
    <div class="list-item">
      <div class="item-dot ${type}">
        ${type === "success"
          ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>`
          : type === "danger"
          ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`
          : `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`
        }
      </div>
      <span>${escHtml(item)}</span>
    </div>`).join("");
}

// ── Score Circle Animation ──────────────────────
function animateAllScores() {
  document.querySelectorAll(".score-circle-fill").forEach((circle) => {
    const target = parseInt(circle.dataset.target, 10);
    const r = parseFloat(circle.getAttribute("r"));
    const circ = 2 * Math.PI * r;
    const startOffset = circ;
    const endOffset = circ * (1 - target / 100);
    circle.style.strokeDasharray = `${circ}`;
    circle.style.strokeDashoffset = `${startOffset}`;

    requestAnimationFrame(() => {
      circle.style.strokeDashoffset = `${endOffset}`;
    });

    // Animate number
    const numEl = circle.closest(".score-circle-wrap").querySelector(".score-value");
    let current = 0;
    const step = target / 60;
    const counter = setInterval(() => {
      current = Math.min(current + step, target);
      numEl.textContent = Math.round(current);
      if (current >= target) clearInterval(counter);
    }, 16);
  });
}

function buildScoreCard(score, label, desc) {
  const cls = score >= 75 ? "score-high" : score >= 50 ? "score-mid" : "score-low";
  const r = 48;
  const circ = 2 * Math.PI * r;
  return `
    <div class="score-card ${cls}">
      <div class="score-circle-wrap">
        <svg class="score-circle-svg" width="120" height="120" viewBox="0 0 120 120">
          <circle class="score-circle-bg" cx="60" cy="60" r="${r}"/>
          <circle class="score-circle-fill" cx="60" cy="60" r="${r}"
            data-target="${score}"
            stroke-dasharray="${circ}"
            stroke-dashoffset="${circ}"/>
        </svg>
        <div class="score-number">
          <span class="score-value">0</span>
          <span class="score-pct">/100</span>
        </div>
      </div>
      <p class="score-label">${escHtml(label)}</p>
      <p class="score-desc">${escHtml(desc)}</p>
    </div>`;
}

// ── Utility ─────────────────────────────────────
function escHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
