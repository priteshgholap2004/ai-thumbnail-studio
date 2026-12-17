import api from "../api/axios";

export const getAdminOverview = async () => {
  const response = await api.get("/admin/overview");
  return response.data;
};

export const getAdminUsers = async (search = "") => {
  const params = search.trim() ? { search: search.trim() } : undefined;
  const response = await api.get("/admin/users", { params });
  return response.data;
};

export const setAdminUserCredits = async (userId, credits) => {
  const response = await api.patch(`/admin/users/${userId}/credits`, {
    credits,
  });
  return response.data;
};

export const setAdminUserRole = async (userId, role) => {
  const response = await api.patch(`/admin/users/${userId}/role`, { role });
  return response.data;
};

export const getAdminUsage = async ({ category = "all", errorsOnly = false } = {}) => {
  const response = await api.get("/admin/usage", {
    params: {
      category,
      errorsOnly: errorsOnly ? "true" : "false",
    },
  });
  return response.data;
};
