"use strict";

const TOKEN_KEY = "incidencias.jwt";
const API_KEY = "incidencias.apiUrl";
const apiInput = document.querySelector("#api-url");
const authSection = document.querySelector("#auth-section");
const appSection = document.querySelector("#app-section");
const notice = document.querySelector("#notice");
const state = { token: localStorage.getItem(TOKEN_KEY), user: null, noticeTimer: null };

apiInput.value = localStorage.getItem(API_KEY) || window.location.origin;
apiInput.addEventListener("change", () => {
  localStorage.setItem(API_KEY, apiInput.value.trim().replace(/\/+$/, ""));
});

function decodeToken(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(decodeURIComponent(Array.from(atob(payload), (character) =>
      `%${character.charCodeAt(0).toString(16).padStart(2, "0")}`).join("")));
  } catch {
    return null;
  }
}

function currentRoles() {
  const roles = state.user?.roles;
  return Array.isArray(roles) ? roles : roles ? [roles] : [];
}

function hasRole(...roles) {
  return roles.some((role) => currentRoles().includes(`ROLE_${role}`) || currentRoles().includes(role));
}

function showNotice(message, type = "error") {
  window.clearTimeout(state.noticeTimer);
  notice.textContent = message;
  notice.className = `notice ${type}`;
  state.noticeTimer = window.setTimeout(() => notice.classList.add("hidden"), 6500);
}

function describeError(status, body) {
  const statusText = {
    400: "Solicitud no válida",
    401: "No autenticado: inicia sesión de nuevo.",
    403: "No tienes permisos para realizar esta operación.",
    404: "No se ha encontrado el recurso solicitado.",
    409: "Ya existe una cuenta con ese correo electrónico."
  }[status] || `Error de la API (${status})`;
  let detail = "";
  if (typeof body === "string") {
    detail = body.trim();
  } else if (body && typeof body === "object") {
    detail = Object.values(body).filter(Boolean).join("\n");
  }
  if (status === 401 && state.token) {
    state.token = null;
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    renderSession();
  }
  return detail ? `${statusText}\n${detail}` : statusText;
}

async function api(path, options = {}) {
  const baseUrl = (apiInput.value.trim() || "http://localhost:8080").replace(/\/+$/, "");
  const headers = { Accept: "application/json", ...options.headers };
  if (state.token && options.auth !== false) headers.Authorization = `Bearer ${state.token}`;
  if (options.body !== undefined && !headers["Content-Type"]) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  } catch (error) {
    throw new Error(`No se pudo conectar con ${baseUrl}. Comprueba que la API está iniciada y que CORS está configurado.`);
  }
  const text = response.status === 204 ? "" : await response.text();
  let body = text;
  if (text) {
    try { body = JSON.parse(text); } catch { /* La API puede responder texto plano. */ }
  }
  if (!response.ok) throw new Error(describeError(response.status, body));
  return body;
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function setTab(tab) {
  const showLogin = tab === "login";
  document.querySelector("#login-tab").classList.toggle("active", showLogin);
  document.querySelector("#register-tab").classList.toggle("active", !showLogin);
  document.querySelector("#login-tab").setAttribute("aria-selected", String(showLogin));
  document.querySelector("#register-tab").setAttribute("aria-selected", String(!showLogin));
  document.querySelector("#login-panel").classList.toggle("hidden", !showLogin);
  document.querySelector("#register-panel").classList.toggle("hidden", showLogin);
}

document.querySelector("#login-tab").addEventListener("click", () => setTab("login"));
document.querySelector("#register-tab").addEventListener("click", () => setTab("register"));

document.querySelector("#login-panel").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const result = await api("/auth/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify(formValues(form))
    });
    state.token = result.token;
    localStorage.setItem(TOKEN_KEY, state.token);
    state.user = decodeToken(state.token);
    form.reset();
    renderSession();
    await loadIncidents();
    if (hasRole("ADMIN")) await loadUsers();
    showNotice("Has iniciado sesión correctamente.", "success");
  } catch (error) {
    showNotice(error.message);
  }
});

