const BASE_URL = "";

// ─── Auth ─────────────────────────────────────────────────────────────────────
const token   = localStorage.getItem("token")   || sessionStorage.getItem("token");
const userRaw = localStorage.getItem("user")    || sessionStorage.getItem("user");

if (!token || !userRaw) window.location.href = "login.html";

const user = JSON.parse(userRaw);

const authHeaders = {
  "Content-Type": "application/json",
  "Authorization": `Bearer ${token}`,
};

const isAdmin       = user.role === "admin";
const isOrganizer   = user.role === "organizer";
const isParticipant = user.role === "participant";

// ─── State ────────────────────────────────────────────────────────────────────
let allEvents       = [];
let myRegistrations = [];
let currentFilter   = "all";
let searchQuery     = "";

// ─── Cache ────────────────────────────────────────────────────────────────────
const CACHE_KEY = "nascon_events_cache";
const CACHE_TTL = 60 * 1000; // 1 minute

function getCachedEvents() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL) return null;
    return data;
  } catch { return null; }
}

function setCachedEvents(data) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
  } catch {}
}

// ─── API ──────────────────────────────────────────────────────────────────────
async function fetchEvents(force = false) {
  const cached = force ? null : getCachedEvents();
  if (cached) return cached;
  const res = await fetch(`${BASE_URL}/api/events`);
  if (!res.ok) throw new Error("Failed to fetch events");
  const data = await res.json();
  setCachedEvents(data);
  return data;
}

async function fetchMyRegistrations() {
  if (!isParticipant) return [];
  try {
    const res = await fetch(`${BASE_URL}/api/registrations/my`, { headers: authHeaders });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : (data.registrations || []);
  } catch { return []; }
}

async function fetchVenues() {
  try {
    const res = await fetch(`${BASE_URL}/api/venues`);
    if (!res.ok) return [];
    return await res.json();
  } catch { return []; }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(iso) {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric"
  });
}

function formatTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit", minute: "2-digit"
  });
}

