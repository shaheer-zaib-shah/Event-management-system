const BASE_URL = "";

// ─── Auth guard ───────────────────────────────────────────────────────────────
const token   = localStorage.getItem("token")   || sessionStorage.getItem("token");
const userRaw = localStorage.getItem("user")    || sessionStorage.getItem("user");

if (!token || !userRaw) window.location.href = "login.html";

const user = JSON.parse(userRaw);

const authHeaders = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${token}`,
};

const isAdmin = user.role === "admin";

function showAccessDenied() {
  document.body.innerHTML = `
    <main class="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
      <div class="max-w-md text-center">
        <h1 class="font-['Space_Grotesk'] text-2xl font-bold mb-2">Access Denied</h1>
        <p class="text-slate-400 mb-6">Only admins can manage venues.</p>
        <button onclick="window.location.href='events.html'" class="px-4 py-2 bg-primary text-on-primary rounded-lg font-bold">GO TO EVENTS</button>
      </div>
    </main>`;
}

// ─── Fetch all venues ─────────────────────────────────────────────────────────
async function fetchVenues() {
  const res = await fetch(`${BASE_URL}/api/venues`);
  if (!res.ok) throw new Error("Failed to fetch venues");
  return res.json();
}

// ─── Render stats cards ───────────────────────────────────────────────────────
function renderStats(venues) {
  const totalCapacity = venues.reduce((sum, v) => sum + (parseInt(v.capacity) || 0), 0);
  const available     = venues.filter(v => !v.status || v.status.toLowerCase() === "available").length;
  const occupancyRate = venues.length > 0 ? Math.round(((venues.length - available) / venues.length) * 100) : 0;

  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set("stat-total",    venues.length);
  set("stat-capacity", totalCapacity.toLocaleString());
  set("stat-occupancy", `${occupancyRate}%`);
}

// ─── Render venues table ──────────────────────────────────────────────────────
function renderVenuesTable(venues) {
  const tbody = document.getElementById("venues-tbody");
  if (!tbody) return;

  if (venues.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-6 py-16 text-center text-on-surface-variant">
          <span class="material-symbols-outlined text-5xl block mb-3 opacity-40">location_off</span>
          <p class="font-label-caps">No venues yet.</p>
          ${isAdmin ? `<p class="text-sm mt-1 opacity-60">Click "+ Add Venue" to create one.</p>` : ""}
        </td>
      </tr>`;
    return;
  }

  const statusStyle = {
    available:   { dot: "bg-emerald-500", text: "text-emerald-400", label: "Available"   },
    allocated:   { dot: "bg-amber-500",   text: "text-amber-400",   label: "Allocated"   },
    maintenance: { dot: "bg-red-500",     text: "text-red-400",     label: "Maintenance" },
  };

  tbody.innerHTML = venues.map(venue => {
    const key    = (venue.status || "available").toLowerCase();
    const status = statusStyle[key] || statusStyle.available;

    const actions = isAdmin
      ? `<div class="flex items-center justify-end gap-2">
          <button onclick="openEditVenueModal(${venue.id}, \`${venue.name}\`, \`${venue.location}\`, ${venue.capacity ?? ""})"
            class="p-2 text-on-surface-variant hover:text-primary hover:bg-primary/10 rounded-lg transition-all"
            title="Edit venue">
            <span class="material-symbols-outlined text-sm">edit_square</span>
          </button>
          <button onclick="confirmDeleteVenue(${venue.id}, \`${venue.name}\`)"
            class="p-2 text-on-surface-variant hover:text-error hover:bg-error/10 rounded-lg transition-all"
            title="Delete venue">
            <span class="material-symbols-outlined text-sm">delete</span>
          </button>
        </div>`
      : `<span class="text-on-surface-variant text-xs font-label-caps">View Only</span>`;

    return `
      <tr class="hover:bg-slate-800/30 transition-colors group">
        <td class="px-6 py-4 font-mono text-xs text-primary">VN-${String(venue.id).padStart(3, "0")}</td>
        <td class="px-6 py-4">
          <div class="flex items-center gap-3">
            <div class="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <span class="material-symbols-outlined text-primary text-sm">location_on</span>
            </div>
            <div>
              <p class="font-semibold text-on-surface">${venue.name}</p>
              <div class="flex items-center gap-1 mt-0.5">
                <span class="w-1.5 h-1.5 rounded-full ${status.dot}"></span>
                <span class="text-xs ${status.text}">${status.label}</span>
              </div>
            </div>
          </div>
        </td>
        <td class="px-6 py-4 text-on-surface-variant text-sm">${venue.location}</td>
        <td class="px-6 py-4">
          <span class="bg-slate-800 text-on-surface px-3 py-1 rounded-lg text-xs font-mono">
            ${venue.capacity ? venue.capacity.toLocaleString() : "N/A"}
          </span>
        </td>
        <td class="px-6 py-4 text-right">${actions}</td>
      </tr>`;
  }).join("");
}