document.querySelector("#register-panel").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = formValues(form);
  if (!values.fechaNacimiento) delete values.fechaNacimiento;
  try {
    await api("/auth/register", {
      method: "POST",
      auth: false,
      body: JSON.stringify(values)
    });
    form.reset();
    setTab("login");
    document.querySelector('#login-panel [name="email"]').value = values.email;
    showNotice("Cuenta creada. Ya puedes iniciar sesión.", "success");
  } catch (error) {
    showNotice(error.message);
  }
});

document.querySelector("#logout-button").addEventListener("click", () => {
  state.token = null;
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
  document.querySelector("#incidents-list").replaceChildren();
  document.querySelector("#users-list").replaceChildren();
  renderSession();
  showNotice("Has cerrado sesión.", "success");
});

document.querySelector("#incident-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    await api("/incidencias", { method: "POST", body: JSON.stringify(formValues(form)) });
    form.reset();
    showNotice("Incidencia creada correctamente.", "success");
    await loadIncidents();
  } catch (error) {
    showNotice(error.message);
  }
});

document.querySelector("#refresh-button").addEventListener("click", loadIncidents);
document.querySelector("#refresh-users-button").addEventListener("click", loadUsers);

function renderSession() {
  state.user = state.token ? decodeToken(state.token) : null;
  const authenticated = Boolean(state.token && state.user);
  authSection.classList.toggle("hidden", authenticated);
  appSection.classList.toggle("hidden", !authenticated);
  document.querySelector("#logout-button").classList.toggle("hidden", !authenticated);
  if (!authenticated) return;
  const name = state.user?.nombre || state.user?.name || state.user?.sub || "usuario";
  document.querySelector("#user-name").textContent = name;
  document.querySelector("#role-badge").textContent = currentRoles()
    .map((role) => role.replace(/^ROLE_/, ""))
    .join(" · ") || "Sesión activa";
  document.querySelector("#admin-panel").classList.toggle("hidden", !hasRole("ADMIN"));
  const canSeeAll = hasRole("TECNICO", "ADMIN");
  document.querySelector("#incidents-description").textContent = canSeeAll
    ? "Incidencias registradas en el centro."
    : "Incidencias que has registrado.";
}

function renderIncidents(incidents) {
  const list = document.querySelector("#incidents-list");
  list.replaceChildren();
  if (!Array.isArray(incidents) || incidents.length === 0) {
    list.innerHTML = '<div class="empty-state">Todavía no hay incidencias.<br>Cuando registres una, aparecerá aquí.</div>';
    return;
  }
  incidents.forEach((incident) => {
    const card = document.createElement("article");
    card.className = "incident-card";
    const top = document.createElement("div");
    top.className = "incident-top";
    const text = document.createElement("div");
    const title = document.createElement("h4");
    title.textContent = incident.titulo || `Incidencia #${incident.id}`;
    const description = document.createElement("p");
    description.textContent = incident.descripcion || "";
    text.append(title, description);
    const badge = document.createElement("span");
    badge.className = `status ${incident.estado || ""}`;
    badge.textContent = incident.estado || "SIN ESTADO";
    top.append(text, badge);
    card.append(top);

    const meta = document.createElement("div");
    meta.className = "incident-meta";
    const author = incident.autorNombre || incident.autorEmail;
    meta.textContent = `#${incident.id}${author ? ` · ${author}` : ""}${incident.fechaRegistro ? ` · ${new Date(incident.fechaRegistro).toLocaleString("es-ES")}` : ""}`;
    card.append(meta);

    const actions = document.createElement("div");
    actions.className = "incident-actions";
    actions.append(button("Ver detalle", "button-outline", () => loadIncident(incident.id)));
    if (hasRole("TECNICO", "ADMIN")) {
      const stateSelect = document.createElement("select");
      stateSelect.className = "role-select";
      stateSelect.setAttribute("aria-label", `Cambiar estado de incidencia ${incident.id}`);
      ["ABIERTA", "EN_PROCESO", "RESUELTA"].forEach((value) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = value.replace("_", " ");
        option.selected = value === incident.estado;
        stateSelect.append(option);
      });
      stateSelect.addEventListener("change", () => changeIncidentState(incident.id, stateSelect.value));
      actions.append(stateSelect);
    }
    if (hasRole("ADMIN")) {
      actions.append(button("Eliminar", "button-outline", () => deleteIncident(incident.id)));
    }
    card.append(actions);
    list.append(card);
  });
}

