
let supabaseClient = null;
let currentUser = null;
let currentProfile = null;
let mode = "signup";

const $ = (id) => document.getElementById(id);

function showMessage(id, text, type = "") {
  const el = $(id);
  if (el) {
    el.textContent = text;
    el.className = `form-message ${type}`.trim();
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

/* =========================
   COMPANY INVITE + REFERRAL
========================= */

function getReferralLink() {
  const code = currentProfile?.referral_code;

  if (!code) {
    return "https://global-link-new.onrender.com";
  }

  return "https://global-link-new.onrender.com/?ref=" +
    encodeURIComponent(code);
}

function getInviteMessage() {
  return "Hello! We invite your company to join GLOBAL LINK, an international business networking platform. Register your company and connect with businesses worldwide: " +
    getReferralLink();
}

function showReferralLink() {
  const el = $("inviteMessage");
  if (!el) return;

  if (currentUser && currentProfile?.referral_code) {
    el.textContent =
      "Your personal invitation link: " + getReferralLink();
  } else if (currentUser) {
    el.textContent =
      "Your referral link is being prepared.";
  } else {
    el.textContent =
      "Log in to get your personal invitation link.";
  }
}

function inviteCompany(channel) {
  const message = getInviteMessage();

  if (channel === "whatsapp") {
    window.open(
      "https://wa.me/?text=" + encodeURIComponent(message),
      "_blank"
    );
  }

  if (channel === "email") {
    const url = "mailto:?subject=" +
      encodeURIComponent("Invitation to join GLOBAL LINK") +
      "&body=" + encodeURIComponent(message);

    window.location.href = url;
  }
}

async function copyInviteLink() {
  const link = getReferralLink();

  try {
    await navigator.clipboard.writeText(link);
    showMessage(
      "inviteMessage",
      "Referral link copied: " + link,
      "success"
    );
  } catch (error) {
    showMessage(
      "inviteMessage",
      "Copy this link: " + link,
      "error"
    );
  }
}

/* =========================
   AUTHENTICATION
========================= */

function openModal(nextMode = "signup") {
  setMode(nextMode);
  $("authModal").hidden = false;
}

function closeModal() {
  $("authModal").hidden = true;
}

function setMode(nextMode) {
  mode = nextMode;

  $("signupFields").hidden = mode === "signin";
  $("signupTab").classList.toggle("active", mode === "signup");
  $("signinTab").classList.toggle("active", mode === "signin");

  $("authHeading").textContent =
    mode === "signup"
      ? "Create your free account"
      : "Log in to GLOBAL LINK";

  $("authSubmit").textContent =
    mode === "signup" ? "Create free account" : "Log in";

  $("authForm").elements.full_name.required = mode === "signup";
  $("authForm").elements.country.required = mode === "signup";

  updateAccountTypeFields();
  showMessage("authMessage", "");
}

function updateAccountTypeFields() {
  const company = $("accountType").value === "company";

  $("companyFields").hidden = !company;

  $("authForm").elements.company_name.required =
    company && mode === "signup";
}

function updateAuthButtons() {
  $("loginOpen").textContent = currentUser ? "Log out" : "Log in";
  $("joinOpen").textContent = currentUser ? "My account" : "Join free";

  $("adminSection").hidden = !currentProfile?.is_admin;

  $("companyDashboard").hidden =
    currentProfile?.account_type !== "company";

  $("memberDashboard").hidden =
    !currentUser || currentProfile?.account_type !== "member";

  showMessage(
    "postMessage",
    currentUser
      ? "You are signed in. You can publish a requirement."
      : "Log in to post a requirement."
  );

  showReferralLink();

  if (currentProfile?.is_admin) loadAdminCompanies();

  if (currentUser) refreshDashboards();
}

async function logout() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  currentUser = null;
  currentProfile = null;
  updateAuthButtons();

  await Promise.all([
    loadPosts(),
    loadCompanies(),
    loadJobs()
  ]);
}

async function loadProfile(user) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select(
      "id,full_name,account_type,referral_code,referred_by_code"
    )
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;

  const { data: admin } = await supabaseClient
    .from("gl_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  currentProfile = data
    ? { ...data, is_admin: !!admin }
    : null;
}

/* =========================
   BUSINESS REQUIREMENTS
========================= */

async function loadPosts() {
  if (!supabaseClient) return;

  const posts = $("posts");
  if (!posts) return;

  let query = supabaseClient
    .from("requirements")
    .select(
      "id,company_name,country,industry,title,description,created_at"
    )
    .order("created_at", { ascending: false })
    .limit(60);

  const industry = $("industryFilter").value;
  const country = $("countryFilter").value;

  if (industry) query = query.eq("industry", industry);
  if (country) query = query.eq("country", country);

  const { data, error } = await query;

  if (error) {
    posts.innerHTML =
      '<div class="empty">Could not load posts. Check database permissions.</div>';
    return;
  }

  if (!data?.length) {
    posts.innerHTML =
      '<div class="empty">No business requirements yet.</div>';
    return;
  }

  posts.innerHTML = data.map(p => `
    <article class="post-card">
      <div class="meta">
        ${escapeHtml(p.country)} · ${escapeHtml(p.industry)}
      </div>
      <h3>${escapeHtml(p.title)}</h3>
      <p>${escapeHtml(p.description)}</p>
      <p class="small">
        <b>${escapeHtml(p.company_name || "GLOBAL LINK member")}</b>
      </p>
    </article>
  `).join("");
}

async function handlePost(event) {
  event.preventDefault();

  if (!currentUser) {
    openModal("signin");
    return;
  }

  const values = Object.fromEntries(
    new FormData(event.currentTarget).entries()
  );

  const { data: company } = await supabaseClient
    .from("companies")
    .select("company_name,approval_status")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (company && company.approval_status !== "approved") {
    showMessage(
      "postMessage",
      "Your company is awaiting admin approval.",
      "error"
    );
    return;
  }

  const { error } = await supabaseClient
    .from("requirements")
    .insert({
      user_id: currentUser.id,
      company_name:
        company?.company_name ||
        currentProfile?.full_name ||
        "GLOBAL LINK member",
      country: values.country,
      industry: values.industry,
      title: values.title.trim(),
      description: values.description.trim()
    });

  if (error) {
    showMessage("postMessage", error.message, "error");
    return;
  }

  event.currentTarget.reset();

  showMessage(
    "postMessage",
    "Your requirement has been published.",
    "success"
  );

  await loadPosts();
}

/* =========================
   SIGN UP + LOGIN
========================= */

async function handleAuth(event) {
  event.preventDefault();

  const form = $("authForm");
  const values = Object.fromEntries(
    new FormData(form).entries()
  );

  const button = $("authSubmit");
  button.disabled = true;

  showMessage("authMessage", "Please wait...");

  try {
    if (mode === "signup") {
      const referralCode =
        new URLSearchParams(window.location.search).get("ref");

      const { data, error } =
        await supabaseClient.auth.signUp({
          email: values.email.trim(),
          password: values.password,

          options: {
            emailRedirectTo: window.location.origin,

            data: {
              full_name: values.full_name.trim(),
              account_type: values.account_type || "member",
              country: values.country,
              company_name: values.company_name || "",
              industry: values.industry || "",
              website: values.website || "",
              description: values.description || "",
              referred_by_code: referralCode || null
            }
          }
        });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Account could not be created.");
      }

      if (!data.session) {
        showMessage(
          "authMessage",
          "Registration started. Confirm your email, then log in.",
          "success"
        );
      } else {
        await ensureProfileAfterLogin(data.user);
        await afterLogin(data.user);

        showMessage(
          "authMessage",
          "Your account is ready.",
          "success"
        );

        setTimeout(closeModal, 1000);
      }

    } else {
      const { data, error } =
        await supabaseClient.auth.signInWithPassword({
          email: values.email.trim(),
          password: values.password
        });

      if (error) throw error;

      await ensureProfileAfterLogin(data.user);
      await afterLogin(data.user);

      showMessage(
        "authMessage",
        "You are logged in.",
        "success"
      );

      setTimeout(closeModal, 700);
    }

  } catch (e) {
    console.error(e);

    showMessage(
      "authMessage",
      e.message || "Something went wrong.",
      "error"
    );

  } finally {
    button.disabled = false;
  }
}

