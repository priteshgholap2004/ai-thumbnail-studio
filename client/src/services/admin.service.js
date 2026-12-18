import api from "../api/axios";

export const getAdminOverview = async () => {
  const response = await api.get("/admin/overview");
  return response.data;
};

export const getAdminUsers = async (params = {}) => {
  const query = typeof params === "string" ? { search: params } : { ...params };
  const clean = Object.fromEntries(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
  );
  const response = await api.get("/admin/users", { params: clean });
  return response.data;
};

export const getAdminUserHistory = async (userId) => {
  const response = await api.get(`/admin/users/${userId}/history`);
  return response.data;
};

export const suspendOrRestoreUser = async (userId, { suspended, reason }) => {
  const response = await api.patch(`/admin/users/${userId}/suspend`, {
    suspended,
    reason,
  });
  return response.data;
};

export const adjustAdminCredits = async ({
  userId,
  operation,
  amount,
  reason,
  idempotencyKey,
}) => {
  const response = await api.post("/admin/credits/adjust", {
    userId,
    operation,
    amount,
    reason,
    idempotencyKey,
  });
  return response.data;
};

export const setAdminUserCredits = async (userId, credits, reason = "") => {
  const response = await api.patch(`/admin/users/${userId}/credits`, {
    credits,
    reason,
  });
  return response.data;
};

export const setAdminUserRole = async (userId, role) => {
  const response = await api.patch(`/admin/users/${userId}/role`, { role });
  return response.data;
};

export const getAdminSubscriptions = async (params = {}) => {
  const response = await api.get("/admin/subscriptions", { params });
  return response.data;
};

export const getAdminPayments = async (params = {}) => {
  const response = await api.get("/admin/payments", { params });
  return response.data;
};

export const downloadAdminPaymentsCsv = async (status = "", mode = "") => {
  const params = {};
  if (status && status !== "all") params.status = status;
  if (mode && mode !== "all") params.mode = mode;
  const response = await api.get("/admin/payments/export", {
    params: Object.keys(params).length > 0 ? params : undefined,
    responseType: "blob",
  });
  const blobUrl = URL.createObjectURL(new Blob([response.data], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = "png-studios-test-payments.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
};

export const reconcileAdminSubscription = async (subscriptionId) => {
  const response = await api.post("/admin/payments/reconcile", {
    subscriptionId,
  });
  return response.data;
};

export const getAdminCreditsLedger = async (params = {}) => {
  const response = await api.get("/admin/credits/ledger", { params });
  return response.data;
};

export const getAdminGenerations = async (params = {}) => {
  const response = await api.get("/admin/generations", { params });
  return response.data;
};

export const getAdminAuditLogs = async (params = {}) => {
  const response = await api.get("/admin/audit-logs", { params });
  return response.data;
};

export const getAdminSettings = async () => {
  const response = await api.get("/admin/settings");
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
