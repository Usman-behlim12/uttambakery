import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState
} from "react";
import {
    AUTH_API_URL,
    clearSession,
    getStoredSession,
    isChemburOnlyUser,
    parseJwtPayload,
    saveSession
} from "../utils/auth";

const AuthContext = createContext(null);

/**
 * Provides JWT session state, login/logout actions, and automatic expiry handling.
 */
export const AuthProvider = ({ children }) => {
    const [session, setSession] = useState(() => getStoredSession());

    const logout = useCallback(() => {
        clearSession();
        setSession(null);
    }, []);

    // Listen for forced logout events triggered by expired/401 requests in any component
    useEffect(() => {
        const handleForceLogout = () => {
            clearSession();
            setSession(null);
        };

        window.addEventListener("auth:logout", handleForceLogout);
        return () => window.removeEventListener("auth:logout", handleForceLogout);
    }, []);

    // Automatically log out when the JWT exp timestamp elapses
    useEffect(() => {
        if (!session?.token) return undefined;

        const payload = parseJwtPayload(session.token);
        if (!payload || typeof payload.exp !== "number") return undefined;

        const remainingMs = payload.exp * 1000 - Date.now();
        if (remainingMs <= 0) {
            const immediateTimer = window.setTimeout(logout, 0);
            return () => window.clearTimeout(immediateTimer);
        }

        const timer = window.setTimeout(logout, remainingMs);
        return () => window.clearTimeout(timer);
    }, [session, logout]);

    const login = useCallback(async ({ name, number }) => {
        const cleanName = String(name || "").trim();
        const cleanNumber = String(number || "").trim();

        let response;
        try {
            response = await fetch(AUTH_API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: cleanName,
                    number: cleanNumber
                })
            });
        } catch {
            throw new Error(
                "Cannot reach backend server (http://localhost:8081). Please check if backend is running."
            );
        }

        let result = null;
        try {
            result = await response.json();
        } catch {
            result = null;
        }

        if (!response.ok || !result?.token) {
            if (response.status >= 500 && !result?.message) {
                throw new Error(
                    "Backend server error during login. Please check MySQL connection and login table."
                );
            }
            throw new Error(
                result?.message ||
                "Invalid name or number. Please check your login credentials."
            );
        }

        const nextSession = {
            token: result.token,
            name: result.name || cleanName,
            number: String(result?.number || cleanNumber).trim()
        };

        saveSession(nextSession);
        setSession(nextSession);

        return {
            session: nextSession,
            message: result.message || "Login Successfully"
        };
    }, []);

    const value = useMemo(
        () => ({
            session,
            isAuthenticated: Boolean(session?.token),
            isChemburOnly: isChemburOnlyUser(session),
            login,
            logout
        }),
        [session, login, logout]
    );

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }
    return context;
};
