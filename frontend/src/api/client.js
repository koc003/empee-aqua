export async function apiRequest(path, options = {}) {
  const { method = "GET", body, headers = {} } = options;

  const requestHeaders = {
    Accept: "application/json",
    ...headers,
  };

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const token = localStorage.getItem("empee_access_token");
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(
      "Could not connect to the server. Make sure the backend is running."
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      data?.error ||
      data?.message ||
      `Request failed (${response.status}). Please try again.`;
    throw new Error(message);
  }

  return data;
}

export function apiPost(path, body) {
  return apiRequest(path, { method: "POST", body });
}

export function apiGet(path) {
  return apiRequest(path, { method: "GET" });
}

export function apiPatch(path, body) {
  return apiRequest(path, { method: "PATCH", body });
}

export function apiPut(path, body) {
  return apiRequest(path, { method: "PUT", body });
}