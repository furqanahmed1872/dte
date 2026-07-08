"use client";

import React, { createContext, useContext, useEffect, useReducer } from "react";
import { clearSession, getStoredUser, getToken, saveSession } from "@/lib/auth/token";
import type { AuthAction, AuthState, User } from "@/lib/auth/auth.types";

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case "AUTH_START":
      return { ...state, isLoading: true, error: null };
    case "AUTH_SUCCESS":
      return {
        ...state,
        user: action.payload.user,
        accessToken: action.payload.accessToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };
    case "AUTH_ERROR":
      return { ...state, isLoading: false, error: action.payload };
    case "AUTH_LOGOUT":
      return { ...initialState, isLoading: false };
    case "RESTORE_SESSION":
      return {
        ...state,
        user: action.payload.user,
        accessToken: action.payload.accessToken,
        isAuthenticated: true,
        isLoading: false,
      };
    case "CLEAR_ERROR":
      return { ...state, error: null };
    default:
      return state;
  }
}

interface AuthContextValue extends AuthState {
  dispatch: React.Dispatch<AuthAction>;
  login: (accessToken: string, user: User) => void;
  logout: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Restore session on mount
  useEffect(() => {
    const token = getToken();
    const user = getStoredUser();

    if (token && user) {
      dispatch({ type: "RESTORE_SESSION", payload: { accessToken: token, user } });
    } else {
      dispatch({ type: "AUTH_LOGOUT" });
    }
  }, []);

  function login(accessToken: string, user: User) {
    saveSession(accessToken, user);
    dispatch({ type: "AUTH_SUCCESS", payload: { accessToken, user } });
  }

  function logout() {
    clearSession();
    dispatch({ type: "AUTH_LOGOUT" });
  }

  function clearError() {
    dispatch({ type: "CLEAR_ERROR" });
  }

  return (
    <AuthContext.Provider value={{ ...state, dispatch, login, logout, clearError }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used inside <AuthProvider>");
  return ctx;
}
