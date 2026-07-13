const BASE_URL = "";

// ─── Utility: loading state on the submit button ─────────────────────────────
function setLoading(isLoading) {
  const btn = document.querySelector('#login-form button[type="submit"]');
  if (isLoading) {
    btn.disabled = true;
    btn.innerHTML = `
      <svg class="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      AUTHORIZING...`;
  } else {
    btn.disabled = false;
    btn.innerHTML = `
      <span>AUTHORIZE ACCESS</span>
      <span class="material-symbols-outlined group-hover:translate-x-1 transition-transform">arrow_forward</span>`;
  }
}

// ─── Utility: inline toast above the submit button ───────────────────────────
function showToast(message, type = "error") {
  const existing = document.getElementById("login-toast");
  if (existing) existing.remove();

  const styles = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
  };
  const icons = {
    error:   `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>`,
    success: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>`,
  };

  const toast = document.createElement("div");
  toast.id = "login-toast";
  toast.className = `flex items-center gap-3 border rounded-lg px-4 py-3 text-sm font-medium ${styles[type]}`;
  toast.innerHTML = `
    <svg class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">${icons[type]}</svg>
    <span>${message}</span>`;

  const btn = document.querySelector('#login-form button[type="submit"]');
  btn.parentNode.insertBefore(toast, btn);
  setTimeout(() => toast.remove(), 5000);
}

// ─── Redirect based on role ───────────────────────────────────────────────────
function redirectByRole(role) {
  const routes = {
    admin:       "admin_dashboard.html",
    organizer:   "events.html",
    participant: "participant_dashboard.html",
    judge:       "judging.html",
    sponsor:     "events.html",
};
  // Fallback to a generic dashboard if role page doesn't exist yet
  window.location.href = routes[role] || "dashboard.html";
}

// ─── Main login handler ───────────────────────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();

  const email    = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const remember = document.getElementById("remember").checked;

  // ── Client-side validation ──
  if (!email || !password) {
    showToast("Please enter your email and password.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(`${BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      showToast(data.message || "Invalid credentials. Please try again.", "error");
      return;
    }

    // ── Success: save token + user info ──
    const storage = remember ? localStorage : sessionStorage;
    storage.setItem("token", data.token);
    storage.setItem("user", JSON.stringify(data.user));

    showToast(`Welcome back, ${data.user.name}! Redirecting…`, "success");

    setTimeout(() => redirectByRole(data.user.role), 1500);

  } catch (error) {
    console.error("Login error:", error);
    showToast("Cannot reach the server. Check your connection.", "error");
  } finally {
    setLoading(false);
  }
}

// ─── Password visibility toggle ───────────────────────────────────────────────
function togglePassword() {
  const input = document.getElementById("login-password");
  const btn   = document.querySelector('#login-form button[type="button"]');
  if (input.type === "password") {
    input.type = "text";
    btn.textContent = "visibility_off";
  } else {
    input.type = "password";
    btn.textContent = "visibility";
  }
}

// ─── Attach listeners ─────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("login-form").addEventListener("submit", handleLogin);

  const eyeBtn = document.querySelector('#login-form button[type="button"]');
  if (eyeBtn) eyeBtn.addEventListener("click", togglePassword);
});