/* =========================
   CREATE USER PROFILE
========================= */

async function ensureProfileAfterLogin(user) {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (data) return;

  const m = user.user_metadata || {};

  if (!m.full_name || !m.country || !m.account_type) {
    throw new Error(
      "Registration details were not found. Please register again."
    );
  }

  const { error: pe } = await supabaseClient
    .from("profiles")
    .upsert({
      id: user.id,
      full_name: m.full_name,
      account_type: m.account_type,
      country: m.country,
      email: user.email,
      referred_by_code: m.referred_by_code || null
    });

  if (pe) throw pe;

  if (m.account_type === "company") {
    const { error: ce } = await supabaseClient
      .from("companies")
      .upsert({
        user_id: user.id,
        company_name: m.company_name,
        country: m.country,
        industry: m.industry || null,
        website: m.website || null,
        description: m.description || null,
        approval_status: "pending"
      }, { onConflict: "user_id" });

    if (ce) throw ce;
  }
}

async function afterLogin(user) {
  currentUser = user;

  await loadProfile(user);

  updateAuthButtons();

  await Promise.all([
    loadPosts(),
    loadCompanies(),
    loadJobs()
  ]);
}

/* =========================
   COMPANY DIRECTORY
========================= */

async function loadCompanies() {
  if (!supabaseClient) return;

  const box = $("companiesList");
  if (!box) return;

  const { data, error } = await supabaseClient
    .from("companies")
    .select(
      "user_id,company_name,country,industry,description,website,approval_status"
    )
    .eq("approval_status", "approved")
    .order("company_name");

  if (error) {
    box.innerHTML =
      `<div class="empty">${escapeHtml(error.message)}</div>`;
    return;
  }

  if (!data?.length) {
    box.innerHTML =
      '<div class="empty">No approved companies listed yet.</div>';
    return;
  }

  box.innerHTML = data.map(c => `
    <article class="post-card">
      <div class="meta">
        ${escapeHtml(c.country)} · ${escapeHtml(c.industry || "Business")}
      </div>

      <h3>${escapeHtml(c.company_name)}</h3>

      <p>
        ${escapeHtml(c.description || "Connect with this company on GLOBAL LINK.")}
      </p>

      ${c.website
        ? `<p class="small">${escapeHtml(c.website)}</p>`
        : ""}

      ${
        currentUser &&
        currentProfile?.account_type === "member" &&
        c.user_id !== currentUser.id
          ? `<button class="btn btn-primary"
               data-join="${escapeHtml(c.user_id)}"
               type="button">Join this company</button>`
          : ""
      }
    </article>
  `).join("");

  box.querySelectorAll("[data-join]").forEach(b => {
    b.addEventListener("click", () =>
      requestMembership(b.dataset.join, b)
    );
  });
}

