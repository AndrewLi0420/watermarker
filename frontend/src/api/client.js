const BASE = "/api";

async function request(method, path, body, isForm = false) {
  const opts = { method, headers: {} };

  if (body && !isForm) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  } else if (isForm) {
    opts.body = body; // FormData
  }

  const res = await fetch(`${BASE}${path}`, opts);

  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const err = await res.json();
      msg = err.detail || JSON.stringify(err);
    } catch {}
    throw new Error(msg);
  }

  return res.json();
}

export const api = {
  listDocuments: () => request("GET", "/documents/"),
  getDocument: (id) => request("GET", `/documents/${id}`),
  deleteDocument: (id) => request("DELETE", `/documents/${id}`),

  uploadDocument: (formData) => request("POST", "/documents/", formData, true),

  applyWatermark: (id, methods) =>
    request("POST", `/documents/${id}/watermark`, { methods }),

  submitQuery: (question) =>
    request("POST", "/query/", { question }),
};
