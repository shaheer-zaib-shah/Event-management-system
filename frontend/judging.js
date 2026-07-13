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

const isAdmin     = user.role === "admin";
const isOrganizer = user.role === "organizer";
const isJudge     = user.role === "judge";

// ─── State ────────────────────────────────────────────────────────────────────
let allEvents = [];
let allJudges = [];

// ─── API ──────────────────────────────────────────────────────────────────────
async function fetchEvents() {
  const url = isJudge ? `${BASE_URL}/api/judges/events` : `${BASE_URL}/api/events`;
  const options = isJudge ? { headers: authHeaders } : {};
  const res = await fetch(url, options);
  if (!res.ok) throw new Error("Failed to fetch events");
  return res.json();
}

async function fetchJudges() {
  if (!isAdmin) return [];
  try {
    const res = await fetch(`${BASE_URL}/api/users?role=judge`, { headers: authHeaders });
    if (!res.ok) return [];
    return await res.json();
  } catch { return []; }
}

async function fetchLeaderboard(eventId) {
  try {
    const res = await fetch(`${BASE_URL}/api/judges/scores/${eventId}`, { headers: authHeaders });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}

// ─── THE KEY FIX: fetch registrations properly ────────────────────────────────
// Uses GET /api/registrations/event/:eventId (Admin/Organizer/Judge)
// Falls back to reports endpoint if that fails
async function fetchRegistrations(eventId) {
  try {
    // Primary: registrations endpoint
    const res = await fetch(`${BASE_URL}/api/registrations/event/${eventId}`, {
      headers: authHeaders,
    });

    if (res.ok) {
      const data = await res.json();
      // Normalize — backend may return array or { registrations: [] }
      const list = Array.isArray(data) ? data : (data.registrations || data.data || []);
      console.log("✅ Registrations loaded:", list);
      return list;
    }

    console.warn("registrations/event/:id failed, trying reports...");

    // Fallback: reports/participants endpoint (Admin/Organizer)
    const res2 = await fetch(`${BASE_URL}/api/reports/participants/${eventId}`, {
      headers: authHeaders,
    });

    if (res2.ok) {
      const data2 = await res2.json();
      const list2 = data2.participants || data2 || [];
      console.log("✅ Registrations via reports:", list2);
      return list2;
    }

    console.error("Both registration endpoints failed");
    return [];

  } catch (err) {
    console.error("fetchRegistrations error:", err);
    return [];
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function showToast(message, type = "error") {
  const existing = document.getElementById("judging-toast");
  if (existing) existing.remove();

  const styles = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
    info:    "bg-blue-500/10 border-blue-500/30 text-blue-400",
  };

  const toast = document.createElement("div");
  toast.id = "judging-toast";
  toast.className = `fixed top-20 right-6 flex items-center gap-3 border rounded-lg px-4 py-3 text-sm font-medium z-[70] shadow-lg backdrop-blur-sm ${styles[type]}`;
  toast.innerHTML = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 5000);
}

function showFormError(id, message) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.classList.remove("hidden");
}

function hideFormError(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add("hidden");
}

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
  document.querySelectorAll('a[href="participant_dashboard.html"]').forEach(a => {
    if (user.role !== "participant") a.style.display = "none";
  });
}

// ─── Populate event dropdowns ─────────────────────────────────────────────────
function populateEventDropdowns() {
  const assignSelect  = document.getElementById("assign-event-select");
  const scoreSelect   = document.getElementById("score-event-select");
  const leaderSelect  = document.getElementById("leaderboard-event-select");

  const activeEvents = allEvents.filter(e =>
    e.status?.toLowerCase() === "ongoing" || e.status?.toLowerCase() === "upcoming"
  );

  const activeOptions = activeEvents.length
    ? activeEvents.map(e => `<option value="${e.id}">${e.title}</option>`).join("")
    : `<option value="">No active events</option>`;

  const allOptions = allEvents.length
    ? allEvents.map(e => `<option value="${e.id}">${e.title}</option>`).join("")
    : `<option value="">No events</option>`;

  if (assignSelect) assignSelect.innerHTML = activeOptions;
  if (scoreSelect)  scoreSelect.innerHTML  = activeOptions;
  if (leaderSelect) leaderSelect.innerHTML = `<option value="">Select an event...</option>` + allOptions;
}

