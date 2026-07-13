const BASE_URL = "";

// ─── Auth guard ───────────────────────────────────────────────────────────────
const token   = localStorage.getItem("token")   || sessionStorage.getItem("token");
const userRaw = localStorage.getItem("user")    || sessionStorage.getItem("user");

if (!token || !userRaw) window.location.href = "login.html";

const user = JSON.parse(userRaw);
if (user.role !== "participant") {
  document.body.innerHTML = `
    <main class="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
      <div class="max-w-md text-center">
        <h1 class="font-['Space_Grotesk'] text-2xl font-bold mb-2">Access Denied</h1>
        <p class="text-slate-400 mb-6">Only participants can access this portal.</p>
        <button onclick="window.location.href='events.html'" class="px-4 py-2 bg-primary text-on-primary rounded-lg font-bold">GO TO EVENTS</button>
      </div>
    </main>`;
}

const authHeaders = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${token}`,
};

// ─── Populate header ──────────────────────────────────────────────────────────
function populateUserInfo() {
  const nameEl   = document.getElementById("user-name");
  const emailEl  = document.getElementById("user-email");
  const avatarEl = document.getElementById("user-avatar");
  if (nameEl)   nameEl.textContent   = user.name  || "Participant";
  if (emailEl)  emailEl.textContent  = user.email || "";
  if (avatarEl) avatarEl.textContent = (user.name?.charAt(0) || "P").toUpperCase();
}

function applyNavVisibility() {
  document.querySelectorAll('a[href="admin_dashboard.html"], button[onclick*="admin_dashboard.html"]').forEach(el => {
    el.style.display = "none";
  });
  document.querySelectorAll('a[href="venues.html"]').forEach(el => {
    el.style.display = "none";
  });
  document.querySelectorAll('a[href="judging.html"]').forEach(el => {
    el.style.display = "none";
  });
}

// ─── Fetch registrations ──────────────────────────────────────────────────────
// Response: { total: N, registrations: [ { registration_id, team_name, event_id,
//   title, description, start_time, end_time, registration_fee, event_status,
//   venue_name, location, payment_status, transaction_ref, amount_paid } ] }
async function fetchMyRegistrations() {
  try {
    const res = await fetch(`${BASE_URL}/api/registrations/my`, { headers: authHeaders });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : (data.registrations || []);
  } catch (err) {
    console.error("Registrations fetch error:", err);
    return [];
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric"
  }) + " • " + new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit"
  });
}

function getCategoryStyle(category = "") {
  const map = {
    technical:   { bg: "bg-blue-900/30",    text: "text-blue-400",    border: "border-blue-500/20",    icon: "code",    iconColor: "text-blue-500",    iconBg: "bg-blue-500/10"    },
    engineering: { bg: "bg-emerald-900/30", text: "text-emerald-400", border: "border-emerald-500/20", icon: "memory",  iconColor: "text-emerald-500", iconBg: "bg-emerald-500/10" },
    creative:    { bg: "bg-purple-900/30",  text: "text-purple-400",  border: "border-purple-500/20",  icon: "palette", iconColor: "text-purple-500",  iconBg: "bg-purple-500/10"  },
    hackathon:   { bg: "bg-amber-900/30",   text: "text-amber-400",   border: "border-amber-500/20",   icon: "code",    iconColor: "text-amber-500",   iconBg: "bg-amber-500/10"   },
    general:     { bg: "bg-slate-900/30",   text: "text-slate-400",   border: "border-slate-500/20",   icon: "event",   iconColor: "text-slate-400",   iconBg: "bg-slate-500/10"   },
  };
  return map[category.toLowerCase()] || map.general;
}

// ─── Render payment summary card ──────────────────────────────────────────────
function renderPaymentSummary(registrations) {
  let totalDue  = 0;
  let totalPaid = 0;

  registrations.forEach(reg => {
    totalDue  += parseFloat(reg.registration_fee || 0);
    if (reg.payment_status === "paid") {
      totalPaid += parseFloat(reg.amount_paid || 0);
    }
  });

  const remaining = totalDue - totalPaid;
  const percent   = totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set("payment-total",     `PKR ${totalPaid.toLocaleString()}`);
  set("payment-percent",   `${percent}% Total Cleared`);
  set("payment-due",       `PKR ${totalDue.toLocaleString()}`);
  set("payment-paid",      `PKR ${totalPaid.toLocaleString()}`);
  set("payment-remaining", `PKR ${remaining.toLocaleString()}`);

  // Wire up Make Payment button to first unpaid registration
  const unpaid = registrations.find(r => r.payment_status !== "paid");
  const makePayBtn = document.getElementById("make-payment-btn");
  if (makePayBtn && unpaid) {
    makePayBtn.onclick = () => openPaymentModal(
      unpaid.registration_id,
      parseFloat(unpaid.registration_fee || 0),
      unpaid.title
    );
  } else if (makePayBtn) {
    makePayBtn.textContent = "All Paid ✓";
    makePayBtn.disabled = true;
    makePayBtn.classList.add("opacity-50", "cursor-not-allowed");
  }
}

// ─── Render registration status donut ─────────────────────────────────────────
function renderRegistrationStatus(registrations) {
  const total     = registrations.length;
  const confirmed = registrations.filter(r => r.payment_status === "paid").length;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set("reg-status-count", `${confirmed}/${total}`);

  const circle = document.getElementById("reg-status-circle");
  if (circle && total > 0) {
    const circumference = 2 * Math.PI * 58;
    const offset = circumference - (confirmed / total) * circumference;
    circle.setAttribute("stroke-dasharray",  circumference.toFixed(0));
    circle.setAttribute("stroke-dashoffset", offset.toFixed(0));
  }

  const pendingEl = document.getElementById("reg-pending-note");
  if (pendingEl) {
    if (total === 0) {
      pendingEl.textContent = "No registrations yet.";
    } else if (confirmed === total) {
      pendingEl.textContent = "All registrations confirmed!";
    } else {
      pendingEl.textContent = `${total - confirmed} pending payment`;
    }
  }
}

// ─── Render registrations table ───────────────────────────────────────────────
function renderRegistrationsTable(registrations) {
  const tbody   = document.getElementById("registrations-tbody");
  const countEl = document.getElementById("reg-count");
  if (!tbody) return;

  if (registrations.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-8 py-12 text-center text-slate-500">
          <span class="material-symbols-outlined text-4xl block mb-2">event_busy</span>
          No registrations yet. <a href="events.html" class="text-primary hover:underline">Browse events</a> to get started!
        </td>
      </tr>`;
    if (countEl) countEl.textContent = "Showing 0 registrations";
    return;
  }

  if (countEl) countEl.textContent = `Showing ${registrations.length} registration${registrations.length !== 1 ? "s" : ""}`;

  tbody.innerHTML = registrations.map(reg => {
    const isPaid      = reg.payment_status === "paid";
    const fee         = parseFloat(reg.registration_fee || 0);
    // Use title words to guess category for styling
    const titleLower  = (reg.title || "").toLowerCase();
    const category    = titleLower.includes("hack") ? "hackathon"
                      : titleLower.includes("tech") ? "technical"
                      : titleLower.includes("engi") ? "engineering"
                      : "general";
    const style       = getCategoryStyle(category);

    const statusDot   = isPaid ? "bg-emerald-500" : "bg-amber-500 animate-pulse";
    const statusLabel = isPaid ? "Confirmed"       : "Pending Payment";

    return `
      <tr class="hover:bg-slate-800/30 transition-colors">
        <td class="px-8 py-6">
          <div class="flex items-center gap-4">
            <div class="w-10 h-10 rounded ${style.iconBg} flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined ${style.iconColor}">${style.icon}</span>
            </div>
            <div>
              <span class="font-medium text-on-surface block">${reg.title || "Event #" + reg.event_id}</span>
              <span class="text-xs text-slate-500">${reg.team_name || ""}</span>
            </div>
          </div>
        </td>
        <td class="px-8 py-6">
          <div class="space-y-1">
            <div class="text-xs text-slate-400">${reg.venue_name || "TBD"}</div>
            <div class="text-[10px] text-slate-600">${reg.location || ""}</div>
          </div>
        </td>
        <td class="px-8 py-6 text-slate-400 text-sm">${formatDate(reg.start_time)}</td>
        <td class="px-8 py-6">
          <div class="flex items-center gap-2">
            <span class="w-1.5 h-1.5 rounded-full ${statusDot}"></span>
            <span class="text-sm font-medium text-on-surface">${statusLabel}</span>
          </div>
          ${isPaid
            ? `<div class="text-[10px] text-slate-600 mt-1">Ref: ${reg.transaction_ref || "—"}</div>`
            : ""}
        </td>
        <td class="px-8 py-6 text-right font-medium text-on-surface">
          PKR ${fee.toLocaleString()}
        </td>
        <td class="px-8 py-6 text-right">
          ${!isPaid
            ? `<button onclick="openPaymentModal(${reg.registration_id}, ${fee}, \`${reg.title}\`)"
                class="text-xs bg-primary text-on-primary px-3 py-1.5 rounded hover:bg-blue-500 transition-all font-bold">
                PAY NOW
              </button>`
            : `<span class="text-xs text-emerald-400 font-bold flex items-center gap-1 justify-end">
                <span class="material-symbols-outlined text-sm">check_circle</span> PAID
              </span>`
          }
        </td>
      </tr>`;
  }).join("");
}