/** Countdown string from now to a future date */
function getCountdown(iso) {
  if (!iso) return null;
  const diff = new Date(iso) - Date.now();
  if (diff <= 0) return null;
  const days  = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins  = Math.floor((diff % 3600000)  / 60000);
  if (days  > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

function getStatusBadge(status) {
  const map = {
    ongoing:   `<div class="absolute top-4 right-4 bg-emerald-500/20 backdrop-blur-md border border-emerald-500 text-emerald-400 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>Live</div>`,
    upcoming:  `<div class="absolute top-4 right-4 bg-blue-500/20 backdrop-blur-md border border-blue-500 text-blue-400 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">Upcoming</div>`,
    completed: `<div class="absolute top-4 right-4 bg-slate-700/50 backdrop-blur-md border border-slate-600 text-slate-400 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">Completed</div>`,
    cancelled: `<div class="absolute top-4 right-4 bg-red-500/20 backdrop-blur-md border border-red-500 text-red-400 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">Cancelled</div>`,
  };
  return map[status?.toLowerCase()] || map.upcoming;
}

function getCardOpacity(status) {
  return ["completed", "cancelled"].includes(status?.toLowerCase()) ? "opacity-70 grayscale-[0.4]" : "";
}

function isRegistered(eventId) {
  return myRegistrations.some(r => r.event_id === eventId);
}

function getRegistration(eventId) {
  return myRegistrations.find(r => r.event_id === eventId);
}

function canManageEvent(event) {
  return isAdmin || (isOrganizer && Number(event.organizer_id) === Number(user.id));
}

/** Payment method pills shown in pay fee button */
const paymentMethodsHtml = `
  <div class="flex flex-wrap gap-1.5 mt-2">
    <span class="pay-pill pay-jazz"><span class="material-symbols-outlined" style="font-size:11px">phone_iphone</span>JazzCash</span>
    <span class="pay-pill pay-easy"><span class="material-symbols-outlined" style="font-size:11px">phone_iphone</span>Easypaisa</span>
    <span class="pay-pill pay-bank"><span class="material-symbols-outlined" style="font-size:11px">account_balance</span>Bank</span>
  </div>`;

// ─── Action Buttons ───────────────────────────────────────────────────────────
function getActionButton(event) {
  const status = event.status?.toLowerCase();
  const fee    = parseFloat(event.registration_fee || 0);

  if (isAdmin) {
    return `<div class="grid grid-cols-2 gap-2">
      <button onclick="openEditEventModal(${event.id})"
        class="py-2.5 bg-slate-800/50 hover:bg-primary/10 hover:text-primary border border-slate-700
               hover:border-primary transition-all rounded-lg text-[10px] font-bold uppercase tracking-widest">
        Edit
      </button>
      <button onclick="confirmDeleteEvent(${event.id}, \`${event.title}\`)"
        class="py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30
               hover:border-red-500 transition-all rounded-lg text-[10px] font-bold uppercase tracking-widest">
        Cancel
      </button>
    </div>`;
  }

  if (isOrganizer && canManageEvent(event)) {
    return `<div class="grid grid-cols-2 gap-2">
      <button onclick="openEditEventModal(${event.id})"
        class="py-2.5 bg-slate-800/50 hover:bg-primary/10 hover:text-primary border border-slate-700
               hover:border-primary transition-all rounded-lg text-[10px] font-bold uppercase tracking-widest">
        Edit
      </button>
      <button onclick="confirmDeleteEvent(${event.id}, \`${event.title}\`)"
        class="py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30
               hover:border-red-500 transition-all rounded-lg text-[10px] font-bold uppercase tracking-widest">
        Cancel
      </button>
    </div>`;
  }

  if (isOrganizer) {
    return `<button class="w-full py-2.5 bg-slate-900 border border-slate-800 text-slate-500 rounded-lg text-[10px] font-bold uppercase tracking-widest cursor-default">
      Organizer View
    </button>`;
  }

  if (status === "completed") {
    return `<button onclick="viewResults(${event.id})"
      class="w-full py-2.5 bg-slate-900 border border-slate-800 text-slate-500 transition-all rounded-lg
             text-[10px] font-bold uppercase tracking-widest">
      View Results
    </button>`;
  }

  if (status === "cancelled") {
    return `<button class="w-full py-2.5 bg-slate-900 border border-slate-800 text-red-400 rounded-lg text-[10px] font-bold uppercase tracking-widest cursor-default">
      Cancelled
    </button>`;
  }

  // Already registered — show Pay Fee with payment methods
  if (isParticipant && isRegistered(event.id)) {
    const reg = getRegistration(event.id);
    return `
      <button onclick="openPaymentModal(${reg.id}, ${fee}, \`${event.title}\`)"
        class="w-full py-2.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30
               hover:border-amber-500 transition-all rounded-lg text-[10px] font-bold uppercase tracking-widest flex items-center justify-center gap-2">
        <span class="material-symbols-outlined text-sm">payments</span>
        Pay Fee — PKR ${fee.toLocaleString()}
      </button>
      ${paymentMethodsHtml}`;
  }

  if (isParticipant && status === "ongoing") {
    return `<button onclick="openRegisterModal(${event.id}, \`${event.title}\`, ${fee})"
      class="w-full py-2.5 bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-all rounded-lg
             text-[10px] font-bold uppercase tracking-widest">
      Register Now
    </button>`;
  }

  if (isParticipant && status === "upcoming") {
    return `<button onclick="openRegisterModal(${event.id}, \`${event.title}\`, ${fee})"
      class="w-full py-2.5 bg-slate-800/50 hover:bg-emerald-500/10 hover:text-emerald-400 border border-slate-700
             hover:border-emerald-500 transition-all rounded-lg text-[10px] font-bold uppercase tracking-widest">
      Register Team
    </button>`;
  }

  return `<button class="w-full py-2.5 bg-slate-900 border border-slate-800 text-slate-500 rounded-lg text-[10px] font-bold uppercase tracking-widest cursor-default">
    View Only
  </button>`;
}

// ─── Card Renderer ────────────────────────────────────────────────────────────
const gradients = [
  "from-blue-900 to-slate-900",
  "from-purple-900 to-slate-900",
  "from-emerald-900 to-slate-900",
  "from-amber-900 to-slate-900",
  "from-red-900 to-slate-900",
  "from-cyan-900 to-slate-900",
];

function renderEventCard(event, options = {}) {
  const { recommended = false, compact = false } = options;
  const status   = event.status || "upcoming";
  const fee      = parseFloat(event.registration_fee || 0);
  const venue    = event.venue_name || event.venue?.name || "TBD";
  const opacity  = getCardOpacity(status);
  const gradient = gradients[event.id % gradients.length];
  const countdown = status === "upcoming" ? getCountdown(event.start_time) : null;

  const registeredBadge = isParticipant && isRegistered(event.id)
    ? `<div class="absolute top-4 left-4 bg-emerald-500/20 border border-emerald-500/50 text-emerald-400 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest flex items-center gap-1">
        <span class="material-symbols-outlined" style="font-size:12px">check_circle</span> Registered
      </div>`
    : "";

  const recBadge = recommended
    ? `<div class="absolute top-4 left-4 bg-amber-500/20 border border-amber-500/50 text-amber-400 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest flex items-center gap-1">
        <span class="material-symbols-outlined" style="font-size:12px">auto_awesome</span> Recommended
      </div>`
    : "";

  const cardClass = recommended
    ? `recommended-card rounded-2xl overflow-hidden flex flex-col group hover:border-amber-500/50 transition-all duration-300 ${opacity}`
    : `glass-card rounded-2xl overflow-hidden flex flex-col group hover:border-blue-500/50 transition-all duration-300 ${opacity}`;

  return `
    <div class="${cardClass} fade-up">
      <div class="h-44 relative bg-gradient-to-br ${gradient} flex items-center justify-center overflow-hidden">
        <span class="material-symbols-outlined text-white/10" style="font-size:64px">event</span>
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950 to-transparent"></div>
        ${getStatusBadge(status)}
        ${isParticipant && isRegistered(event.id) ? registeredBadge : (recommended ? recBadge : "")}
        ${fee > 0
          ? `<div class="absolute bottom-4 left-4 bg-slate-900/80 backdrop-blur text-primary px-3 py-1 rounded-full text-[10px] font-bold">PKR ${fee.toLocaleString()}</div>`
          : `<div class="absolute bottom-4 left-4 bg-emerald-900/80 backdrop-blur text-emerald-400 px-3 py-1 rounded-full text-[10px] font-bold">FREE</div>`
        }
        ${countdown
          ? `<div class="absolute bottom-4 right-4 bg-blue-900/80 backdrop-blur text-blue-300 px-3 py-1 rounded-full text-[10px] font-bold countdown-pill flex items-center gap-1">
              <span class="material-symbols-outlined" style="font-size:11px">schedule</span>${countdown}
             </div>`
          : ""}
      </div>

      <div class="p-5 flex-1 flex flex-col">
        <span class="font-label-caps text-blue-500 text-[10px] uppercase mb-1">${event.category || "Tech"}</span>
        <h3 class="font-['Space_Grotesk'] text-lg font-bold mb-2 line-clamp-1">${event.title}</h3>
        <p class="text-slate-400 text-sm mb-4 line-clamp-2 flex-1">${event.description || "No description provided."}</p>

        <div class="space-y-4">
          <div class="flex items-center justify-between text-[11px] text-slate-500 uppercase tracking-wider font-bold">
            <div class="flex items-center gap-1.5">
              <span class="material-symbols-outlined" style="font-size:14px">event</span>
              ${formatDate(event.start_time)}
            </div>
            <div class="flex items-center gap-1.5">
              <span class="material-symbols-outlined" style="font-size:14px">schedule</span>
              ${formatTime(event.start_time)}
            </div>
          </div>
          <div class="flex items-center gap-1.5 text-[11px] text-slate-500 uppercase tracking-wider font-bold">
            <span class="material-symbols-outlined" style="font-size:14px">location_on</span>
            ${venue}
          </div>
          ${getActionButton(event)}
        </div>
      </div>
    </div>`;
}

// ─── Section Renderers ────────────────────────────────────────────────────────

/** Update stats in the hero banner */
function updateStats(events) {
  const total    = events.length;
  const ongoing  = events.filter(e => e.status?.toLowerCase() === "ongoing").length;
  const upcoming = events.filter(e => e.status?.toLowerCase() === "upcoming").length;
  const statTotal    = document.getElementById("stat-total");
  const statOngoing  = document.getElementById("stat-ongoing");
  const statUpcoming = document.getElementById("stat-upcoming");
  if (statTotal)    statTotal.textContent    = total;
  if (statOngoing)  statOngoing.textContent  = ongoing;
  if (statUpcoming) statUpcoming.textContent = upcoming;
}

/** Render the "Happening Now" section */
function renderOngoingSection(events) {
  const section = document.getElementById("ongoing-section");
  const grid    = document.getElementById("ongoing-grid");
  if (!section || !grid) return;

  const ongoingEvents = events.filter(e => e.status?.toLowerCase() === "ongoing");

  if (ongoingEvents.length === 0) {
    section.classList.add("hidden");
    return;
  }

  section.classList.remove("hidden");
  grid.innerHTML = ongoingEvents.map(e => renderEventCard(e)).join("");
}

/**
 * Render recommended section (participant only).
 * Recommends upcoming/ongoing events the user hasn't registered for yet.
 * Priority: ongoing first, then upcoming sorted by soonest start_time.
 */
function renderRecommendedSection(events) {
  const section = document.getElementById("recommended-section");
  const row     = document.getElementById("recommended-row");
  if (!section || !row) return;

  if (!isParticipant) {
    section.classList.add("hidden");
    return;
  }

  const unregistered = events.filter(e => {
    const s = e.status?.toLowerCase();
    return (s === "ongoing" || s === "upcoming") && !isRegistered(e.id);
  });

  // Sort: ongoing first, then by start_time ascending
  unregistered.sort((a, b) => {
    const aLive = a.status?.toLowerCase() === "ongoing" ? 0 : 1;
    const bLive = b.status?.toLowerCase() === "ongoing" ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    return new Date(a.start_time) - new Date(b.start_time);
  });

  const recommended = unregistered.slice(0, 6);

  if (recommended.length === 0) {
    section.classList.add("hidden");
    return;
  }

  section.classList.remove("hidden");
  row.innerHTML = recommended.map(e =>
    `<div class="scroll-card">${renderEventCard(e, { recommended: true })}</div>`
  ).join("");
}

/** Render the "Upcoming Events" section */
function renderUpcomingSection(events) {
  const section = document.getElementById("upcoming-section");
  const grid    = document.getElementById("upcoming-grid");
  if (!section || !grid) return;

  const upcomingEvents = events
    .filter(e => e.status?.toLowerCase() === "upcoming")
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  if (upcomingEvents.length === 0) {
    section.classList.add("hidden");
    return;
  }

  section.classList.remove("hidden");
  grid.innerHTML = upcomingEvents.map(e => renderEventCard(e)).join("");
}

/** Render the "All Events" grid (shown when filter/search active) */
function renderAllEvents(events) {
  const grid    = document.getElementById("events-grid");
  const countEl = document.getElementById("events-count");
  if (!grid) return;

  if (countEl) countEl.textContent = `${events.length} event${events.length !== 1 ? "s" : ""}`;

  if (events.length === 0) {
    grid.innerHTML = `
      <div class="col-span-full text-center py-20 text-slate-500">
        <span class="material-symbols-outlined text-5xl block mb-3 opacity-40">event_busy</span>
        <p class="font-label-caps">No events found.</p>
        ${isOrganizer ? `<p class="text-sm mt-1 opacity-60">Click + to create the first event.</p>` : ""}
      </div>`;
    return;
  }

  grid.innerHTML = events.map(e => renderEventCard(e)).join("");
}

/**
 * Master render — decides whether to show sectioned view or flat filtered list.
 * When filter is "all" and no search query → show hero sections.
 * Otherwise → collapse sections and show flat grid.
 */
function renderPage(events) {
  const isDefaultView = currentFilter === "all" && !searchQuery;

  const ongoingSection    = document.getElementById("ongoing-section");
  const recommendedSection = document.getElementById("recommended-section");
  const upcomingSection   = document.getElementById("upcoming-section");
  const allSection        = document.getElementById("all-events-section");
  const allHeader         = document.getElementById("all-events-header");

  if (isDefaultView) {
    // Sectioned view: ongoing + recommended + upcoming + all
    renderOngoingSection(events);
    renderRecommendedSection(events);
    renderUpcomingSection(events);
    // "All Events" still shows but renamed to "Completed / Full List"
    if (allHeader) {
      allHeader.querySelector("span.font-\\[\\'Space_Grotesk\\'\\]") &&
        (allHeader.querySelector("span[class*='Space_Grotesk']").textContent = "All Events");
    }
    renderAllEvents(events);
    if (allSection) allSection.classList.remove("hidden");
  } else {
    // Flat filtered view — hide the sections
    if (ongoingSection)    ongoingSection.classList.add("hidden");
    if (recommendedSection) recommendedSection.classList.add("hidden");
    if (upcomingSection)   upcomingSection.classList.add("hidden");
    if (allSection)        allSection.classList.remove("hidden");

    // Filter
    const filtered = events.filter(event => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = !q
        || event.title?.toLowerCase().includes(q)
        || event.category?.toLowerCase().includes(q)
        || event.description?.toLowerCase().includes(q);
      const matchesFilter = currentFilter === "all"
        || event.status?.toLowerCase() === currentFilter;
      return matchesSearch && matchesFilter;
    });

    renderAllEvents(filtered);
  }
}

// ─── Search & Filter ──────────────────────────────────────────────────────────
function setupSearchAndFilter() {
  const searchInput = document.getElementById("search-input");
  const filterBtns  = document.querySelectorAll(".filter-btn");

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value?.trim() || "";
      renderPage(allEvents);
    });
  }

  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => {
        b.classList.remove("bg-primary", "text-on-primary");
        b.classList.add("glass-card", "text-on-surface");
      });
      btn.classList.add("bg-primary", "text-on-primary");
      btn.classList.remove("glass-card", "text-on-surface");
      currentFilter = btn.dataset.filter || "all";
      renderPage(allEvents);
    });
  });
}

