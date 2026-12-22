let supabase = null;
let currentUser = null;
let mode = "signup";

const $ = (id) => document.getElementById(id);
const setMessage = (el, message, type = "") => {
  el.textContent = message;
  el.className = `form-message ${type}`.trim();
};

async function init() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    const config = await response.json();
    if (!config.supabaseUrl || !config.supabaseKey || !window.supabase) {
      throw new Error("Supabase configuration is missing on the server.");
    }
    supabase = window.supabase.createClient(config.supabaseUrl, config.supabaseKey);
    const { data } = await supabase.auth.getSession();
    currentUser = data.session?.user || null;
    updateAuthButtons();
    await loadPosts();
    supabase.auth.onAuthStateChange((_event, session) => {
      currentUser = session?.user || null;
      updateAuthButtons();
    });
  } catch (error) {
    console.error(error);
    $("posts").innerHTML = '<div class="empty">The platform is starting or its database connection is not configured yet. Please try again shortly.</div>';
    setMessage($("postMessage"), "Database connection is not ready. Check Render environment variables.", "error");
  }
}

function updateAuthButtons() {
  const login = $("loginOpen");
  const join = $("joinOpen");
  if (currentUser) {
    login.textContent = "Log out";
    login.onclick = async () => {
      await supabase.auth.signOut();
      currentUser = null;
      updateAuthButtons();
      setMessage($("postMessage"), "You have logged out.");
    };
    join.textContent = "My account";
    join.onclick = () => openModal("signin");
    $("postMessage").textContent = "You are signed in. You can publish a business requirement.";
  } else {
    login.textContent = "Log in";
    login.onclick = () => openModal("signin");
    join.textContent = "Join free";
    join.onclick = () => openModal("signup");
    $("postMessage").textContent = "You must create an account and log in before posting.";
  }
}

function openModal(nextMode) {
  setMode(nextMode);
  $("authModal").hidden = false;
}
function closeModal() { $("authModal").hidden = true; }
function setMode(nextMode) {
  mode = nextMode;
  $("signupFields").hidden = mode === "signin";
  $("signupTab").classList.toggle("active", mode === "signup");
  $("signinTab").classList.toggle("active", mode === "signin");
  $("authHeading").textContent = mode === "signup" ? "Create your free company account" : "Log in to GLOBAL LINK";
  $("authSubmit").textContent = mode === "signup" ? "Create free account" : "Log in";
  $("authForm").elements.company_name.required = mode === "signup";
  $("authForm").elements.country.required = mode === "signup";
  $("authForm").elements.password.autocomplete = mode === "signup" ? "new-password" : "current-password";
  setMessage($("authMessage"), "");
}

async function loadPosts() {
  if (!supabase) return;
  let query = supabase.from("requirements").select("id,company_name,country,industry,title,description,created_at").order("created_at", { ascending: false }).limit(60);
  const industry = $("industryFilter").value;
  const country = $("countryFilter").value;
  if (industry) query = query.eq("industry", industry);
  if (country) query = query.eq("country", country);
  const { data, error } = await query;
  if (error) {
    console.error(error);
    $("posts").innerHTML = '<div class="empty">Could not load posts. Please check database table permissions and try again.</div>';
    return;
  }
  if (!data?.length) {
    $("posts").innerHTML = '<div class="empty">No business requirements yet. Sign in and publish the first one.</div>';
    return;
  }
  $("posts").innerHTML = data.map((post) => `
    <article class="post-card">
      <div class="meta">${escapeHtml(post.country)} · ${escapeHtml(post.industry)}</div>
      <h3>${escapeHtml(post.title)}</h3>
      <p>${escapeHtml(post.description)}</p>
      <p class="small"><b>${escapeHtml(post.company_name)}</b></p>
    </article>`).join("");
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

async function handleAuth(event) {
  event.preventDefault();
  if (!supabase) return;
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form).entries());
  const button = $("authSubmit");
  button.disabled = true;
  setMessage($("authMessage"), "Please wait…");
  try {
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: values.email.trim(),
        password: values.password,
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) throw error;
      if (data.session && data.user) {
        const { error: profileError } = await supabase.from("companies").insert({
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
        setMessage($("authMessage"), "Your free company account is ready.", "success");
        await loadPosts();
        setTimeout(closeModal, 1300);
      } else {
        setMessage($("authMessage"), "Registration started. Check your email to confirm your account, then log in. If confirmation is disabled, log in now.", "success");
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: values.email.trim(),
        password: values.password
      });
      if (error) throw error;
      currentUser = data.user;
      updateAuthButtons();
      setMessage($("authMessage"), "You are logged in.", "success");
      setTimeout(closeModal, 900);
    }
  } catch (error) {
    console.error(error);
    setMessage($("authMessage"), error.message || "Something went wrong. Please try again.", "error");
  } finally {
    button.disabled = false;
  }
}

async function handlePost(event) {
  event.preventDefault();
  if (!supabase) return setMessage($("postMessage"), "Database is not connected yet.", "error");
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) {
    openModal("signup");
    return setMessage($("authMessage"), "Create a free account or log in to post.");
  }
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form).entries());
  const { data: company, error: companyError } = await supabase
    .from("companies").select("company_name").eq("user_id", user.id).maybeSingle();
  if (companyError) return setMessage($("postMessage"), companyError.message, "error");
  if (!company) return setMessage($("postMessage"), "Your company profile was not found. Please contact support.", "error");
  const { error } = await supabase.from("requirements").insert({
    user_id: user.id,
    company_name: company.company_name,
    country: values.country,
    industry: values.industry,
    title: values.title.trim(),
    description: values.description.trim()
  });
  if (error) return setMessage($("postMessage"), error.message, "error");
  form.reset();
  setMessage($("postMessage"), "Your requirement has been published.", "success");
  await loadPosts();
}

document.addEventListener("DOMContentLoaded", () => {
  $("loginOpen").onclick = () => openModal("signin");
  $("joinOpen").onclick = () => openModal("signup");
  $("joinOpen2").onclick = () => openModal("signup");
  $("modalClose").onclick = closeModal;
  $("signupTab").onclick = () => setMode("signup");
  $("signinTab").onclick = () => setMode("signin");
  $("authForm").addEventListener("submit", handleAuth);
  $("requirementForm").addEventListener("submit", handlePost);
  $("refreshPosts").onclick = loadPosts;
  $("industryFilter").onchange = loadPosts;
  $("countryFilter").onchange = loadPosts;
  init();
});
