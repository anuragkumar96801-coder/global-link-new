
let supabaseClient = null;
let currentUser = null;
let mode = "signup";

const $ = (id) => document.getElementById(id);

function message(id, text, type = "") {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.className = `form-message ${type}`.trim();
}

function openModal(nextMode = "signup") {
  const modal = $("authModal");
  if (!modal) return;
  setMode(nextMode);
  modal.hidden = false;
  document.body.classList.add("modal-open");
}

function closeModal() {
  const modal = $("authModal");
  if (modal) modal.hidden = true;
  document.body.classList.remove("modal-open");
}

function setMode(nextMode) {
  mode = nextMode;
  $("signupFields").hidden = mode === "signin";
  $("signupTab").classList.toggle("active", mode === "signup");
  $("signinTab").classList.toggle("active", mode === "signin");
  $("authHeading").textContent =
    mode === "signup" ? "Create your free company account" : "Log in to GLOBAL LINK";
  $("authSubmit").textContent =
    mode === "signup" ? "Create free account" : "Log in";

  $("authForm").elements.company_name.required = mode === "signup";
  $("authForm").elements.country.required = mode === "signup";
  $("authForm").elements.password.autocomplete =
    mode === "signup" ? "new-password" : "current-password";

  message("authMessage", "");
}

function updateAuthButtons() {
  const login = $("loginOpen");
  const join = $("joinOpen");

  if (currentUser) {
    login.textContent = "Log out";
    join.textContent = "My account";
  } else {
    login.textContent = "Log in";
    join.textContent = "Join free";
  }
}

async function logout() {
  if (!supabaseClient) return;
  const { error } = await supabaseClient.auth.signOut();
  if (error) return alert(error.message);

  currentUser = null;
  updateAuthButtons();
  message("postMessage", "You have logged out.");
}

async function loadPosts() {
  if (!supabaseClient) return;

  const posts = $("posts");
  posts.innerHTML = '<div class="empty">Loading requirements...</div>';

  let query = supabaseClient
    .from("requirements")
    .select("id,company_name,country,industry,title,description,created_at")
    .order("created_at", { ascending: false })
    .limit(60);

  const industry = $("industryFilter").value;
  const country = $("countryFilter").value;

  if (industry) query = query.eq("industry", industry);
  if (country) query = query.eq("country", country);

  const { data, error } = await query;

  if (error) {
    console.error(error);
    posts.innerHTML = '<div class="empty">Could not load business requirements.</div>';
    return;
  }

  if (!data || !data.length) {
    posts.innerHTML = '<div class="empty">No business requirements yet.</div>';
    return;
  }

  posts.innerHTML = data.map(post => `
    <article class="post-card">
      <div class="meta">${escapeHtml(post.country)} · ${escapeHtml(post.industry)}</div>
      <h3>${escapeHtml(post.title)}</h3>
      <p>${escapeHtml(post.description)}</p>
      <p class="small"><b>${escapeHtml(post.company_name)}</b></p>
    </article>
  `).join("");
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function handleAuth(event) {
  event.preventDefault();

  if (!supabaseClient) {
    message("authMessage", "Database connection is not ready.", "error");
    return;
  }

  const form = $("authForm");
  const values = Object.fromEntries(new FormData(form).entries());
  const button = $("authSubmit");

  button.disabled = true;
  message("authMessage", "Please wait...");

  try {
    if (mode === "signup") {
      const { data, error } = await supabaseClient.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: {
          emailRedirectTo: window.location.origin
        }
      });

      if (error) throw error;

      if (data.session && data.user) {
        const { error: profileError } = await supabaseClient
          .from("companies")
          .insert({
            user_id: data.user.id,
            company_name: values.company_name.trim(),
            country: values.country,
            industry: values.industry || null,
            website: values.website || null,
            description: values.description || null
          });

        if (profileError) throw profileError;

        currentUser = data.user;
        updateAuthButtons();
        message("authMessage", "Your account is ready!", "success");
        await loadPosts();
        setTimeout(closeModal, 1200);
      } else {
        message(
          "authMessage",
          "Please check your email and confirm your account. Then log in.",
          "success"
        );
      }
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password
      });

      if (error) throw error;

      currentUser = data.user;
      updateAuthButtons();
      message("authMessage", "Login successful!", "success");
      setTimeout(closeModal, 900);
    }
  } catch (error) {
    console.error(error);
    message("authMessage", error.message || "Something went wrong.", "error");
  } finally {
    button.disabled = false;
  }
}

async function handlePost(event) {
  event.preventDefault();

  if (!supabaseClient) {
    message("postMessage", "Database is not connected.", "error");
    return;
  }

  const { data } = await supabaseClient.auth.getSession();
  const user = data.session?.user;

  if (!user) {
    openModal("signup");
    message("authMessage", "Please register or log in first.");
    return;
  }

  const form = $("requirementForm");
  const values = Object.fromEntries(new FormData(form).entries());

  const { data: company, error: companyError } = await supabaseClient
    .from("companies")
    .select("company_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (companyError || !company) {
    message("postMessage", companyError?.message || "Company profile not found.", "error");
    return;
  }

  const { error } = await supabaseClient.from("requirements").insert({
    user_id: user.id,
    company_name: company.company_name,
    country: values.country,
    industry: values.industry,
    title: values.title.trim(),
    description: values.description.trim()
  });

  if (error) {
    message("postMessage", error.message, "error");
    return;
  }

  form.reset();
  message("postMessage", "Requirement published successfully!", "success");
  await loadPosts();
}

async function init() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) throw new Error("Server configuration unavailable.");

    const config = await response.json();

    if (!config.supabaseUrl || !config.supabaseKey || !window.supabase) {
      throw new Error("Supabase configuration missing.");
    }

    supabaseClient = window.supabase.createClient(
      config.supabaseUrl,
      config.supabaseKey
    );

    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;

    currentUser = data.session?.user || null;
    updateAuthButtons();

    await loadPosts();

    supabaseClient.auth.onAuthStateChange((_event, session) => {
      currentUser = session?.user || null;
      updateAuthButtons();
    });

  } catch (error) {
    console.error("GLOBAL LINK initialization error:", error);
    message("postMessage", error.message, "error");
    $("posts").innerHTML =
      '<div class="empty">Connection error. Please try again.</div>';
  }
}

document.addEventListener("DOMContentLoaded", () => {
  $("loginOpen").addEventListener("click", () => {
    if (currentUser) logout();
    else openModal("signin");
  });

  $("joinOpen").addEventListener("click", () => {
    openModal(currentUser ? "signin" : "signup");
  });

  $("joinOpen2").addEventListener("click", () => {
    openModal(currentUser ? "signin" : "signup");
  });

  $("modalClose").addEventListener("click", closeModal);
  $("signupTab").addEventListener("click", () => setMode("signup"));
  $("signinTab").addEventListener("click", () => setMode("signin"));

  $("authForm").addEventListener("submit", handleAuth);
  $("requirementForm").addEventListener("submit", handlePost);

  $("refreshPosts").addEventListener("click", loadPosts);
  $("industryFilter").addEventListener("change", loadPosts);
  $("countryFilter").addEventListener("change", loadPosts);

  $("authModal").addEventListener("click", event => {
    if (event.target.id === "authModal") closeModal();
  });

  init();
});
