"use strict";

const STORAGE_KEY = "request-lab.saved-requests.v1";
const elements = {
  method: document.querySelector("#method"),
  url: document.querySelector("#url"),
  body: document.querySelector("#body"),
  params: document.querySelector("#params-list"),
  headers: document.querySelector("#headers-list"),
  responseBody: document.querySelector("#response-body"),
  responseHeaders: document.querySelector("#response-headers"),
  responseMeta: document.querySelector("#response-meta"),
  send: document.querySelector("#send-request"),
  saveForm: document.querySelector("#save-form"),
  requestName: document.querySelector("#request-name"),
  savedList: document.querySelector("#saved-list"),
  toast: document.querySelector("#toast"),
  copy: document.querySelector("#copy-response"),
  bodyHint: document.querySelector("#body-hint")
};

let lastResponseBody = "";
let toastTimer;
let savedRequests = readSavedRequests();

function readSavedRequests() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(stored)) throw new Error("Saved requests data is not a list.");
    return stored.filter((item) =>
      item && typeof item.id === "string" && typeof item.name === "string" &&
      typeof item.method === "string" && typeof item.url === "string" &&
      Array.isArray(item.params) && Array.isArray(item.headers) && typeof item.body === "string"
    );
  } catch (error) {
    showToast(`Could not load saved requests: ${error.message}`);
    return [];
  }
}

function persistSavedRequests() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRequests));
    renderSavedRequests();
    showToast("");
  } catch (error) {
    showToast(`Could not save requests in this browser: ${error.message}`);
  }
}

function showToast(message) {
  elements.toast.textContent = message;
  window.clearTimeout(toastTimer);
  if (message) {
    toastTimer = window.setTimeout(() => { elements.toast.textContent = ""; }, 6000);
  }
}

function addKeyValueRow(container, key = "", value = "") {
  const row = document.createElement("div");
  row.className = "key-value-row";
  const keyInput = document.createElement("input");
  keyInput.type = "text";
  keyInput.value = key;
  keyInput.placeholder = container === elements.params ? "Parameter" : "Header";
  keyInput.setAttribute("aria-label", keyInput.placeholder);
  const valueInput = document.createElement("input");
  valueInput.type = "text";
  valueInput.value = value;
  valueInput.placeholder = "Value";
  valueInput.setAttribute("aria-label", `${keyInput.placeholder} value`);
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "remove-row";
  remove.setAttribute("aria-label", "Remove row");
  remove.textContent = "×";
  remove.addEventListener("click", () => row.remove());
  keyInput.addEventListener("input", () => valueInput.setAttribute("aria-label", `${keyInput.placeholder} value for ${keyInput.value || "empty key"}`));
  row.append(keyInput, valueInput, remove);
  container.append(row);
}

function getKeyValueRows(container) {
  return [...container.querySelectorAll(".key-value-row")].map((row) => {
    const [key, value] = row.querySelectorAll("input");
    return { key: key.value.trim(), value: value.value };
  }).filter((item) => item.key);
}

function setKeyValueRows(container, entries) {
  container.replaceChildren();
  for (const entry of entries) addKeyValueRow(container, entry.key, entry.value);
  if (!entries.length) addKeyValueRow(container);
}

function captureRequest() {
  return {
    method: elements.method.value,
    url: elements.url.value.trim(),
    params: getKeyValueRows(elements.params),
    headers: getKeyValueRows(elements.headers),
    body: elements.body.value
  };
}

function loadRequest(request) {
  elements.method.value = request.method;
  elements.url.value = request.url;
  elements.body.value = request.body;
  setKeyValueRows(elements.params, request.params);
  setKeyValueRows(elements.headers, request.headers);
  updateBodyAvailability();
  clearResponse();
}

function updateBodyAvailability() {
  const bodyAllowed = !["GET", "HEAD"].includes(elements.method.value);
  elements.body.disabled = !bodyAllowed;
  elements.bodyHint.textContent = bodyAllowed ? "Sent as raw text" : "Not used with GET or HEAD";
}