// ─── Populate judge dropdown ──────────────────────────────────────────────────
function populateJudgeDropdown() {
  const select = document.getElementById("assign-judge-select");
  if (!select) return;

  if (allJudges.length > 0) {
    select.innerHTML = allJudges.map(j =>
      `<option value="${j.id}">${j.name} (${j.email || ""})</option>`
    ).join("");
    return;
  }

  // /api/users not available — show manual User ID input instead
  const wrapper = select.parentElement;
  wrapper.innerHTML = `
    <label class="font-label-caps text-slate-400">Judge User ID</label>
    <input id="assign-judge-select" type="number" min="1" placeholder="Enter judge's user ID (e.g. 5)"
      class="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-on-surface
             focus:border-emerald-500 outline-none transition-all"/>
    <p class="text-slate-600 text-xs mt-1">The judge can find their ID in their profile or browser console after login.</p>`;
}

// ─── Load registrations into score team dropdown ──────────────────────────────
async function onScoreEventChange() {
  const eventId   = document.getElementById("score-event-select")?.value;
  const regSelect = document.getElementById("score-registration-select");
  if (!eventId || !regSelect) return;

  regSelect.innerHTML = `<option>Loading teams...</option>`;

  const regs = await fetchRegistrations(eventId);
  console.log("Registrations for scoring:", regs);

  if (!regs || regs.length === 0) {
    regSelect.innerHTML = `<option value="">No registered teams found</option>`;
    showToast("No teams registered for this event yet, or you may not be assigned to it.", "info");
    return;
  }

  // ── THE FIX: robustly extract registration_id from whatever shape the API returns ──
  regSelect.innerHTML = regs.map(r => {
    // Try every possible field name the backend might use
    const regId = r.registration_id ?? r.id ?? r.registrationId ?? "";
    const teamName = r.team_name ?? r.teamName ?? `Registration #${regId}`;
    const participantName = r.participant_name ?? r.name ?? r.participant ?? "";

    // Warn if we couldn't find an id
    if (!regId) {
      console.warn("⚠️ Could not find registration_id in:", r);
    }

    return `<option value="${regId}">${teamName}${participantName ? ` — ${participantName}` : ""}</option>`;
  }).join("");
}