// ─── Add venue modal ──────────────────────────────────────────────────────────
function openAddVenueModal() {
  if (!isAdmin) {
    showToast("Only admins can add venues.", "error");
    return;
  }
  showVenueModal({ mode: "add" });
}

function openEditVenueModal(id, name, location, capacity) {
  showVenueModal({ mode: "edit", id, name, location, capacity });
}

function showVenueModal({ mode, id, name = "", location = "", capacity = "" }) {
  const existing = document.getElementById("venue-modal");
  if (existing) existing.remove();

  const isEdit = mode === "edit";
  const modal  = document.createElement("div");
  modal.id = "venue-modal";
  modal.className = "fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-6";
  modal.innerHTML = `
    <div class="glass-panel w-full max-w-md p-md rounded-xl shadow-2xl border border-slate-700 animate-in">
      <div class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <span class="material-symbols-outlined text-primary">${isEdit ? "edit_location" : "add_location_alt"}</span>
          </div>
          <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">
            ${isEdit ? "Edit Venue" : "Add New Venue"}
          </h3>
        </div>
        <button onclick="document.getElementById('venue-modal').remove()"
          class="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-on-surface-variant text-xs uppercase tracking-widest font-bold block mb-2">
            Venue Name <span class="text-error">*</span>
          </label>
          <input id="venue-name" type="text" value="${name}"
            placeholder="e.g. Main Auditorium"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface
                   focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"/>
        </div>

        <div>
          <label class="text-on-surface-variant text-xs uppercase tracking-widest font-bold block mb-2">
            Location <span class="text-error">*</span>
          </label>
          <input id="venue-location" type="text" value="${location}"
            placeholder="e.g. Block A, Ground Floor"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface
                   focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"/>
        </div>

        <div>
          <label class="text-on-surface-variant text-xs uppercase tracking-widest font-bold block mb-2">
            Capacity
          </label>
          <input id="venue-capacity" type="number" value="${capacity || ""}"
            placeholder="e.g. 200"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface
                   focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"/>
        </div>

        <div id="venue-modal-error"
          class="hidden text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3 flex items-center gap-2">
          <span class="material-symbols-outlined text-sm">error</span>
          <span id="venue-modal-error-text"></span>
        </div>

        <div class="flex gap-3 pt-2">
          <button onclick="document.getElementById('venue-modal').remove()"
            class="flex-1 py-3 border border-slate-700 text-on-surface-variant font-bold rounded-lg
                   hover:bg-slate-800 transition-all font-label-caps">
            CANCEL
          </button>
          <button id="venue-submit-btn"
            onclick="${isEdit ? `submitEditVenue(${id})` : "submitAddVenue()"}"
            class="flex-1 py-3 bg-primary text-on-primary font-bold rounded-lg
                   hover:bg-blue-500 transition-all flex items-center justify-center gap-2 font-label-caps">
            <span class="material-symbols-outlined text-sm">${isEdit ? "save" : "add_location_alt"}</span>
            ${isEdit ? "SAVE CHANGES" : "CREATE VENUE"}
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  // Focus first field
  setTimeout(() => document.getElementById("venue-name")?.focus(), 100);
}

// ─── Submit add venue ─────────────────────────────────────────────────────────
async function submitAddVenue() {
  const name     = document.getElementById("venue-name")?.value?.trim();
  const location = document.getElementById("venue-location")?.value?.trim();
  const capacity = document.getElementById("venue-capacity")?.value;

  if (!name || !location) {
    showModalError("Name and location are required.");
    return;
  }

  setModalLoading(true, "CREATING...");

  try {
    const body = { name, location };
    if (capacity) body.capacity = parseInt(capacity);

    const res  = await fetch(`${BASE_URL}/api/venues`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      showModalError(data.message || "Failed to create venue.");
      setModalLoading(false, "CREATE VENUE");
      return;
    }

    document.getElementById("venue-modal").remove();
    showToast("✓ Venue created successfully!", "success");
    await reloadVenues();

  } catch {
    showModalError("Cannot reach server. Check your connection.");
    setModalLoading(false, "CREATE VENUE");
  }
}

// ─── Submit edit venue ────────────────────────────────────────────────────────
async function submitEditVenue(id) {
  const name     = document.getElementById("venue-name")?.value?.trim();
  const location = document.getElementById("venue-location")?.value?.trim();
  const capacity = document.getElementById("venue-capacity")?.value;

  if (!name || !location) {
    showModalError("Name and location are required.");
    return;
  }

  setModalLoading(true, "SAVING...");

  try {
    const body = { name, location };
    if (capacity) body.capacity = parseInt(capacity);

    const res  = await fetch(`${BASE_URL}/api/venues/${id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      showModalError(data.message || "Failed to update venue.");
      setModalLoading(false, "SAVE CHANGES");
      return;
    }

    document.getElementById("venue-modal").remove();
    showToast("✓ Venue updated successfully!", "success");
    await reloadVenues();

  } catch {
    showModalError("Cannot reach server. Check your connection.");
    setModalLoading(false, "SAVE CHANGES");
  }
}

