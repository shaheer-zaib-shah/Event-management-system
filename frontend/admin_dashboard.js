const BASE_URL = "";

// ─── Auth guard ───────────────────────────────────────────────────────────────
const token   = localStorage.getItem("token")   || sessionStorage.getItem("token");
const userRaw = localStorage.getItem("user")    || sessionStorage.getItem("user");

if (!token || !userRaw) window.location.href = "login.html";

const user = JSON.parse(userRaw);
if (user.role !== "admin") window.location.href = "login.html";

const authHeaders = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${token}`,
};

// ─── Fetch helpers ────────────────────────────────────────────────────────────
async function fetchVenues() {
  const res = await fetch(`${BASE_URL}/api/venues`);
  if (!res.ok) throw new Error("Failed to fetch venues");
  return res.json();
}

async function fetchEvents() {
  const res = await fetch(`${BASE_URL}/api/events`);
  if (!res.ok) throw new Error("Failed to fetch events");
  return res.json();
}

// ─── Populate user info ───────────────────────────────────────────────────────
function populateUserInfo() {
  const sidebarName = document.getElementById("sidebar-name");
  const avatarEl    = document.getElementById("user-avatar");

  if (sidebarName) sidebarName.textContent   = user.name?.toUpperCase() || "NASCON ADMIN";
  if (avatarEl)    avatarEl.textContent       = (user.name?.charAt(0) || "A").toUpperCase();
}

function applyNavVisibility() {
  document.querySelectorAll('a[href="participant_dashboard.html"]').forEach(a => {
    a.style.display = "none";
  });
}

// ─── Render stats cards ───────────────────────────────────────────────────────
function renderStats(venues, events) {
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  // Events
  const upcoming = events.filter(e =>
    e.status === "upcoming" || new Date(e.start_time) > new Date()
  ).length;
  set("stat-events",   events.length);
  set("stat-upcoming", `${upcoming} upcoming`);

  // Venues
  const available = venues.filter(v =>
    !v.status || v.status.toLowerCase() === "available"
  ).length;
  const pct = venues.length > 0 ? Math.round((available / venues.length) * 100) : 0;

  set("stat-venues",         venues.length);
  set("stat-venues-pct",     `${pct}% available`);
  set("stat-available",      available);
  set("stat-available-label", `${available} of ${venues.length} venues ready`);

  // Animate venues bar
  const bar = document.getElementById("stat-venues-bar");
  if (bar) bar.style.width = `${pct}%`;
}

// ─── Render venues table ──────────────────────────────────────────────────────
function renderVenuesTable(venues) {
  const tbody   = document.getElementById("venues-tbody");
  const countEl = document.getElementById("venues-count");
  if (!tbody) return;

  if (countEl) countEl.textContent = `Showing ${venues.length} venue${venues.length !== 1 ? "s" : ""}`;

  if (venues.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-md py-12 text-center text-on-surface-variant">
          <span class="material-symbols-outlined text-4xl block mb-2">location_off</span>
          No venues found. Add your first venue!
        </td>
      </tr>`;
    return;
  }

  const statusStyle = {
    available:   { dot: "bg-emerald-500", text: "text-emerald-500", label: "Available"   },
    allocated:   { dot: "bg-amber-500",   text: "text-amber-500",   label: "Allocated"   },
    maintenance: { dot: "bg-error",       text: "text-error",       label: "Maintenance" },
  };

  tbody.innerHTML = venues.map(venue => {
    const key    = (venue.status || "available").toLowerCase();
    const status = statusStyle[key] || statusStyle.available;

    return `
      <tr class="hover:bg-slate-800/30 transition-colors">
        <td class="px-md py-4 font-mono text-xs text-primary">VN-${String(venue.id).padStart(3, "0")}</td>
        <td class="px-md py-4 font-semibold">${venue.name}</td>
        <td class="px-md py-4 text-on-surface-variant">${venue.location}</td>
        <td class="px-md py-4">
          <span class="bg-slate-800 text-on-surface px-2 py-1 rounded text-xs">
            ${venue.capacity ?? "N/A"}
          </span>
        </td>
        <td class="px-md py-4">
          <span class="flex items-center gap-2 text-xs ${status.text}">
            <span class="w-1.5 h-1.5 rounded-full ${status.dot}"></span>
            ${status.label}
          </span>
        </td>
        <td class="px-md py-4 text-right flex items-center justify-end gap-2">
          <button onclick="openEditVenueModal(${venue.id}, '${venue.name}', '${venue.location}', ${venue.capacity ?? 0})"
            class="text-on-surface-variant hover:text-primary transition-colors">
            <span class="material-symbols-outlined">edit_square</span>
          </button>
          <button onclick="deleteVenue(${venue.id}, '${venue.name}')"
            class="text-on-surface-variant hover:text-error transition-colors">
            <span class="material-symbols-outlined">delete</span>
          </button>
        </td>
      </tr>`;
  }).join("");
}

