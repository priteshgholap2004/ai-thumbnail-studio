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
      if (res) {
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
        setUser(res ? res.user : null);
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
    const handleAuthExpired = () => {
      setUser((prev) => {
        if (prev) {
          toast.error("Your session has expired. Please sign in again.", {
            id: "session-expired",
          });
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

  const register = async (data) => {
    const res = await registerUser(data);
    await checkAuth();
    return res;
  };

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
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