function button(label, style, onClick) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = `button ${style}`;
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
}

async function loadIncidents() {
  try {
    renderIncidents(await api("/incidencias"));
  } catch (error) {
    showNotice(error.message);
  }
}

async function loadIncident(id) {
  try {
    const incident = await api(`/incidencias/${encodeURIComponent(id)}`);
    const date = incident.fechaRegistro ? new Date(incident.fechaRegistro).toLocaleString("es-ES") : "Sin fecha";
    showNotice(`Incidencia #${incident.id}: ${incident.titulo}\nEstado: ${incident.estado}\nAutor: ${incident.autorNombre || incident.autorEmail || "No indicado"}\nCreada: ${date}\n${incident.descripcion}`, "success");
  } catch (error) {
    showNotice(error.message);
  }
}

async function changeIncidentState(id, status) {
  try {
    await api(`/incidencias/${encodeURIComponent(id)}/estado`, {
      method: "PATCH",
      // El backend espera el DTO EstadoRequest: {"estado":"EN_PROCESO"} (no un string suelto)
      body: JSON.stringify({ estado: status })
    });
    showNotice("Estado actualizado.", "success");
    await loadIncidents();
  } catch (error) {
    showNotice(error.message);
    await loadIncidents();
  }
}

async function deleteIncident(id) {
  if (!window.confirm(`¿Eliminar la incidencia #${id}? Esta acción no se puede deshacer.`)) return;
  try {
    await api(`/incidencias/${encodeURIComponent(id)}`, { method: "DELETE" });
    showNotice("Incidencia eliminada.", "success");
    await loadIncidents();
  } catch (error) {
    showNotice(error.message);
  }
}

function renderUsers(users) {
  const list = document.querySelector("#users-list");
  list.replaceChildren();
  if (!Array.isArray(users) || users.length === 0) {
    list.innerHTML = '<div class="empty-state">No hay usuarios registrados.</div>';
    return;
  }
  users.forEach((user) => {
    const row = document.createElement("div");
    row.className = "user-row";
    const info = document.createElement("div");
    info.className = "user-info";
    const name = document.createElement("strong");
    name.textContent = [user.nombre, user.apellidos].filter(Boolean).join(" ") || user.email;
    const email = document.createElement("span");
    email.textContent = `${user.email} · ID ${user.id}`;
    info.append(name, email);

    const form = document.createElement("form");
    form.className = "role-form";
    const select = document.createElement("select");
    select.className = "role-select";
    select.setAttribute("aria-label", `Nuevo rol de ${user.email}`);
    select.required = true;
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Elegir rol...";
    placeholder.disabled = true;
    placeholder.selected = true;
    select.append(placeholder);
    [["USER", "Usuario"], ["TECNICO", "Técnico"], ["ADMIN", "Administrador"]].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      select.append(option);
    });
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "button button-outline";
    submit.textContent = "Cambiar rol";
    form.append(select, submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api(`/usuarios/${encodeURIComponent(user.id)}/roles`, {
          method: "PATCH",
          // El backend espera el DTO RolRequest en JSON: {"rol":"TECNICO"}.
          // api() ya pone Content-Type: application/json (con text/plain daría 415)
          body: JSON.stringify({ rol: select.value })
        });
        showNotice(`Rol actualizado para ${user.email}.`, "success");
        await loadUsers();
      } catch (error) {
        showNotice(error.message);
      }
    });
    row.append(info, form);
    list.append(row);
  });
}

async function loadUsers() {
  if (!hasRole("ADMIN")) return;
  try {
    renderUsers(await api("/usuarios"));
  } catch (error) {
    showNotice(error.message);
  }
}

renderSession();
if (state.token && state.user) {
  loadIncidents();
  if (hasRole("ADMIN")) loadUsers();
} else if (state.token) {
  state.token = null;
  localStorage.removeItem(TOKEN_KEY);
}
