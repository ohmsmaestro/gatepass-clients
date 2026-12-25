import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";
import "./assets/styles/index.css";
import AuthContext from "./context/auth-context";

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <AuthContext.Provider>
      <App />
    </AuthContext.Provider>
  </StrictMode>,
);