// ─── Register Modal ───────────────────────────────────────────────────────────
function openRegisterModal(eventId, eventTitle, fee) {
  const existing = document.getElementById("register-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "register-modal";
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
  modal.innerHTML = `
    <div class="glass-card rounded-xl p-8 w-full max-w-md border border-slate-700">
      <div class="flex items-center justify-between mb-6">
        <div>
          <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">Register for Event</h3>
          <p class="text-slate-400 text-sm mt-1">${eventTitle}</p>
        </div>
        <button onclick="document.getElementById('register-modal').remove()"
          class="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      ${fee > 0 ? `
        <div class="bg-primary/10 border border-primary/20 rounded-lg px-4 py-3 mb-4">
          <div class="flex items-start gap-3">
            <span class="material-symbols-outlined text-primary text-sm mt-0.5">info</span>
            <div>
              <p class="text-primary text-sm">Registration fee: <strong>PKR ${fee.toLocaleString()}</strong></p>
              <p class="text-slate-400 text-xs mt-1">Pay after registering via JazzCash, Easypaisa, or Bank Transfer.</p>
              <div class="flex flex-wrap gap-1.5 mt-2">
                <span class="pay-pill pay-jazz"><span class="material-symbols-outlined" style="font-size:11px">phone_iphone</span>JazzCash</span>
                <span class="pay-pill pay-easy"><span class="material-symbols-outlined" style="font-size:11px">phone_iphone</span>Easypaisa</span>
                <span class="pay-pill pay-bank"><span class="material-symbols-outlined" style="font-size:11px">account_balance</span>Bank Transfer</span>
              </div>
            </div>
          </div>
        </div>` : `
        <div class="bg-emerald-500/10 border border-emerald-500/20 rounded-lg px-4 py-3 mb-4 flex items-center gap-3">
          <span class="material-symbols-outlined text-emerald-400 text-sm">check_circle</span>
          <p class="text-emerald-400 text-sm">This event is <strong>free</strong> to register!</p>
        </div>`}

      <div class="space-y-4">
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">
            Team Name <span class="text-error">*</span>
          </label>
          <input id="reg-team-name" type="text" placeholder="e.g. Team Alpha"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface
                   focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"/>
        </div>
        <div id="reg-modal-error" class="hidden text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3"></div>
        <div class="flex gap-3">
          <button onclick="document.getElementById('register-modal').remove()"
            class="flex-1 py-3 border border-slate-700 text-on-surface-variant font-bold rounded-lg hover:bg-slate-800 transition-all font-label-caps">
            CANCEL
          </button>
          <button id="reg-submit-btn" onclick="submitRegistration(${eventId}, ${fee})"
            class="flex-1 py-3 bg-primary text-on-primary font-bold rounded-lg hover:bg-blue-500 transition-all flex items-center justify-center gap-2 font-label-caps">
            <span class="material-symbols-outlined text-sm">how_to_reg</span>
            REGISTER
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  setTimeout(() => document.getElementById("reg-team-name")?.focus(), 100);
}

async function submitRegistration(eventId, fee) {
  const teamName = document.getElementById("reg-team-name")?.value?.trim();
  const errorEl  = document.getElementById("reg-modal-error");

  if (!teamName) {
    errorEl.textContent = "Please enter a team name.";
    errorEl.classList.remove("hidden");
    return;
  }

  const btn = document.getElementById("reg-submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg> REGISTERING...`;

  try {
    const res = await fetch(`${BASE_URL}/api/registrations`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ event_id: eventId, team_name: teamName }),
    });

    const data = await res.json();

    // AFTER