/* =========================
   COMPANY JOINING REQUEST
========================= */

async function requestMembership(companyId, button) {
  if (!currentUser) {
    openModal("signin");
    return;
  }

  if (currentProfile?.account_type !== "member") {
    alert("Only individual member accounts can send joining requests.");
    return;
  }

  button.disabled = true;

  const { error } = await supabaseClient
    .from("company_memberships")
    .upsert({
      company_user_id: companyId,
      member_user_id: currentUser.id,
      member_name: currentProfile.full_name,
      status: "pending"
    }, {
      onConflict: "company_user_id,member_user_id"
    });

  if (error) {
    alert(error.message);
    button.disabled = false;
  } else {
    button.textContent = "Request sent";

    showMessage(
      "myMembershipsMessage",
      "Joining request sent.",
      "success"
    );

    await loadMyActivity();
  }
}

/* =========================
   JOB DIRECTORY
========================= */

async function loadJobs() {
  if (!supabaseClient) return;

  const box = $("jobsList");
  if (!box) return;

  const { data, error } = await supabaseClient
    .from("jobs")
    .select(
      "id,company_user_id,company_name,title,country,location,work_type,description,created_at"
    )
    .eq("status", "open")
    .order("created_at", { ascending: false });

  if (error) {
    box.innerHTML =
      `<div class="empty">${escapeHtml(error.message)}</div>`;
    return;
  }

  if (!data?.length) {
    box.innerHTML =
      '<div class="empty">No job openings yet.</div>';
    return;
  }

  box.innerHTML = data.map(j => `
    <article class="post-card">
      <div class="meta">
        ${escapeHtml(j.country)} ·
        ${escapeHtml(j.work_type || "Job")}
        ${j.location ? " · " + escapeHtml(j.location) : ""}
      </div>

      <h3>${escapeHtml(j.title)}</h3>

      <p>${escapeHtml(j.description)}</p>

      <p class="small">
        <b>${escapeHtml(j.company_name)}</b>
      </p>

      ${
        currentUser && currentProfile?.account_type === "member"
          ? `<button class="btn btn-primary"
               type="button"
               data-apply="${escapeHtml(j.id)}"
               data-owner="${escapeHtml(j.company_user_id)}">
               Apply for job
             </button>`
          : ""
      }
    </article>
  `).join("");

  box.querySelectorAll("[data-apply]").forEach(b => {
    b.addEventListener("click", () =>
      applyForJob(b.dataset.apply, b.dataset.owner, b)
    );
  });
}

