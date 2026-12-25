import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";
import "./assets/styles/index.css";
import AuthContext from "./context/auth-context";
import EstateContext from "./context/estate-context";

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <AuthContext.Provider>
      <EstateContext.Provider>
        <App />
      </EstateContext.Provider>
    </AuthContext.Provider>
  </StrictMode>,
);