if (!res.ok) {
  errorEl.textContent = data.message || data.error || "Registration failed. Please try again.";
      errorEl.classList.remove("hidden");
      btn.disabled = false;
      btn.innerHTML = `<span class="material-symbols-outlined text-sm">how_to_reg</span> REGISTER`;
      return;
    }

    document.getElementById("register-modal").remove();
    showToast("✓ Registered successfully!", "success");

    if (fee > 0) {
      setTimeout(() => {
        openPaymentModal(data.registration?.id || data.id, fee, "");
      }, 800);
    }

    await reloadEvents();

  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
    btn.disabled = false;
    btn.innerHTML = `<span class="material-symbols-outlined text-sm">how_to_reg</span> REGISTER`;
  }
}

// ─── Payment Modal ────────────────────────────────────────────────────────────
function openPaymentModal(registrationId, amount, eventTitle) {
  const existing = document.getElementById("payment-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "payment-modal";
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
  modal.innerHTML = `
    <div class="glass-card rounded-xl p-8 w-full max-w-md border border-slate-700">
      <div class="flex items-center justify-between mb-6">
        <div>
          <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">Record Payment</h3>
          ${eventTitle ? `<p class="text-slate-400 text-sm mt-1">${eventTitle}</p>` : ""}
        </div>
        <button onclick="document.getElementById('payment-modal').remove()"
          class="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <!-- Payment method guide -->
      <div class="bg-slate-900/60 border border-slate-800 rounded-xl p-4 mb-5 space-y-3">
        <p class="text-slate-400 text-xs uppercase tracking-widest font-bold">How to Pay</p>
        <div class="space-y-2.5">
          <div class="flex items-start gap-3">
            <span class="pay-pill pay-jazz mt-0.5"><span class="material-symbols-outlined" style="font-size:11px">phone_iphone</span>JazzCash</span>
            <p class="text-slate-400 text-xs leading-relaxed">Send to <span class="text-on-surface font-mono">0300-0000000</span> — use your name as reference. Enter the transaction ID below.</p>
          </div>
          <div class="flex items-start gap-3">
            <span class="pay-pill pay-easy mt-0.5"><span class="material-symbols-outlined" style="font-size:11px">phone_iphone</span>Easypaisa</span>
            <p class="text-slate-400 text-xs leading-relaxed">Send to <span class="text-on-surface font-mono">0300-0000000</span> — use your name as reference. Enter the transaction ID below.</p>
          </div>
          <div class="flex items-start gap-3">
            <span class="pay-pill pay-bank mt-0.5"><span class="material-symbols-outlined" style="font-size:11px">account_balance</span>Bank</span>
            <p class="text-slate-400 text-xs leading-relaxed">Transfer to <span class="text-on-surface font-mono">PK00XXXX0000000000</span> (HBL). Enter the bank reference number below.</p>
          </div>
        </div>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Amount (PKR)</label>
          <input id="pay-amount" type="number" value="${amount}"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface
                   focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"/>
        </div>
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">
            Transaction Reference <span class="text-error">*</span>
          </label>
          <input id="pay-txref" type="text" placeholder="e.g. TXN-20250601-001 or JC123456789"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface
                   focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"/>
          <p class="text-slate-600 text-xs mt-1">JazzCash/Easypaisa transaction ID or bank transfer reference (max 50 chars).</p>
        </div>
        <div id="pay-modal-error" class="hidden text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3"></div>
        <div class="flex gap-3">
          <button onclick="document.getElementById('payment-modal').remove()"
            class="flex-1 py-3 border border-slate-700 text-on-surface-variant font-bold rounded-lg hover:bg-slate-800 transition-all font-label-caps">
            CANCEL
          </button>
          <button id="pay-submit-btn" onclick="submitPayment(${registrationId})"
            class="flex-1 py-3 bg-emerald-500 text-slate-950 font-bold rounded-lg hover:bg-emerald-400 transition-all flex items-center justify-center gap-2 font-label-caps">
            <span class="material-symbols-outlined text-sm">payments</span>
            CONFIRM PAYMENT
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function submitPayment(registrationId) {
  const amount  = document.getElementById("pay-amount")?.value;
  const txRef   = document.getElementById("pay-txref")?.value?.trim();
  const errorEl = document.getElementById("pay-modal-error");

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

  const btn = document.getElementById("pay-submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg> PROCESSING...`;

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
      btn.disabled = false;
      btn.innerHTML = `<span class="material-symbols-outlined text-sm">payments</span> CONFIRM PAYMENT`;
      return;
    }

    document.getElementById("payment-modal").remove();
    showToast("✓ Payment recorded successfully!", "success");
    await reloadEvents();

  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
    btn.disabled = false;
    btn.innerHTML = `<span class="material-symbols-outlined text-sm">payments</span> CONFIRM PAYMENT`;
  }
}

