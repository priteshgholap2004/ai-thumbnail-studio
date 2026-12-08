import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { Toaster } from "react-hot-toast";

import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider } from "./context/AuthContext";
import { ThumbnailProvider } from "./context/ThumbnailContext";
import { CreatorProvider } from "./context/CreatorContext";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <ThumbnailProvider>
          <CreatorProvider>
            <App />
            <Toaster
              position="top-right"
              reverseOrder={false}
              toastOptions={{
                duration: 3500,
                style: {
                  background: "var(--surface-raised)",
                  color: "var(--foreground)",
                  border: "1px solid var(--border)",
                  boxShadow: "var(--shadow-popover)",
                  borderRadius: "var(--radius-md)",
                  fontSize: "13px",
                  fontWeight: 500,
                },
                success: {
                  iconTheme: {
                    primary: "var(--success)",
                    secondary: "var(--surface-raised)",
                  },
                },
                error: {
                  iconTheme: {
                    primary: "var(--danger)",
                    secondary: "var(--surface-raised)",
                  },
                },
              }}
            />
          </CreatorProvider>
        </ThumbnailProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
);