// ─── Assign Judge (admin only) ────────────────────────────────────────────────
async function handleAssignJudge(e) {
  e.preventDefault();
  hideFormError("assign-error");

  const eventId = document.getElementById("assign-event-select")?.value;
  const judgeId = document.getElementById("assign-judge-select")?.value;

  if (!eventId || !judgeId) {
    showFormError("assign-error", "Please select both an event and a judge.");
    return;
  }

  const btn = document.getElementById("assign-submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin h-4 w-4 inline mr-2" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>ASSIGNING...`;

  try {
    const res = await fetch(`${BASE_URL}/api/judges/assign`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        user_id:  parseInt(judgeId),
        event_id: parseInt(eventId),
      }),
    });

    const data = await res.json();
    console.log("Assign response:", data);

    if (!res.ok) {
      showFormError("assign-error", data.message || data.error || `Assignment failed (${res.status}).`);
      return;
    }

    showToast("✓ Judge assigned successfully!", "success");
    e.target.reset();
    await reloadLeaderboard();

  } catch (err) {
    console.error("Assign error:", err);
    showFormError("assign-error", "Cannot reach server. Check your connection.");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `CONFIRM ASSIGNMENT`;
  }
}

// ─── Submit Score (judge only) ────────────────────────────────────────────────
async function handleSubmitScore(e) {
  e.preventDefault();
  hideFormError("score-error");

  const registrationId = document.getElementById("score-registration-select")?.value;
  const score          = document.getElementById("score-input")?.value;
  const remarks        = document.getElementById("score-remarks")?.value?.trim();

  // ── Validate ──
  if (!registrationId || registrationId === "" || registrationId === "undefined") {
    showFormError("score-error", "Please select a team. If no teams appear, make sure you are assigned to this event by an admin.");
    return;
  }

  if (score === "" || score === null || score === undefined) {
    showFormError("score-error", "Please enter a score between 0 and 100.");
    return;
  }

  const scoreNum = parseInt(score);
  if (isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100) {
    showFormError("score-error", "Score must be a number between 0 and 100.");
    return;
  }

  const btn = document.getElementById("score-submit-btn");
  btn.disabled = true;
  btn.innerHTML = `<svg class="animate-spin h-4 w-4 inline mr-2" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path></svg>SUBMITTING...`;

  try {
    const body = {
      registration_id: parseInt(registrationId),
      score:           scoreNum,
    };
    if (remarks) body.remarks = remarks;

    console.log("Submitting score:", body); // debug — check console

    const res = await fetch(`${BASE_URL}/api/judges/score`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify(body),
    });

    const data = await res.json();
    console.log("Score response:", res.status, data); // debug — check console

    if (!res.ok) {
      // Show exact backend error message
      const msg = data.message || data.error || `Submission failed (${res.status}).`;

      // Friendly messages for common errors
      if (res.status === 403) {
        showFormError("score-error", "Access denied. You may not be assigned to this event. Ask an admin to assign you first.");
      } else if (res.status === 401) {
        showFormError("score-error", "Session expired. Please log in again.");
        setTimeout(() => { localStorage.clear(); window.location.href = "login.html"; }, 2000);
      } else if (res.status === 409) {
        showFormError("score-error", "You have already scored this team. Duplicate scores are not allowed.");
      } else {
        showFormError("score-error", msg);
      }
      return;
    }

    showToast("✓ Score submitted successfully!", "success");
    e.target.reset();

    // Refresh leaderboard
    const eventId = document.getElementById("score-event-select")?.value;
    if (eventId) {
      await loadLeaderboard(eventId);
      await updateScoringProgress();
    }

  } catch (err) {
    console.error("Score submission error:", err);
    showFormError("score-error", "Cannot reach server. Check your connection.");
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<span class="material-symbols-outlined text-sm">scoreboard</span> SUBMIT SCORE`;
  }
}

