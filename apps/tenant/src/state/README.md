Zustand stores owned by the tenant app: `signupFlow` (sign-up in progress, memory only), `pendingNavigation`; later `prefs`, `offlineQueue`, `pending`.
The session, app-lock and device-preference stores are shared and live in `@gatepass/mobile-shell`.
No server data is kept in a store.
