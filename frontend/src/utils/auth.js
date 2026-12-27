export const AUTH_API_URL = "http://localhost:8081/api/auth/login";
export const AUTH_SESSION_KEY = "uttam_bakery_jwt_session";
export const CHEMBUR_ONLY_NUMBER = "55453867";

/**
 * Decode a JWT payload safely without external dependencies.
 */
export const parseJwtPayload = (token) => {
    if (!token || typeof token !== "string") return null;

    const parts = token.split(".");
    if (parts.length < 2) return null;

    try {
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64.padEnd(
            base64.length + ((4 - (base64.length % 4)) % 4),
            "="
        );
        return JSON.parse(atob(padded));
    } catch {
        return null;
    }
};

/**
 * Return true if the JWT has an exp claim that has already elapsed.
 */
export const isTokenExpired = (token) => {
    const payload = parseJwtPayload(token);
    if (!payload || typeof payload.exp !== "number") {
        return false;
    }
    return Date.now() >= payload.exp * 1000;
};

/**
 * Read the active session from sessionStorage and validate its JWT.
 */
export const getStoredSession = () => {
    try {
        const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
        if (!raw) return null;

        const parsed = JSON.parse(raw);
        if (!parsed?.token || isTokenExpired(parsed.token)) {
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            return null;
        }

        return parsed;
    } catch {
        sessionStorage.removeItem(AUTH_SESSION_KEY);
        return null;
    }
};

/**
 * Persist JWT session details into sessionStorage.
 */
export const saveSession = (sessionData) => {
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
};

/**
 * Remove JWT session details from sessionStorage.
 */
export const clearSession = () => {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
};

/**
 * Check whether the logged-in user is restricted exclusively to the Chembur module.
 */
export const isChemburOnlyUser = (session) => {
    const payload = parseJwtPayload(session?.token);
    const num = session?.number ?? payload?.number ?? "";
    return String(num).trim() === CHEMBUR_ONLY_NUMBER;
};

/**
 * Clear session and notify AuthProvider to redirect to the Login page.
 */
export const triggerForceLogout = () => {
    clearSession();
    window.dispatchEvent(new CustomEvent("auth:logout"));
};

/**
 * Wrapper around fetch that enforces an active JWT session and attaches the Bearer token.
 */
export const authFetch = async (url, options = {}) => {
    const session = getStoredSession();

    if (!session?.token) {
        triggerForceLogout();
        throw new Error("Session expired. Please login again.");
    }

    const headers = new Headers(options.headers || {});
    if (!headers.has("Authorization")) {
        headers.set("Authorization", `Bearer ${session.token}`);
    }

    const response = await fetch(url, {
        ...options,
        headers
    });

    if (response.status === 401 || response.status === 403) {
        triggerForceLogout();
        throw new Error("Session expired or unauthorized. Please login again.");
    }

    return response;
};
