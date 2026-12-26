import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app";
import "./assets/styles/index.css";
import AuthContext from "./context/auth-context";
import CacheContext from "./context/cache-context";
import EstateContext from "./context/estate-context";
import { startWebVitals } from "./utils/functions/web-vitals";

// Web vitals per route; does nothing while analytics has no keys.
startWebVitals();

createRoot(document.getElementById("app") as HTMLElement).render(
  <StrictMode>
    <AuthContext.Provider>
      <CacheContext.Provider>
        <EstateContext.Provider>
          <App />
        </EstateContext.Provider>
      </CacheContext.Provider>
    </AuthContext.Provider>
  </StrictMode>,
);