// ─── Create Event Modal (organizer) ──────────────────────────────────────────
async function openCreateEventModal() {
  const venues = await fetchVenues();

  const existing = document.getElementById("event-modal");
  if (existing) existing.remove();

  const venueOptions = venues.map(v =>
    `<option value="${v.id}">${v.name} (Cap: ${v.capacity || "N/A"})</option>`
  ).join("");

  const modal = document.createElement("div");
  modal.id = "event-modal";
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto";
  modal.innerHTML = `
    <div class="glass-card rounded-xl p-8 w-full max-w-lg border border-slate-700 my-8">
      <div class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <span class="material-symbols-outlined text-primary">event_note</span>
          </div>
          <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">Create New Event</h3>
        </div>
        <button onclick="document.getElementById('event-modal').remove()"
          class="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>

      <div class="space-y-4">
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Event Title * <span class="text-slate-600 normal-case font-normal">(max 30 chars)</span></label>
          <input id="ev-title" type="text" maxlength="30" placeholder="e.g. National Speed Programming"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all"/>
        </div>
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Description <span class="text-slate-600 normal-case font-normal">(max 100 chars)</span></label>
          <textarea id="ev-desc" maxlength="100" rows="2" placeholder="Short description of the event..."
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all resize-none"></textarea>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Start Time *</label>
            <input id="ev-start" type="datetime-local"
              class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all"/>
          </div>
          <div>
            <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">End Time *</label>
            <input id="ev-end" type="datetime-local"
              class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all"/>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div>
            <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Registration Fee (PKR)</label>
            <input id="ev-fee" type="number" min="0" placeholder="0"
              class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all"/>
          </div>
          <div>
            <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Status</label>
            <select id="ev-status"
              class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all appearance-none">
              <option value="upcoming">Upcoming</option>
              <option value="ongoing">Ongoing</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>
        <div>
          <label class="text-slate-400 text-xs uppercase tracking-widest font-bold block mb-2">Venue</label>
          <select id="ev-venue"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-3 text-on-surface focus:outline-none focus:border-primary transition-all appearance-none">
            <option value="">No venue assigned</option>
            ${venueOptions}
          </select>
        </div>
        <div id="ev-modal-error" class="hidden text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3"></div>
        <div class="flex gap-3 pt-2">
          <button onclick="document.getElementById('event-modal').remove()"
            class="flex-1 py-3 border border-slate-700 text-on-surface-variant font-bold rounded-lg hover:bg-slate-800 transition-all font-label-caps">
            CANCEL
          </button>
          <button id="ev-submit-btn" onclick="submitCreateEvent()"
            class="flex-1 py-3 bg-primary text-on-primary font-bold rounded-lg hover:bg-blue-500 transition-all flex items-center justify-center gap-2 font-label-caps">
            <span class="material-symbols-outlined text-sm">add_circle</span>
            CREATE EVENT
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function submitCreateEvent() {
  const title   = document.getElementById("ev-title")?.value?.trim();
  const desc    = document.getElementById("ev-desc")?.value?.trim();
  const start   = document.getElementById("ev-start")?.value;
  const end     = document.getElementById("ev-end")?.value;
  const fee     = document.getElementById("ev-fee")?.value;
  const status  = document.getElementById("ev-status")?.value;
  const venue   = document.getElementById("ev-venue")?.value;
  const errorEl = document.getElementById("ev-modal-error");

  if (!title || !start || !end) {
    errorEl.textContent = "Title, start time and end time are required.";
    errorEl.classList.remove("hidden");
    return;
  }

  if (new Date(start) >= new Date(end)) {
    errorEl.textContent = "End time must be after start time.";
    errorEl.classList.remove("hidden");
    return;
  }

  const btn = document.getElementById("ev-submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg> CREATING...`;

  try {
    const body = { title, start_time: new Date(start).toISOString(), end_time: new Date(end).toISOString(), status };
    if (desc)  body.description      = desc;
    if (fee)   body.registration_fee = parseFloat(fee);
    if (venue) body.venue_id         = parseInt(venue);

    const res = await fetch(`${BASE_URL}/api/events`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.message || data.error || "Failed to create event.";
      errorEl.classList.remove("hidden");
      btn.disabled = false;
      btn.innerHTML = `<span class="material-symbols-outlined text-sm">add_circle</span> CREATE EVENT`;
      return;
    }

    document.getElementById("event-modal").remove();
    showToast("✓ Event created successfully!", "success");
    await reloadEvents();

  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
    btn.disabled = false;
    btn.innerHTML = `<span class="material-symbols-outlined text-sm">add_circle</span> CREATE EVENT`;
  }
}

