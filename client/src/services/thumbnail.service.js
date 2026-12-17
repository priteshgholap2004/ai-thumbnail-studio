import api from "../api/axios";

// Generate Thumbnail
export const generateThumbnail = async (data) => {
    const response = await api.post("/thumbnails/generate", data, {
        timeout: 110000,
    });
    return response.data;
};

// Get Active or Client-Matched Generation Job
export const getActiveGenerationJob = async (clientRequestId) => {
    const params = clientRequestId ? { clientRequestId } : undefined;
    const response = await api.get("/thumbnails/jobs/active", { params });
    return response.data;
};

// Get Specific Generation Job
export const getGenerationJob = async (jobId) => {
    const response = await api.get(`/thumbnails/jobs/${jobId}`);
    return response.data;
};

// Get User History
export const getThumbnailHistory = async () => {
    const response = await api.get("/thumbnails");
    return response.data;
};

// Delete Thumbnail
export const deleteThumbnail = async (id) => {
    const response = await api.delete(`/thumbnails/${id}`);
    return response.data;
};

// Toggle Favorite Thumbnail
export const toggleFavoriteThumbnail = async (id) => {
    const response = await api.patch(`/thumbnails/${id}/favorite`);
    return response.data;
};