window.onload = function () {

  const container = document.getElementById("container");
  const showRegister = document.getElementById("showRegister");
  const showLogin = document.getElementById("showLogin");

  if (!container || !showRegister || !showLogin) {
    console.log("❌ Missing elements - check IDs in HTML");
    return;
  }

  showRegister.addEventListener("click", () => {
    container.classList.add("active");
  });

  showLogin.addEventListener("click", () => {
    container.classList.remove("active");
  });

};

const BASE_URL = "";

// ─── Utility: show/hide a loading spinner on the submit button ───────────────
function setLoading(isLoading) {
  const btn = document.querySelector('#register-form button[type="submit"]');
  if (isLoading) {
    btn.disabled = true;
    btn.innerHTML = `
      <svg class="animate-spin h-5 w-5 text-slate-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      CREATING ACCOUNT...`;
  } else {
    btn.disabled = false;
    btn.innerHTML = `CREATE ACCOUNT
      <svg class="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
        <path clip-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" fill-rule="evenodd"></path>
      </svg>`;
  }
}

// ─── Utility: show a toast message ───────────────────────────────────────────
function showToast(message, type = "error") {
  // Remove any existing toast
  const existing = document.getElementById("toast");
  if (existing) existing.remove();

  const colors = {
    error:   "bg-red-500/10 border-red-500/30 text-red-400",
    success: "bg-green-500/10 border-green-500/30 text-green-400",
  };

  const icons = {
    error:   `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>`,
    success: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>`,
  };

  const toast = document.createElement("div");
  toast.id = "toast";
  toast.className = `flex items-center gap-3 border rounded-xl px-4 py-3 text-sm font-medium mt-4 ${colors[type]}`;
  toast.innerHTML = `
    <svg class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">${icons[type]}</svg>
    <span>${message}</span>`;

  // Insert it just above the submit button
  const form = document.getElementById("register-form");
  const submitBtn = form.querySelector('button[type="submit"]');
  form.insertBefore(toast, submitBtn);

  // Auto-remove after 5 seconds
  setTimeout(() => toast.remove(), 5000);
}

// ─── Main signup handler ──────────────────────────────────────────────────────
async function handleSignup(e) {
  e.preventDefault();

  const name     = document.getElementById("reg-name").value.trim();
  const email    = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const role     = document.getElementById("reg-role").value;

  // ── Client-side validation ──
  if (!name || !email || !password || !role) {
    showToast("Please fill in all fields.");
    return;
  }
  if (password.length < 6) {
    showToast("Password must be at least 6 characters.");
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(`${BASE_URL}/api/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, role }),
    });

    const data = await response.json();

    if (!response.ok) {
      // Backend error (e.g. email already exists)
      showToast(data.message || "Registration failed. Please try again.", "error");
      return;
    }

    // ── Success ──
    showToast("Account created successfully! Redirecting…", "success");

    // Save token if backend returns one
    if (data.token) {
  localStorage.setItem("token", data.token);
  if (data.user) {
    localStorage.setItem("user", JSON.stringify(data.user));
  }
}

    // Redirect to login after 1.5s
    setTimeout(() => {
      window.location.href = "login.html";
    }, 1500);

  } catch (error) {
    // Network / CORS error
    console.error("Signup error:", error);
    showToast("Cannot reach the server. Check your connection.", "error");
  } finally {
    setLoading(false);
  }
}

// ─── Password visibility toggle ──────────────────────────────────────────────
function togglePassword() {
  const input = document.getElementById("reg-password");
  input.type = input.type === "password" ? "text" : "password";
}

// ─── Attach event listeners ───────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("register-form").addEventListener("submit", handleSignup);

  // Wire up the eye icon button
  const eyeBtn = document.querySelector('#register-form button[type="button"]');
  if (eyeBtn) eyeBtn.addEventListener("click", togglePassword);
});