/* =========================
   APPLY FOR JOB
========================= */

async function applyForJob(jobId, ownerId, button) {
  if (!currentUser) {
    openModal("signin");
    return;
  }

  button.disabled = true;

  const { error } = await supabaseClient
    .from("job_applications")
    .upsert({
      job_id: jobId,
      company_user_id: ownerId,
      member_user_id: currentUser.id,
      member_name: currentProfile.full_name,
      status: "pending"
    }, {
      onConflict: "job_id,member_user_id"
    });

  if (error) {
    alert(error.message);
    button.disabled = false;
  } else {
    button.textContent = "Application sent";
    await loadMyActivity();
  }
}

/* =========================
   COMPANY POST JOB
========================= */

async function handleJobPost(event) {
  event.preventDefault();

  if (!currentUser || currentProfile?.account_type !== "company") {
    showMessage(
      "jobMessage",
      "Sign in with a company account to post jobs.",
      "error"
    );
    return;
  }

  const { data: company } = await supabaseClient
    .from("companies")
    .select("company_name,approval_status")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (!company || company.approval_status !== "approved") {
    showMessage(
      "jobMessage",
      "Your company must be approved before posting jobs.",
      "error"
    );
    return;
  }

  const v = Object.fromEntries(
    new FormData(event.currentTarget).entries()
  );

  const { error } = await supabaseClient
    .from("jobs")
    .insert({
      company_user_id: currentUser.id,
      company_name: company.company_name,
      title: v.title.trim(),
      country: v.country.trim(),
      location: v.location.trim(),
      work_type: v.work_type,
      description: v.description.trim(),
      status: "open"
    });

  if (error) {
    showMessage("jobMessage", error.message, "error");
    return;
  }

  event.currentTarget.reset();

  showMessage(
    "jobMessage",
    "Job published successfully.",
    "success"
  );

  await loadJobs();
  await loadCompanyDashboard();
}

/* =========================
   MEMBER DASHBOARD
========================= */

async function loadMyActivity() {
  if (!currentUser || currentProfile?.account_type !== "member") {
    return;
  }

  const m = $("myMemberships");
  const a = $("myApplications");

  if (!m || !a) return;

  const { data: ms, error: me } = await supabaseClient
    .from("company_memberships")
    .select("id,status,created_at,company_user_id")
    .eq("member_user_id", currentUser.id)
    .order("created_at", { ascending: false });

  m.innerHTML = me
    ? `<div class="empty">${escapeHtml(me.message)}</div>`
    : (!ms?.length
      ? '<div class="empty">You have no company joining requests yet.</div>'
      : ms.map(x => `
          <article class="post-card">
            <h3>Company joining request</h3>
            <p>Status: <b>${escapeHtml(x.status)}</b></p>
          </article>
        `).join(""));

  const { data: apps, error: ae } = await supabaseClient
    .from("job_applications")
    .select("id,status,created_at,job_id")
    .eq("member_user_id", currentUser.id)
    .order("created_at", { ascending: false });

  a.innerHTML = ae
    ? `<div class="empty">${escapeHtml(ae.message)}</div>`
    : (!apps?.length
      ? '<div class="empty">You have no job applications yet.</div>'
      : apps.map(x => `
          <article class="post-card">
            <h3>Job application</h3>
            <p>Status: <b>${escapeHtml(x.status)}</b></p>
          </article>
        `).join(""));
}

/* =========================
   COMPANY DASHBOARD
========================= */

