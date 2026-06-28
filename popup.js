// SafeSearch Guard - Popup Script

const CATEGORY_META = {
  hacking: { icon: "🔓", label: "Hacking & Exploits", color: "#ef4444" },
  adult:   { icon: "🔞", label: "Adult Content",       color: "#f97316" },
  malicious:{ icon: "☠️", label: "Malicious Activity", color: "#a855f7" },
  scam:    { icon: "💀", label: "Scam & Fraud",        color: "#eab308" },
  custom:  { icon: "✏️", label: "Custom",              color: "#22c55e" },
};

let state = { keywords: {}, enabled: true, blockCount: 0 };

// ── Bootstrap ──────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  await loadState();
  renderAll();
  bindEvents();
});

async function loadState() {
  return new Promise((resolve) => {
    chrome.storage.sync.get(["keywords", "enabled", "blockCount"], (data) => {
      state.keywords  = data.keywords   || {};
      state.enabled   = data.enabled    !== false;
      state.blockCount= data.blockCount || 0;
      resolve();
    });
  });
}

function saveKeywords() {
  chrome.storage.sync.set({ keywords: state.keywords });
}

// ── Render ─────────────────────────────────────────────────────────────────
function renderAll() {
  renderToggle();
  renderStats();
  renderCategories();
}

function renderToggle() {
  const toggle = document.getElementById("enableToggle");
  const label  = document.getElementById("toggleLabel");
  const dot    = document.getElementById("statusDot");
  const txt    = document.getElementById("statusText");

  toggle.checked = state.enabled;
  label.textContent = state.enabled ? "ON" : "OFF";
  dot.className = "status-dot" + (state.enabled ? "" : " off");
  txt.textContent = state.enabled
    ? "Protection active — monitoring searches"
    : "Protection is OFF — searches are not being filtered";
}

function renderStats() {
  const allKeywords = Object.values(state.keywords).flat();
  document.getElementById("statBlocked").textContent   = state.blockCount;
  document.getElementById("statKeywords").textContent  = allKeywords.length;
  document.getElementById("statCategories").textContent= Object.keys(state.keywords).length;
}

function renderCategories() {
  const container = document.getElementById("categoriesContainer");
  container.innerHTML = "";

  const cats = Object.keys(state.keywords);
  if (cats.length === 0) {
    container.innerHTML = `<div class="empty-state">No keywords defined yet.<br>Go to Add / Remove to create some.</div>`;
    return;
  }

  cats.forEach((cat) => {
    const meta     = CATEGORY_META[cat] || { icon: "•", label: cat, color: "#888" };
    const keywords = state.keywords[cat] || [];

    const section = document.createElement("div");
    section.className = "category";

    const tagsHtml = keywords.length
      ? keywords.map((kw, i) => `
          <span class="keyword-tag" data-cat="${cat}" data-idx="${i}">
            ${escHtml(kw)}
            <span class="del" title="Remove">✕</span>
          </span>`).join("")
      : `<span style="font-size:11px;color:#333;font-style:italic">No keywords — add some below</span>`;

    section.innerHTML = `
      <div class="cat-header">
        <div class="cat-title">
          <span class="cat-icon">${meta.icon}</span>
          <span style="color:${meta.color}">${meta.label}</span>
          <span class="cat-count">${keywords.length}</span>
        </div>
      </div>
      <div class="keyword-list">${tagsHtml}</div>
    `;
    container.appendChild(section);
  });

  // Delete handlers
  container.querySelectorAll(".del").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const tag = btn.closest(".keyword-tag");
      const cat = tag.dataset.cat;
      const idx = parseInt(tag.dataset.idx, 10);
      state.keywords[cat].splice(idx, 1);
      if (state.keywords[cat].length === 0) delete state.keywords[cat];
      saveKeywords();
      renderAll();
      showToast("Keyword removed");
    });
  });
}

// ── Events ─────────────────────────────────────────────────────────────────
function bindEvents() {
  // Tab switching
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("tab-" + tab.dataset.tab).classList.add("active");
    });
  });

  // Enable / disable toggle
  document.getElementById("enableToggle").addEventListener("change", (e) => {
    state.enabled = e.target.checked;
    chrome.storage.sync.set({ enabled: state.enabled });
    renderToggle();
    showToast(state.enabled ? "Protection enabled" : "Protection disabled");
  });

  // Add keyword
  document.getElementById("addBtn").addEventListener("click", addKeyword);
  document.getElementById("newKeyword").addEventListener("keydown", (e) => {
    if (e.key === "Enter") addKeyword();
  });

  // Reset
  document.getElementById("resetBtn").addEventListener("click", async () => {
    if (!confirm("Reset all keywords to defaults? Custom keywords will be lost.")) return;
    const res = await fetch(chrome.runtime.getURL("background.js"));
    // Re-trigger install defaults via storage clear + reload
    chrome.storage.sync.remove("keywords", () => {
      chrome.runtime.sendMessage({ type: "RESET_DEFAULTS" }, () => {
        loadState().then(() => { renderAll(); showToast("Reset to defaults"); });
      });
    });
    // Fallback: just reload from background defaults after short delay
    setTimeout(async () => { await loadState(); renderAll(); }, 400);
  });
}

function addKeyword() {
  const input = document.getElementById("newKeyword");
  const cat   = document.getElementById("newCategory").value;
  const kw    = input.value.trim().toLowerCase();

  if (!kw) { showToast("Please enter a keyword"); return; }
  if (kw.length < 2) { showToast("Keyword too short"); return; }

  if (!state.keywords[cat]) state.keywords[cat] = [];
  if (state.keywords[cat].includes(kw)) { showToast("Already exists"); return; }

  state.keywords[cat].push(kw);
  saveKeywords();
  input.value = "";
  renderAll();
  showToast(`Added to ${CATEGORY_META[cat]?.label || cat}`);

  // Switch to keywords tab to show result
  document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
  document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
  document.querySelector('[data-tab="keywords"]').classList.add("active");
  document.getElementById("tab-keywords").classList.add("active");
}

// ── Helpers ────────────────────────────────────────────────────────────────
function escHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

let toastTimer;
function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2000);
}