function renderSavedRequests() {
  elements.savedList.replaceChildren();
  if (!savedRequests.length) {
    const empty = document.createElement("li");
    empty.className = "empty-list";
    empty.textContent = "No saved requests yet";
    elements.savedList.append(empty);
    return;
  }
  for (const request of savedRequests) {
    const item = document.createElement("li");
    item.className = "saved-item";
    const method = document.createElement("span");
    method.className = "saved-method";
    method.textContent = request.method;
    const load = document.createElement("button");
    load.type = "button";
    load.className = "saved-load";
    load.textContent = request.name;
    load.title = request.name;
    load.addEventListener("click", () => {
      loadRequest(request);
      elements.requestName.value = request.name;
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-saved";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Delete ${request.name}`);
    remove.addEventListener("click", () => {
      savedRequests = savedRequests.filter((saved) => saved.id !== request.id);
      persistSavedRequests();
    });
    item.append(method, load, remove);
    elements.savedList.append(item);
  }
}

function clearResponse() {
  lastResponseBody = "";
  elements.responseBody.textContent = "Response content will appear here.";
  elements.responseHeaders.replaceChildren();
  elements.responseMeta.textContent = "Ready when you are";
  elements.responseMeta.className = "response-meta";
  elements.copy.disabled = true;
}

function showResponseTab(tab) {
  const showBody = tab === "body";
  elements.responseBody.classList.toggle("hidden", !showBody);
  elements.responseHeaders.classList.toggle("hidden", showBody);
  document.querySelector("#body-tab").classList.toggle("active", showBody);
  document.querySelector("#response-headers-tab").classList.toggle("active", !showBody);
  document.querySelector("#body-tab").setAttribute("aria-selected", String(showBody));
  document.querySelector("#response-headers-tab").setAttribute("aria-selected", String(!showBody));
}

function buildRequestUrl(urlValue, params) {
  const url = new URL(urlValue);
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }
  for (const param of params) url.searchParams.append(param.key, param.value);
  return url;
}

async function sendRequest() {
  showToast("");
  let requestUrl;
  try {
    if (!elements.url.value.trim()) throw new Error("Enter a request URL.");
    requestUrl = buildRequestUrl(elements.url.value.trim(), getKeyValueRows(elements.params));
  } catch (error) {
    showToast(error.message);
    return;
  }

  const method = elements.method.value;
  const headers = new Headers();
  try {
    for (const header of getKeyValueRows(elements.headers)) headers.append(header.key, header.value);
  } catch (error) {
    showToast(`Invalid request header: ${error.message}`);
    return;
  }

  const options = { method, headers };
  if (!["GET", "HEAD"].includes(method) && elements.body.value) options.body = elements.body.value;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);
  options.signal = controller.signal;
  elements.send.disabled = true;
  elements.send.textContent = "Sending…";
  elements.responseMeta.textContent = "Request in progress";
  elements.responseMeta.className = "response-meta";
  elements.responseBody.textContent = "Waiting for response…";
  elements.responseHeaders.replaceChildren();
  showResponseTab("body");

  const startedAt = performance.now();
  try {
    const response = await fetch(requestUrl, options);
    const body = await response.text();
    const elapsed = Math.round(performance.now() - startedAt);
    lastResponseBody = body;
    elements.responseBody.textContent = formatResponseBody(body, response.headers.get("content-type"));
    elements.responseMeta.textContent = `${response.status} ${response.statusText || ""} · ${elapsed} ms · ${formatBytes(new TextEncoder().encode(body).length)}`.trim();
    elements.responseMeta.className = `response-meta ${response.ok ? "success" : "error"}`;
    elements.copy.disabled = false;
    for (const [name, value] of response.headers) {
      const row = document.createElement("div");
      row.className = "response-header-row";
      const headerName = document.createElement("span");
      headerName.className = "response-header-name";
      headerName.textContent = name;
      const headerValue = document.createElement("span");
      headerValue.className = "response-header-value";
      headerValue.textContent = value;
      row.append(headerName, headerValue);
      elements.responseHeaders.append(row);
    }
    if (!elements.responseHeaders.childElementCount) {
      const empty = document.createElement("p");
      empty.className = "cors-notice";
      empty.textContent = "No response headers are available to this page.";
      elements.responseHeaders.append(empty);
    }
  } catch (error) {
    const message = error.name === "AbortError"
      ? "Request timed out after 30 seconds."
      : `Request failed. Check the URL, network, and API CORS settings. ${error.message}`;
    elements.responseMeta.textContent = "Request failed";
    elements.responseMeta.className = "response-meta error";
    elements.responseBody.textContent = message;
    lastResponseBody = "";
    elements.copy.disabled = true;
  } finally {
    window.clearTimeout(timeout);
    elements.send.disabled = false;
    elements.send.innerHTML = '<span aria-hidden="true">➤</span> Send';
  }
}

function formatResponseBody(body, contentType) {
  if (contentType && contentType.toLowerCase().includes("json")) {
    try { return JSON.stringify(JSON.parse(body), null, 2); } catch { return body; }
  }
  return body || "(empty response body)";
}

function formatBytes(bytes) {
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
}

elements.method.addEventListener("change", updateBodyAvailability);
document.querySelectorAll(".add-row").forEach((button) => {
  button.addEventListener("click", () => addKeyValueRow(button.dataset.list === "params" ? elements.params : elements.headers));
});
elements.send.addEventListener("click", sendRequest);
elements.url.addEventListener("keydown", (event) => {
  if (event.key === "Enter") sendRequest();
});
elements.saveForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = elements.requestName.value.trim();
  if (!name) return showToast("Enter a name to save this request.");
  const request = captureRequest();
  if (!request.url) return showToast("Add a URL before saving this request.");
  const existing = savedRequests.find((saved) => saved.name.toLowerCase() === name.toLowerCase());
  const record = { id: existing ? existing.id : crypto.randomUUID(), name, ...request };
  savedRequests = existing
    ? savedRequests.map((saved) => saved.id === existing.id ? record : saved)
    : [record, ...savedRequests];
  persistSavedRequests();
});
document.querySelector("#new-request").addEventListener("click", () => {
  elements.method.value = "GET";
  elements.url.value = "";
  elements.body.value = "";
  elements.requestName.value = "";
  setKeyValueRows(elements.params, []);
  setKeyValueRows(elements.headers, []);
  updateBodyAvailability();
  clearResponse();
  elements.url.focus();
});
document.querySelector("#clear-request").addEventListener("click", () => {
  elements.method.value = "GET";
  elements.url.value = "";
  elements.body.value = "";
  setKeyValueRows(elements.params, []);
  setKeyValueRows(elements.headers, []);
  elements.requestName.value = "";
  updateBodyAvailability();
  clearResponse();
});
document.querySelector("#body-tab").addEventListener("click", () => showResponseTab("body"));
document.querySelector("#response-headers-tab").addEventListener("click", () => showResponseTab("headers"));
elements.copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(lastResponseBody);
    showToast("Response body copied.");
  } catch (error) {
    showToast(`Could not copy response body: ${error.message}`);
  }
});

setKeyValueRows(elements.params, []);
setKeyValueRows(elements.headers, []);
updateBodyAvailability();
renderSavedRequests();