// ─── Leaderboard ──────────────────────────────────────────────────────────────
async function loadLeaderboard(eventId) {
  const tbody      = document.getElementById("leaderboard-tbody");
  const totalEl    = document.getElementById("leaderboard-total");
  const eventTitle = document.getElementById("leaderboard-event-title");
  if (!tbody) return;

  tbody.innerHTML = `
    <tr>
      <td colspan="6" class="px-6 py-10 text-center text-slate-500">
        <div class="flex items-center justify-center gap-3">
          <svg class="animate-spin h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
          </svg>
          Loading leaderboard...
        </div>
      </td>
    </tr>`;

  const data = await fetchLeaderboard(eventId);

  if (!data || !data.results || data.results.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="px-6 py-12 text-center text-slate-500">
          <span class="material-symbols-outlined text-4xl block mb-2 opacity-40">leaderboard</span>
          No scores submitted yet for this event.
        </td>
      </tr>`;
    if (totalEl) totalEl.textContent = "0 entries";
    return;
  }

  const event = allEvents.find(e => String(e.id) === String(eventId));
  if (eventTitle) eventTitle.textContent = event?.title || "";
  if (totalEl) totalEl.textContent = `${data.total_entries} entries`;

  tbody.innerHTML = data.results.map((entry, i) => {
    const rank     = i + 1;
    const isFirst  = rank === 1;
    const isSecond = rank === 2;
    const isThird  = rank === 3;

    const rankClass = isFirst  ? "bg-amber-500/20 border border-amber-500/40 text-amber-400"
                    : isSecond ? "bg-slate-700/50 border border-slate-600 text-slate-300"
                    : isThird  ? "bg-orange-900/30 border border-orange-700/40 text-orange-400"
                    : "bg-slate-800/30 border border-slate-700/30 text-slate-500";

    const scoreColor = isFirst  ? "text-amber-400"
                     : isSecond ? "text-primary"
                     : isThird  ? "text-orange-400"
                     : "text-slate-300";

    const totalJudges = parseInt(entry.total_judges || 0);

    const statusBadge = totalJudges > 0
      ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/20 uppercase">Scored</span>`
      : `<span class="px-2 py-0.5 rounded-full bg-slate-700/30 text-slate-400 text-[10px] font-bold border border-slate-700 uppercase">Pending</span>`;

    const scoresStr = JSON.stringify(entry.individual_scores || []).replace(/"/g, "&quot;");

    return `
      <tr class="hover:bg-slate-800/20 transition-colors">
        <td class="px-6 py-5">
          <div class="w-8 h-8 rounded-full ${rankClass} flex items-center justify-center font-bold text-sm">
            ${isFirst ? "🥇" : isSecond ? "🥈" : isThird ? "🥉" : rank}
          </div>
        </td>
        <td class="px-6 py-5">
          <p class="font-medium text-on-surface">${entry.team_name}</p>
          <p class="text-xs text-slate-500">${entry.participant_name || "—"}</p>
        </td>
        <td class="px-6 py-5">
          <div class="text-xs text-slate-400">${event?.category || event?.title || "—"}</div>
        </td>
        <td class="px-6 py-5">
          <span class="text-2xl font-bold font-['Space_Grotesk'] ${scoreColor}">${parseFloat(entry.average_score).toFixed(1)}</span>
          <span class="text-slate-600 text-xs ml-1">avg</span>
        </td>
        <td class="px-6 py-5">
          ${statusBadge}
          <div class="text-[10px] text-slate-600 mt-1">${totalJudges} judge${totalJudges !== 1 ? "s" : ""}</div>
        </td>
        <td class="px-6 py-5">
          <button onclick="viewScoreSheet('${entry.team_name}', JSON.parse(this.dataset.scores))"
            data-scores="${scoresStr}"
            class="text-primary hover:underline font-label-caps text-[11px]">
            VIEW SHEET
          </button>
        </td>
      </tr>`;
  }).join("");
}

async function reloadLeaderboard() {
  const eventId = document.getElementById("leaderboard-event-select")?.value;
  if (eventId) await loadLeaderboard(eventId);
}

// ─── Score sheet modal ────────────────────────────────────────────────────────
function viewScoreSheet(teamName, scores) {
  const existing = document.getElementById("scoresheet-modal");
  if (existing) existing.remove();

  const rows = (scores || []).map(s => `
    <tr class="border-b border-slate-800">
      <td class="px-4 py-3 text-slate-300">${s.judge || "—"}</td>
      <td class="px-4 py-3 text-right font-mono text-primary font-bold">${s.score}</td>
      <td class="px-4 py-3 text-slate-500 text-sm">${s.remarks || "—"}</td>
    </tr>`).join("") || `<tr><td colspan="3" class="px-4 py-6 text-center text-slate-500">No scores yet.</td></tr>`;

  const modal = document.createElement("div");
  modal.id = "scoresheet-modal";
  modal.className = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4";
  modal.innerHTML = `
    <div class="glass-panel rounded-xl p-8 w-full max-w-lg border border-slate-700">
      <div class="flex justify-between items-center mb-6">
        <div>
          <h3 class="font-['Space_Grotesk'] text-on-surface text-xl font-bold">Score Sheet</h3>
          <p class="text-slate-400 text-sm mt-1">${teamName}</p>
        </div>
        <button onclick="document.getElementById('scoresheet-modal').remove()"
          class="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
      <div class="overflow-x-auto rounded-lg border border-slate-800">
        <table class="w-full text-sm">
          <thead class="bg-slate-900/50">
            <tr>
              <th class="px-4 py-3 text-left text-slate-500 font-label-caps text-xs">Judge</th>
              <th class="px-4 py-3 text-right text-slate-500 font-label-caps text-xs">Score</th>
              <th class="px-4 py-3 text-left text-slate-500 font-label-caps text-xs">Remarks</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>`;
  document.body.appendChild(modal);
}