async function loadCompanyDashboard() {
  if (!currentUser || currentProfile?.account_type !== "company") {
    return;
  }

  const { data: co } = await supabaseClient
    .from("companies")
    .select("approval_status")
    .eq("user_id", currentUser.id)
    .maybeSingle();

  if (co?.approval_status !== "approved") {
    $("membershipInbox").innerHTML =
      '<div class="empty">Your company is waiting for approval. Requests and job posting will be available after approval.</div>';
    return;
  }

  const { data: ms, error: me } = await supabaseClient
    .from("company_memberships")
    .select("id,member_user_id,member_name,status,created_at")
    .eq("company_user_id", currentUser.id)
    .order("created_at", { ascending: false });

  $("membershipInbox").innerHTML = me
    ? `<div class="empty">${escapeHtml(me.message)}</div>`
    : (!ms?.length
      ? '<div class="empty">No joining requests yet.</div>'
      : ms.map(x => `
          <article class="post-card">
            <h3>Joining request</h3>
            <p>Member: ${escapeHtml(x.member_name || "GLOBAL LINK member")}</p>
            <p>Status: <b>${escapeHtml(x.status)}</b></p>

            ${
              x.status === "pending"
                ? `<button class="btn btn-primary"
                     data-member-approve="${x.id}"
                     data-status="approved">Accept</button>

                   <button class="btn btn-outline"
                     data-member-approve="${x.id}"
                     data-status="rejected">Reject</button>`
                : ""
            }
          </article>
        `).join(""));

  $("membershipInbox")
    .querySelectorAll("[data-member-approve]")
    .forEach(b => {
      b.addEventListener("click", () =>
        updateRequest(
          "company_memberships",
          b.dataset.memberApprove,
          b.dataset.status
        )
      );
    });

  const { data: apps, error: ae } = await supabaseClient
    .from("job_applications")
    .select("id,member_user_id,member_name,status,job_id")
    .eq("company_user_id", currentUser.id)
    .order("created_at", { ascending: false });

  $("applicationInbox").innerHTML = ae
    ? `<div class="empty">${escapeHtml(ae.message)}</div>`
    : (!apps?.length
      ? '<div class="empty">No job applications yet.</div>'
      : apps.map(x => `
          <article class="post-card">
            <h3>Job application</h3>
            <p>Member: ${escapeHtml(x.member_name || "GLOBAL LINK member")}</p>
            <p>Status: <b>${escapeHtml(x.status)}</b></p>

            ${
              x.status === "pending"
                ? `<button class="btn btn-primary"
                     data-app-approve="${x.id}"
                     data-status="accepted">Accept</button>

                   <button class="btn btn-outline"
                     data-app-approve="${x.id}"
                     data-status="rejected">Reject</button>`
                : ""
            }
          </article>
        `).join(""));

  $("applicationInbox")
    .querySelectorAll("[data-app-approve]")
    .forEach(b => {
      b.addEventListener("click", () =>
        updateRequest(
          "job_applications",
          b.dataset.appApprove,
          b.dataset.status
        )
      );
    });

  const { data: jobs } = await supabaseClient
    .from("jobs")
    .select("id,title,country,status,created_at")
    .eq("company_user_id", currentUser.id)
    .order("created_at", { ascending: false });

  $("companyJobs").innerHTML = !jobs?.length
    ? '<div class="empty">You have not posted any jobs.</div>'
    : jobs.map(j => `
        <article class="post-card">
          <h3>${escapeHtml(j.title)}</h3>
          <p>${escapeHtml(j.country)} · ${escapeHtml(j.status)}</p>
        </article>
      `).join("");
}

/* =========================
   UPDATE MEMBER / JOB STATUS
========================= */

async function updateRequest(table, id, status) {
  const { error } = await supabaseClient
    .from(table)
    .update({ status })
    .eq("id", id);

  if (error) {
    alert(error.message);
  } else {
    await refreshDashboards();
  }
}

async function refreshDashboards() {
  await Promise.all([
    loadMyActivity(),
    loadCompanyDashboard()
  ]);
}

/* =========================
   ADMIN COMPANY APPROVAL
========================= */

