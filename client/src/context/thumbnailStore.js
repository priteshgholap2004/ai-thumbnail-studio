import { createContext, useContext } from "react";

export const ThumbnailContext = createContext(null);

export const useThumbnail = () => useContext(ThumbnailContext);