// ─── Add venue modal ──────────────────────────────────────────────────────────
function openAddVenueModal() {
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
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
  modal.innerHTML = `
    <div class="glass-panel rounded-xl p-8 w-full max-w-md border border-slate-700">
      <div class="flex justify-between items-center mb-6">
        <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">
          ${isEdit ? "Edit Venue" : "Add New Venue"}
        </h3>
        <button onclick="document.getElementById('venue-modal').remove()"
          class="text-slate-400 hover:text-white transition-colors">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      <div class="space-y-4">
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Venue Name *</label>
          <input id="venue-name" type="text" value="${name}" placeholder="e.g. Main Auditorium"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary"/>
        </div>
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Location *</label>
          <input id="venue-location" type="text" value="${location}" placeholder="e.g. Block A, Ground Floor"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary"/>
        </div>
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Capacity</label>
          <input id="venue-capacity" type="number" value="${capacity || ""}" placeholder="e.g. 200"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary"/>
        </div>
        <div id="venue-modal-error" class="hidden text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3"></div>
        <button onclick="${isEdit ? `submitEditVenue(${id})` : "submitAddVenue()"}"
          class="w-full bg-primary text-on-primary font-bold py-3 rounded-lg hover:bg-blue-500 transition-all flex items-center justify-center gap-2">
          <span class="material-symbols-outlined">${isEdit ? "save" : "add_location"}</span>
          ${isEdit ? "SAVE CHANGES" : "CREATE VENUE"}
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function submitAddVenue() {
  const name     = document.getElementById("venue-name")?.value?.trim();
  const location = document.getElementById("venue-location")?.value?.trim();
  const capacity = document.getElementById("venue-capacity")?.value;
  const errorEl  = document.getElementById("venue-modal-error");

  if (!name || !location) {
    errorEl.textContent = "Name and location are required.";
    errorEl.classList.remove("hidden");
    return;
  }

  try {
    const body = { name, location };
    if (capacity) body.capacity = parseInt(capacity);

    const res = await fetch(`${BASE_URL}/api/venues`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.message || "Failed to create venue.";
      errorEl.classList.remove("hidden");
      return;
    }

    document.getElementById("venue-modal").remove();
    showToast("✓ Venue created successfully!", "success");
    setTimeout(() => window.location.reload(), 1000);

  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
  }
}

async function submitEditVenue(id) {
  const name     = document.getElementById("venue-name")?.value?.trim();
  const location = document.getElementById("venue-location")?.value?.trim();
  const capacity = document.getElementById("venue-capacity")?.value;
  const errorEl  = document.getElementById("venue-modal-error");

  if (!name || !location) {
    errorEl.textContent = "Name and location are required.";
    errorEl.classList.remove("hidden");
    return;
  }

  try {
    const body = { name, location };
    if (capacity) body.capacity = parseInt(capacity);

    const res = await fetch(`${BASE_URL}/api/venues/${id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.message || "Failed to update venue.";
      errorEl.classList.remove("hidden");
      return;
    }

    document.getElementById("venue-modal").remove();
    showToast("✓ Venue updated successfully!", "success");
    setTimeout(() => window.location.reload(), 1000);

  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
  }
}

// ─── Delete venue ─────────────────────────────────────────────────────────────
async function deleteVenue(id, name) {
  if (!confirm(`Delete venue "${name}"? This cannot be undone.`)) return;

  try {
    const res = await fetch(`${BASE_URL}/api/venues/${id}`, {
      method: "DELETE",
      headers: authHeaders,
    });

    if (!res.ok) {
      const data = await res.json();
      showToast(data.message || "Failed to delete venue.", "error");
      return;
    }

    showToast("Venue deleted.", "success");
    setTimeout(() => window.location.reload(), 1000);
  } catch {
    showToast("Cannot reach server.", "error");
  }
}

// ─── Toast notification ───────────────────────────────────────────────────────
function showToast(message, type = "error") {
  const existing = document.getElementById("admin-toast");
  if (existing) existing.remove();

  const styles = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
  };

  const toast = document.createElement("div");
  toast.id = "admin-toast";
  toast.className = `fixed top-20 right-6 flex items-center gap-3 border rounded-lg px-4 py-3 text-sm font-medium z-50 shadow-lg ${styles[type]}`;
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
  applyNavVisibility();
  populateUserInfo();

  // Wire up Add Venue button
  const addBtn = document.getElementById("add-venue-btn");
  if (addBtn) addBtn.addEventListener("click", openAddVenueModal);

  try {
    const [venues, events] = await Promise.all([fetchVenues(), fetchEvents()]);
    renderStats(venues, events);
    renderVenuesTable(venues);
  } catch (err) {
    console.error("Dashboard init error:", err);
    showToast("Failed to load dashboard data.", "error");
  }
}

document.addEventListener("DOMContentLoaded", init);