// ─── Payment modal ────────────────────────────────────────────────────────────
function openPaymentModal(registrationId, amount, eventTitle = "") {
  const existing = document.getElementById("payment-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "payment-modal";
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
  modal.innerHTML = `
    <div class="glass-card rounded-xl p-8 w-full max-w-md border border-slate-700">
      <div class="flex justify-between items-center mb-6">
        <div>
          <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">Record Payment</h3>
          ${eventTitle ? `<p class="text-slate-400 text-sm mt-1">${eventTitle}</p>` : ""}
        </div>
        <button onclick="document.getElementById('payment-modal').remove()"
          class="text-slate-400 hover:text-white p-2 hover:bg-slate-800 rounded-lg transition-colors">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <!-- Payment method guide -->
      <div class="bg-slate-900/60 border border-slate-800 rounded-xl p-4 mb-5 space-y-2">
        <p class="text-slate-400 text-xs uppercase tracking-widest font-bold mb-3">How to Pay</p>
        <div class="flex items-start gap-3">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/10 border border-red-500/30 text-red-400 shrink-0 mt-0.5">📱 JazzCash</span>
          <p class="text-slate-500 text-xs">Send to <span class="text-slate-300 font-mono">0300-0000000</span>, use your name as ref. Enter transaction ID below.</p>
        </div>
        <div class="flex items-start gap-3">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-500/10 border border-green-500/30 text-green-400 shrink-0 mt-0.5">📱 Easypaisa</span>
          <p class="text-slate-500 text-xs">Send to <span class="text-slate-300 font-mono">0300-0000000</span>, use your name as ref. Enter transaction ID below.</p>
        </div>
        <div class="flex items-start gap-3">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 border border-blue-500/30 text-blue-400 shrink-0 mt-0.5">🏦 Bank</span>
          <p class="text-slate-500 text-xs">Transfer to <span class="text-slate-300 font-mono">PK00XXXX0000000000</span> (HBL). Enter bank ref below.</p>
        </div>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Amount (PKR)</label>
          <input id="modal-amount" type="number" value="${amount}"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all"/>
        </div>
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">
            Transaction Reference <span class="text-red-400">*</span>
          </label>
          <input id="modal-txref" type="text" maxlength="50" placeholder="e.g. JC123456789 or TXN-001"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all"/>
          <p class="text-slate-600 text-xs mt-1">Max 50 characters</p>
        </div>
        <div id="modal-error" class="hidden text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3"></div>
        <button onclick="submitPayment(${registrationId})"
          class="w-full bg-primary text-on-primary font-bold py-3 rounded-lg hover:bg-blue-500 transition-all flex items-center justify-center gap-2">
          <span class="material-symbols-outlined">payments</span>
          CONFIRM PAYMENT
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function submitPayment(registrationId) {
  const amount  = document.getElementById("modal-amount")?.value;
  const txRef   = document.getElementById("modal-txref")?.value?.trim();
  const errorEl = document.getElementById("modal-error");

  if (!amount || !txRef) {
    errorEl.textContent = "Please fill in all fields.";
    errorEl.classList.remove("hidden");
    return;
  }

  if (txRef.length > 50) {
    errorEl.textContent = "Transaction reference must be 50 characters or less.";
    errorEl.classList.remove("hidden");
    return;
  }

  const btn = document.querySelector("#payment-modal button[onclick^='submitPayment']");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<svg class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg> PROCESSING...`;
  }

  try {
    const res = await fetch(`${BASE_URL}/api/payments`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        registration_id: registrationId,
        amount:          parseFloat(amount),
        transaction_ref: txRef,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.message || data.error || "Payment failed. Please try again.";
      errorEl.classList.remove("hidden");
      if (btn) { btn.disabled = false; btn.innerHTML = `<span class="material-symbols-outlined">payments</span> CONFIRM PAYMENT`; }
      return;
    }

    document.getElementById("payment-modal").remove();
    showToast("✓ Payment recorded successfully!", "success");
    setTimeout(() => window.location.reload(), 1500);

  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
    if (btn) { btn.disabled = false; btn.innerHTML = `<span class="material-symbols-outlined">payments</span> CONFIRM PAYMENT`; }
  }
}

