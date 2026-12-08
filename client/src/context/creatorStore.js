import { createContext, useContext } from "react";

export const CreatorContext = createContext(null);

export const useCreator = () => useContext(CreatorContext);