async function loadAdminCompanies() {
  if (!currentProfile?.is_admin) return;

  const target = $("adminCompanies");
  if (!target) return;

  const { data, error } = await supabaseClient
    .from("companies")
    .select(
      "user_id,company_name,country,industry,website,description,approval_status,created_at"
    )
    .order("created_at", { ascending: false });

  if (error) {
    target.innerHTML =
      `<div class="empty">${escapeHtml(error.message)}</div>`;
    return;
  }

  if (!data?.length) {
    target.innerHTML =
      '<div class="empty">No company registrations yet.</div>';
    return;
  }

  target.innerHTML = data.map(c => `
    <article class="post-card">
      <div class="meta">
        ${escapeHtml(c.country)} ·
        ${escapeHtml(c.industry || "Industry not set")}
      </div>

      <h3>${escapeHtml(c.company_name)}</h3>

      <p>${escapeHtml(c.description || "")}</p>

      <p class="small">
        ${escapeHtml(c.website || "")} ·
        Status: <b>${escapeHtml(c.approval_status)}</b>
      </p>

      ${
        c.approval_status === "approved"
          ? ""
          : `<button class="btn btn-primary"
               type="button"
               data-approve="${escapeHtml(c.user_id)}">
               Approve company
             </button>`
      }
    </article>
  `).join("");

  target.querySelectorAll("[data-approve]").forEach(btn => {
    btn.addEventListener("click", async () => {
      btn.disabled = true;

      const { error: updateError } = await supabaseClient
        .from("companies")
        .update({ approval_status: "approved" })
        .eq("user_id", btn.dataset.approve);

      if (updateError) {
        showMessage(
          "adminMessage",
          updateError.message,
          "error"
        );

        btn.disabled = false;
        return;
      }

      showMessage(
        "adminMessage",
        "Company approved.",
        "success"
      );

      await loadAdminCompanies();
    });
  });
}

/* =========================
   START WEBSITE
========================= */

async function init() {
  try {
    const response = await fetch(
      "/api/config",
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error("Server configuration unavailable.");
    }

    const config = await response.json();

    if (
      !config.supabaseUrl ||
      !config.supabaseKey ||
      !window.supabase
    ) {
      throw new Error("Supabase configuration missing.");
    }

    supabaseClient = window.supabase.createClient(
      config.supabaseUrl,
      config.supabaseKey
    );

    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await afterLogin(data.session.user);
    } else {
      currentUser = null;
      currentProfile = null;

      updateAuthButtons();

      await Promise.all([
        loadPosts(),
        loadCompanies(),
        loadJobs()
      ]);
    }

    supabaseClient.auth.onAuthStateChange(
      (_event, session) => {
        if (!session) {
          currentUser = null;
          currentProfile = null;
          updateAuthButtons();

          loadPosts();
          loadCompanies();
          loadJobs();
        }
      }
    );

  } catch (e) {
    console.error(e);

    const posts = $("posts");

    if (posts) {
      posts.innerHTML =
        '<div class="empty">Platform connection is not ready. Check server settings.</div>';
    }

    showMessage("postMessage", e.message, "error");
  }
}

/* =========================
   BUTTON EVENTS
========================= */

document.addEventListener("DOMContentLoaded", () => {

  $("inviteWhatsApp").addEventListener("click", () =>
    inviteCompany("whatsapp")
  );

  $("inviteEmail").addEventListener("click", () =>
    inviteCompany("email")
  );

  $("copyInviteLink").addEventListener(
    "click",
    copyInviteLink
  );

  $("loginOpen").addEventListener("click", () =>
    currentUser ? logout() : openModal("signin")
  );

  $("joinOpen").addEventListener("click", () =>
    openModal(currentUser ? "signin" : "signup")
  );

  $("joinOpen2").addEventListener("click", () =>
    openModal(currentUser ? "signin" : "signup")
  );

  $("modalClose").addEventListener("click", closeModal);

  $("signupTab").addEventListener("click", () =>
    setMode("signup")
  );

  $("signinTab").addEventListener("click", () =>
    setMode("signin")
  );

  $("accountType").addEventListener(
    "change",
    updateAccountTypeFields
  );

  $("authForm").addEventListener("submit", handleAuth);

  $("requirementForm").addEventListener(
    "submit",
    handlePost
  );

  $("jobForm").addEventListener(
    "submit",
    handleJobPost
  );

  $("refreshPosts").addEventListener("click", loadPosts);
  $("refreshCompanies").addEventListener("click", loadCompanies);
  $("refreshJobs").addEventListener("click", loadJobs);

  $("industryFilter").addEventListener(
    "change",
    loadPosts
  );

  $("countryFilter").addEventListener(
    "change",
    loadPosts
  );

  $("authModal").addEventListener("click", e => {
    if (e.target.id === "authModal") {
      closeModal();
    }
  });

  /* =========================
     NEW: PARTNER REGISTRATION
  ========================= */

  const partnerButton = $("partnerRegister");

  if (partnerButton) {
    partnerButton.addEventListener("click", () => {
      openModal("signup");

      $("accountType").value = "company";

      updateAccountTypeFields();
    });
  }

  init();
});