// ─── Delete Event (admin) ─────────────────────────────────────────────────────
function toDatetimeLocal(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const offsetDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return offsetDate.toISOString().slice(0, 16);
}

async function openEditEventModal(id) {
  const event = allEvents.find(e => Number(e.id) === Number(id));
  if (!event) {
    showToast("Event not found. Refresh and try again.", "error");
    return;
  }

  if (!canManageEvent(event)) {
    showToast("You can only edit events you manage.", "error");
    return;
  }

  await openCreateEventModal();

  const modal = document.getElementById("event-modal");
  if (!modal) return;

  modal.querySelector("h3").textContent = "Edit Event";
  document.getElementById("ev-title").value = event.title || "";
  document.getElementById("ev-desc").value = event.description || "";
  document.getElementById("ev-start").value = toDatetimeLocal(event.start_time);
  document.getElementById("ev-end").value = toDatetimeLocal(event.end_time);
  document.getElementById("ev-fee").value = event.registration_fee || 0;
  document.getElementById("ev-status").value = event.status || "upcoming";
  document.getElementById("ev-venue").value = event.venue_id || "";

  const submitBtn = document.getElementById("ev-submit-btn");
  submitBtn.setAttribute("onclick", `submitUpdateEvent(${id})`);
  submitBtn.innerHTML = `<span class="material-symbols-outlined text-sm">save</span> SAVE CHANGES`;
}

