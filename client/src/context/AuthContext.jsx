import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  getProfile,
  loginUser,
  logoutUser,
  registerUser,
} from "../services/auth.service";
import { AuthContext } from "./authStore";
import { AUTH_EXPIRED_EVENT } from "../api/axios";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    try {
      const res = await getProfile();
      if (res?.user && res.user.isEmailVerified === true) {
        setUser(res.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await getProfile();
        if (!active) return;
        setUser(
          res?.user && res.user.isEmailVerified === true ? res.user : null
        );
      } catch {
        if (!active) return;
        setUser(null);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleAuthExpired = (event) => {
      const code = event?.detail?.code;
      setUser((prev) => {
        if (prev) {
          toast.error(
            code === "EMAIL_NOT_VERIFIED"
              ? "Please verify your email address before continuing."
              : "Your session has expired. Please sign in again.",
            { id: "session-expired" }
          );
        }
        return null;
      });
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  const login = async (data) => {
    const res = await loginUser(data);
    await checkAuth();
    return res;
  };

  // Registration requires OTP verification before any JWT or user session is created
  const register = async (data) => {
    return await registerUser(data);
  };

  const updateCredits = useCallback((nextCredits) => {
    if (typeof nextCredits !== "number" || Number.isNaN(nextCredits)) return;
    setUser((prev) => (prev ? { ...prev, credits: nextCredits } : prev));
  }, []);

  const updateUser = useCallback((nextUser) => {
    if (!nextUser) return;
    setUser(nextUser);
  }, []);

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        checkAuth,
        updateCredits,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