// ─── Search ───────────────────────────────────────────────────────────────────
function setupSearch() {
  const input = document.querySelector('input[placeholder="Filter events..."]');
  if (!input) return;
  input.addEventListener("input", () => {
    const q = input.value.toLowerCase();
    document.querySelectorAll("#registrations-tbody tr").forEach(row => {
      row.style.display = row.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  });
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function showToast(message, type = "error") {
  const existing = document.getElementById("portal-toast");
  if (existing) existing.remove();

  const styles = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
    info:    "bg-blue-500/10 border-blue-500/30 text-blue-400",
  };

  const toast = document.createElement("div");
  toast.id = "portal-toast";
  toast.className = `fixed top-20 right-6 flex items-center gap-3 border rounded-lg px-4 py-3 text-sm font-medium z-50 shadow-lg ${styles[type] || styles.error}`;
  toast.innerHTML = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4000);
}

// ─── Logout ───────────────────────────────────────────────────────────────────
function logout() {
  localStorage.clear();
  sessionStorage.clear();
  window.location.href = "login.html";
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  if (user.role !== "participant") return;
  applyNavVisibility();
  populateUserInfo();
  setupSearch();

  // Show skeleton while loading
  const tbody = document.getElementById("registrations-tbody");
  if (tbody) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-8 py-12 text-center text-slate-500">
          <div class="flex items-center justify-center gap-3">
            <svg class="animate-spin h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
            </svg>
            Loading your registrations...
          </div>
        </td>
      </tr>`;
  }

  try {
    const registrations = await fetchMyRegistrations();
    renderPaymentSummary(registrations);
    renderRegistrationStatus(registrations);
    renderRegistrationsTable(registrations);
  } catch (err) {
    console.error("Portal init error:", err);
    showToast("Failed to load your data. Please refresh.", "error");
  }
}

document.addEventListener("DOMContentLoaded", init);