async function submitUpdateEvent(id) {
  const title   = document.getElementById("ev-title")?.value?.trim();
  const desc    = document.getElementById("ev-desc")?.value?.trim();
  const start   = document.getElementById("ev-start")?.value;
  const end     = document.getElementById("ev-end")?.value;
  const fee     = document.getElementById("ev-fee")?.value;
  const status  = document.getElementById("ev-status")?.value;
  const venue   = document.getElementById("ev-venue")?.value;
  const errorEl = document.getElementById("ev-modal-error");

  if (!title || !start || !end) {
    errorEl.textContent = "Title, start time and end time are required.";
    errorEl.classList.remove("hidden");
    return;
  }

  if (new Date(start) >= new Date(end)) {
    errorEl.textContent = "End time must be after start time.";
    errorEl.classList.remove("hidden");
    return;
  }

  const btn = document.getElementById("ev-submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg> SAVING...`;

  try {
    const body = {
      title,
      description: desc || null,
      start_time: new Date(start).toISOString(),
      end_time: new Date(end).toISOString(),
      registration_fee: fee ? parseFloat(fee) : 0,
      status,
      venue_id: venue ? parseInt(venue) : null,
    };

    const res = await fetch(`${BASE_URL}/api/events/${id}`, {
      method: "PUT",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.message || data.error || "Failed to update event.";
      errorEl.classList.remove("hidden");
      btn.disabled = false;
      btn.innerHTML = `<span class="material-symbols-outlined text-sm">save</span> SAVE CHANGES`;
      return;
    }

    document.getElementById("event-modal").remove();
    sessionStorage.removeItem(CACHE_KEY);
    showToast("Event updated successfully.", "success");
    await reloadEvents();
  } catch {
    errorEl.textContent = "Cannot reach server. Check your connection.";
    errorEl.classList.remove("hidden");
    btn.disabled = false;
    btn.innerHTML = `<span class="material-symbols-outlined text-sm">save</span> SAVE CHANGES`;
  }
}

function confirmDeleteEvent(id, title) {
  const existing = document.getElementById("delete-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "delete-modal";
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
  modal.innerHTML = `
    <div class="glass-card rounded-xl p-8 w-full max-w-md border border-error/20">
      <div class="flex items-center gap-4 mb-4 text-error">
        <span class="material-symbols-outlined text-3xl">warning</span>
        <h3 class="font-['Space_Grotesk'] text-xl font-bold">Cancel Event</h3>
      </div>
      <p class="text-on-surface-variant mb-2">Cancel <span class="text-on-surface font-semibold">"${title}"</span>?</p>
      <p class="text-slate-500 text-sm mb-6">The event will be marked cancelled and completed payments will be marked refunded.</p>
      <div class="flex gap-3">
        <button onclick="document.getElementById('delete-modal').remove()"
          class="flex-1 py-3 border border-slate-700 text-on-surface-variant font-bold rounded-lg hover:bg-slate-800 transition-all font-label-caps">
          CANCEL
        </button>
        <button onclick="deleteEvent(${id})"
          class="flex-1 py-3 bg-error text-on-error font-bold rounded-lg hover:brightness-110 transition-all flex items-center justify-center gap-2 font-label-caps">
          <span class="material-symbols-outlined text-sm">delete_forever</span>
          CANCEL EVENT
        </button>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

async function deleteEvent(id) {
  try {
    const res = await fetch(`${BASE_URL}/api/events/${id}`, {
      method: "DELETE",
      headers: authHeaders,
    });

    document.getElementById("delete-modal")?.remove();

    if (!res.ok) {
      const data = await res.json();
      showToast(data.message || data.error || "Failed to cancel event.", "error");
      return;
    }

    sessionStorage.removeItem(CACHE_KEY);
    showToast("Event cancelled.", "success");
    await reloadEvents();
  } catch {
    showToast("Cannot reach server.", "error");
  }
}

// ─── View Results ─────────────────────────────────────────────────────────────
async function viewResults(eventId) {
  try {
    const res  = await fetch(`${BASE_URL}/api/reports/results/${eventId}`);
    const data = await res.json();

    const existing = document.getElementById("results-modal");
    if (existing) existing.remove();

    const leaderboard = data.leaderboard || [];
    const rows = leaderboard.map((entry, i) => `
      <tr class="border-b border-slate-800">
        <td class="px-4 py-3 text-center font-bold ${i === 0 ? "text-amber-400" : "text-slate-400"}">${entry.rank}</td>
        <td class="px-4 py-3 font-semibold">${entry.team_name}</td>
        <td class="px-4 py-3 text-slate-400">${entry.participant_name || "—"}</td>
        <td class="px-4 py-3 text-right font-mono text-primary">${entry.average_score}</td>
      </tr>`).join("");

    const modal = document.createElement("div");
    modal.id = "results-modal";
    modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
    modal.innerHTML = `
      <div class="glass-card rounded-xl p-8 w-full max-w-lg border border-slate-700">
        <div class="flex justify-between items-center mb-6">
          <div>
            <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">Results</h3>
            <p class="text-slate-400 text-sm">${data.event_title || ""}</p>
          </div>
          <button onclick="document.getElementById('results-modal').remove()"
            class="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>
        ${data.winner ? `
          <div class="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 mb-6 flex items-center gap-4">
            <span class="material-symbols-outlined text-amber-400 text-3xl">emoji_events</span>
            <div>
              <p class="text-amber-400 font-label-caps text-xs mb-1">Winner</p>
              <p class="text-on-surface font-bold text-lg">${data.winner.team_name}</p>
              <p class="text-slate-400 text-sm">Avg Score: ${data.winner.average_score}</p>
            </div>
          </div>` : ""}
        <div class="overflow-x-auto rounded-lg border border-slate-800">
          <table class="w-full text-sm">
            <thead class="bg-slate-900/50">
              <tr>
                <th class="px-4 py-3 text-center text-slate-500 font-label-caps text-xs">Rank</th>
                <th class="px-4 py-3 text-left text-slate-500 font-label-caps text-xs">Team</th>
                <th class="px-4 py-3 text-left text-slate-500 font-label-caps text-xs">Participant</th>
                <th class="px-4 py-3 text-right text-slate-500 font-label-caps text-xs">Score</th>
              </tr>
            </thead>
            <tbody>${rows || `<tr><td colspan="4" class="px-4 py-8 text-center text-slate-500">No results yet.</td></tr>`}</tbody>
          </table>
        </div>
      </div>`;
    document.body.appendChild(modal);

  } catch {
    showToast("Failed to load results.", "error");
  }
}

// ─── Reload ───────────────────────────────────────────────────────────────────
async function reloadEvents() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
    const [events, regs] = await Promise.all([fetchEvents(true), fetchMyRegistrations()]);
    allEvents       = events;
    myRegistrations = regs;
    updateStats(events);
    renderPage(events);
  } catch {
    showToast("Failed to refresh events.", "error");
  }
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function showToast(message, type = "error") {
  const existing = document.getElementById("events-toast");
  if (existing) existing.remove();

  const styles = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
    info:    "bg-blue-500/10 border-blue-500/30 text-blue-400",
  };

  const toast = document.createElement("div");
  toast.id = "events-toast";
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

function applyNavVisibility() {
  document.querySelectorAll('a[href="admin_dashboard.html"]').forEach(a => {
    if (!isAdmin) a.style.display = "none";
  });
  document.querySelectorAll('a[href="venues.html"]').forEach(a => {
    if (!isAdmin) a.style.display = "none";
  });
  document.querySelectorAll('a[href="judging.html"]').forEach(a => {
    if (!isAdmin && !isOrganizer && user.role !== "judge") a.style.display = "none";
  });
  document.querySelectorAll('a[href="participant_dashboard.html"]').forEach(a => {
    if (!isParticipant) a.style.display = "none";
  });
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  applyNavVisibility();

  // Avatar
  const avatarEl = document.getElementById("user-avatar");
  if (avatarEl) avatarEl.textContent = (user.name?.charAt(0) || "U").toUpperCase();

  // Hero banner — only for participants
  const hero = document.getElementById("hero-banner");
  if (hero && isParticipant) hero.classList.remove("hidden");

  // FAB for organizers
  const fab = document.getElementById("fab-btn");
  if (fab) {
    if (isOrganizer) {
      fab.classList.remove("hidden");
      fab.addEventListener("click", openCreateEventModal);
    } else {
      fab.classList.add("hidden");
    }
  }

  // Show skeleton cards immediately
  const grid = document.getElementById("events-grid");
  const skeletonCard = `
    <div class="glass-card rounded-2xl overflow-hidden flex flex-col animate-pulse">
      <div class="h-44 bg-slate-800/60"></div>
      <div class="p-5 space-y-3">
        <div class="h-2 bg-slate-700 rounded w-1/4"></div>
        <div class="h-4 bg-slate-700 rounded w-3/4"></div>
        <div class="h-3 bg-slate-700 rounded w-full"></div>
        <div class="h-3 bg-slate-700 rounded w-5/6"></div>
        <div class="mt-4 space-y-2">
          <div class="h-2 bg-slate-700 rounded w-1/2"></div>
          <div class="h-8 bg-slate-800 rounded-lg w-full mt-4"></div>
        </div>
      </div>
    </div>`;
  if (grid) grid.innerHTML = Array(6).fill(skeletonCard).join("");

  // Show loading status
  const countEl = document.getElementById("events-count");
  if (countEl) countEl.textContent = "Loading...";

  // Ping to wake up Railway (fire and forget)
  fetch(`${BASE_URL}/api/events`).catch(() => {});

  // Try cache first for instant render
  const cached = getCachedEvents();
  if (cached && cached.length > 0) {
    allEvents = cached;
    updateStats(cached);
    renderPage(cached);
    setupSearchAndFilter();
    if (countEl) countEl.textContent = `${cached.length} event${cached.length !== 1 ? "s" : ""}`;
  }

  try {
    // Fetch events first — this is critical
    const events = await fetchEvents();
    allEvents = events;

    if (countEl) countEl.textContent = `${events.length} event${events.length !== 1 ? "s" : ""}`;
    updateStats(events);
    renderPage(events);
    setupSearchAndFilter();

    // Fetch registrations separately — failure here won't break the page
    fetchMyRegistrations().then(regs => {
      myRegistrations = regs;
      if (regs.length > 0) renderPage(allEvents); // re-render with registration badges
    }).catch(() => {});

  } catch (err) {
    console.error("Events init error:", err);
    if (grid && !cached) {
      grid.innerHTML = `
        <div class="col-span-full text-center py-20 text-slate-500">
          <span class="material-symbols-outlined text-5xl block mb-3 opacity-40">wifi_off</span>
          <p class="font-label-caps mb-2">Could not load events</p>
          <p class="text-sm opacity-60 mb-4">Please check your connection and try again.</p>
          <button onclick="window.location.reload()" class="px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-bold">
            RETRY
          </button>
        </div>`;
    }
    showToast("Failed to load events. Please retry.", "error");
  }
}

document.addEventListener("DOMContentLoaded", init);
