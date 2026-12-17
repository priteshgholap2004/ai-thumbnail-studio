import api from "../api/axios";

export const getPlannerItems = async () => {
  const response = await api.get("/planner");
  return response.data;
};

export const createPlannerItem = async (payload) => {
  const response = await api.post("/planner", payload);
  return response.data;
};

export const updatePlannerItem = async (id, payload) => {
  const response = await api.patch(`/planner/${id}`, payload);
  return response.data;
};

export const deletePlannerItem = async (id) => {
  const response = await api.delete(`/planner/${id}`);
  return response.data;
};
