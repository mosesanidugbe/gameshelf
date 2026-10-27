async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: "include",
    ...options,
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Something went wrong. Please try again.");
  }

  return data;
}

export async function getCurrentUser() {
  try {
    const data = await request("/api/auth/me");
    return data.user;
  } catch (error) {
    if (error.message === "Authentication required.") return null;
    throw error;
  }
}

export async function registerAccount({ email, password }) {
  return request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function loginAccount({ email, password }) {
  return request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
}

export async function logoutAccount() {
  return request("/api/auth/logout", { method: "POST" });
}