// ─── Delete confirmation modal ────────────────────────────────────────────────
function confirmDeleteVenue(id, name) {
  const existing = document.getElementById("delete-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "delete-modal";
  modal.className = "fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-6";
  modal.innerHTML = `
    <div class="glass-panel w-full max-w-md p-md rounded-xl shadow-2xl border border-error/20">
      <div class="flex items-center gap-4 mb-4 text-error">
        <span class="material-symbols-outlined text-h3">warning</span>
        <h3 class="font-['Space_Grotesk'] text-xl font-bold">Confirm Deletion</h3>
      </div>
      <p class="text-on-surface-variant mb-2">
        Are you sure you want to remove <span class="text-on-surface font-semibold">"${name}"</span>?
      </p>
      <p class="text-on-surface-variant text-sm mb-6">
        This action cannot be undone and will affect scheduled events.
      </p>
      <div class="flex justify-end gap-3">
        <button onclick="document.getElementById('delete-modal').remove()"
          class="px-6 py-2 text-on-surface-variant font-label-caps hover:bg-slate-800 rounded-lg transition-all">
          CANCEL
        </button>
        <button onclick="deleteVenue(${id})"
          class="px-6 py-2 bg-error text-on-error font-label-caps rounded-lg hover:brightness-110 transition-all flex items-center gap-2">
          <span class="material-symbols-outlined text-sm">delete_forever</span>
          DELETE PERMANENT
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function deleteVenue(id) {
  try {
    const res = await fetch(`${BASE_URL}/api/venues/${id}`, {
      method: "DELETE",
      headers: authHeaders,
    });

    const modal = document.getElementById("delete-modal");
    if (modal) modal.remove();

    if (!res.ok) {
      const data = await res.json();
      showToast(data.message || "Failed to delete venue.", "error");
      return;
    }

    showToast("Venue deleted successfully.", "success");
    await reloadVenues();

  } catch {
    showToast("Cannot reach server. Check your connection.", "error");
  }
}

// ─── Reload venues without full page refresh ──────────────────────────────────
async function reloadVenues() {
  try {
    const venues = await fetchVenues();
    renderStats(venues);
    renderVenuesTable(venues);
  } catch {
    showToast("Failed to refresh venues.", "error");
  }
}

// ─── Modal helpers ────────────────────────────────────────────────────────────
function showModalError(message) {
  const errorEl    = document.getElementById("venue-modal-error");
  const errorText  = document.getElementById("venue-modal-error-text");
  if (errorEl && errorText) {
    errorText.textContent = message;
    errorEl.classList.remove("hidden");
    errorEl.classList.add("flex");
  }
}

function setModalLoading(isLoading, label) {
  const btn = document.getElementById("venue-submit-btn");
  if (!btn) return;
  btn.disabled = isLoading;
  if (isLoading) {
    btn.innerHTML = `
      <svg class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      ${label}`;
  }
}

// ─── Toast notification ───────────────────────────────────────────────────────
function showToast(message, type = "error") {
  const existing = document.getElementById("venues-toast");
  if (existing) existing.remove();

  const styles = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
  };

  const toast = document.createElement("div");
  toast.id = "venues-toast";
  toast.className = `fixed top-20 right-6 flex items-center gap-3 border rounded-lg px-4 py-3 text-sm font-medium z-[70] shadow-lg backdrop-blur-sm ${styles[type]}`;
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

// ─── Main init ────────────────────────────────────────────────────────────────
async function init() {
  if (!isAdmin) {
    showAccessDenied();
    return;
  }

  // Hide Add Venue button for non-admins
  if (!isAdmin) {
    const addBtn = document.querySelector("button[onclick='openAddVenueModal()']");
    if (addBtn) addBtn.style.display = "none";
  }

  // Show loading state
  const tbody = document.getElementById("venues-tbody");
  if (tbody) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-6 py-16 text-center text-on-surface-variant">
          <div class="flex items-center justify-center gap-3">
            <svg class="animate-spin h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
            </svg>
            Loading venues...
          </div>
        </td>
      </tr>`;
  }

  try {
    const venues = await fetchVenues();
    renderStats(venues);
    renderVenuesTable(venues);
  } catch (err) {
    console.error("Venues init error:", err);
    showToast("Failed to load venues. Please refresh.", "error");
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="5" class="px-6 py-16 text-center text-error">
            <span class="material-symbols-outlined text-4xl block mb-2">cloud_off</span>
            Failed to load venues. Check your connection.
          </td>
        </tr>`;
    }
  }
}

document.addEventListener("DOMContentLoaded", init);
