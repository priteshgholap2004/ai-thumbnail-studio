import api from "../api/axios";

// Generate Titles
export const generateTitles = async (prompt) => {
  const response = await api.post(
    "/creator/titles",
    {
      prompt,
    },
    { timeout: 35000 }
  );

  return response.data;
};

// Generate Description
export const generateDescription = async (prompt) => {
  const response = await api.post(
    "/creator/description",
    {
      prompt,
    },
    { timeout: 35000 }
  );

  return response.data;
};

// Generate Tags
export const generateTags = async (prompt) => {
  const response = await api.post(
    "/creator/tags",
    {
      prompt,
    },
    { timeout: 35000 }
  );

  return response.data;
};

// Generate Complete Content Package
export const generateContentPackage = async (prompt) => {
  const response = await api.post(
    "/creator/package",
    {
      prompt,
    },
    { timeout: 40000 }
  );

  return response.data;
};