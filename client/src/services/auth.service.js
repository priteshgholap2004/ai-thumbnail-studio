import api from "../api/axios";

export const registerUser = async (userData) => {
  const response = await api.post("/auth/register", userData);
  return response.data;
};

export const verifyEmailOtp = async ({ email, otp }) => {
  const response = await api.post("/auth/verify-email", { email, otp });
  return response.data;
};

export const resendVerificationOtp = async ({ email }) => {
  const response = await api.post("/auth/resend-otp", { email });
  return response.data;
};

export const loginUser = async (userData) => {
  const response = await api.post("/users/login", userData);
  return response.data;
};

export const logoutUser = async () => {
  const response = await api.post("/users/logout");
  return response.data;
};

export const getProfile = async () => {
  try {
    const response = await api.get("/users/profile");
    return response.data;
  } catch (error) {
    if (error.response?.status === 401 || error.response?.status === 403) {
      return null;
    }

    throw error;
  }
};

export const forgotPassword = async (email) => {
  const response = await api.post("/users/forgot-password", {
    email,
  });

  return response.data;
};

export const resetPassword = async (token, password, confirmPassword) => {
  const response = await api.post(`/users/reset-password/${token}`, {
    password,
    confirmPassword,
  });

  return response.data;
};

export const updateProfileName = async (name) => {
  const response = await api.patch("/users/profile", { name });
  return response.data;
};

export const changeUserPassword = async ({
  currentPassword,
  newPassword,
  confirmPassword,
}) => {
  const response = await api.post("/users/change-password", {
    currentPassword,
    newPassword,
    confirmPassword,
  });

  return response.data;
};

export const saveBrandKit = async (brandKit) => {
  const response = await api.patch("/users/brand-kit", brandKit);
  return response.data;
};

export const saveBrandKits = async (brandKits) => {
  const response = await api.patch("/users/brand-kits", { brandKits });
  return response.data;
};