// ─── Scoring progress bars ────────────────────────────────────────────────────
async function updateScoringProgress() {
  const container = document.getElementById("scoring-progress-container");
  if (!container) return;

  const activeEvents = allEvents.filter(e =>
    e.status?.toLowerCase() === "ongoing" || e.status?.toLowerCase() === "upcoming"
  ).slice(0, 4);

  if (activeEvents.length === 0) {
    container.innerHTML = `<p class="text-slate-500 text-sm text-center py-4">No active events.</p>`;
    return;
  }

  const leaderboards = await Promise.all(activeEvents.map(e => fetchLeaderboard(e.id)));

  container.innerHTML = activeEvents.map((event, i) => {
    const lb      = leaderboards[i];
    const total   = lb?.total_entries || 0;
    const scored  = lb?.results?.filter(r => parseInt(r.total_judges) > 0).length || 0;
    const percent = total > 0 ? Math.round((scored / total) * 100) : 0;

    const barColor  = percent === 100 ? "bg-emerald-500" : percent > 50 ? "bg-primary" : percent > 0 ? "bg-amber-500" : "bg-slate-700";
    const textColor = percent === 100 ? "text-emerald-500" : percent > 50 ? "text-primary" : percent > 0 ? "text-amber-500" : "text-slate-500";

    return `
      <div class="space-y-1">
        <div class="flex justify-between font-label-caps text-xs">
          <span class="text-slate-400 truncate max-w-[160px]">${event.title.toUpperCase()}</span>
          <span class="${textColor}">${percent}%</span>
        </div>
        <div class="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
          <div class="${barColor} h-full rounded-full transition-all duration-500" style="width: ${percent}%"></div>
        </div>
        <div class="text-[10px] text-slate-600">${scored}/${total} teams scored</div>
      </div>`;
  }).join("");
}

// ─── Role-based UI ────────────────────────────────────────────────────────────
function applyRoleVisibility() {
  applyNavVisibility();

  if (!isAdmin && !isOrganizer && !isJudge) {
    document.body.innerHTML = `
      <main class="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div class="max-w-md text-center">
          <h1 class="font-['Space_Grotesk'] text-2xl font-bold mb-2">Access Denied</h1>
          <p class="text-slate-400 mb-6">Your role cannot access judging.</p>
          <button onclick="window.location.href='events.html'" class="px-4 py-2 bg-primary text-on-primary rounded-lg font-bold">GO TO EVENTS</button>
        </div>
      </main>`;
    return;
  }

  // Assign judges — admin only
  const assignSection = document.getElementById("assign-section");
  if (assignSection) assignSection.style.display = isAdmin ? "" : "none";

  // Score submission — judge only
  const scoreSection = document.getElementById("score-section");
  if (scoreSection) scoreSection.style.display = isJudge ? "" : "none";

  // Avatar
  const avatarEl = document.getElementById("user-avatar");
  if (avatarEl) avatarEl.textContent = (user.name?.charAt(0) || "U").toUpperCase();
}

// ─── Init ─────────────────────────────────────────────────────────────────────
async function init() {
  applyRoleVisibility();
  if (!isAdmin && !isOrganizer && !isJudge) return;

  try {
    const [events, judges] = await Promise.all([fetchEvents(), fetchJudges()]);
    allEvents = events;
    allJudges = judges;

    populateEventDropdowns();
    populateJudgeDropdown();
    await updateScoringProgress();

  } catch (err) {
    console.error("Judging init error:", err);
    showToast("Failed to load judging data. Please refresh.", "error");
  }

  // Form listeners
  document.getElementById("assign-form")?.addEventListener("submit", handleAssignJudge);
  document.getElementById("score-form")?.addEventListener("submit", handleSubmitScore);
  document.getElementById("score-event-select")?.addEventListener("change", onScoreEventChange);
  document.getElementById("leaderboard-event-select")?.addEventListener("change", e => {
    if (e.target.value) loadLeaderboard(e.target.value);
  });
}

document.addEventListener("DOMContentLoaded", init);
