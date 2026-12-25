import { lazy, Suspense, useEffect } from "react";
import { ToastContainer } from "react-toastify";
import ErrorBoundary from "@/components/ui/error-boundary";
import { CircleLoader } from "@/components/ui/loader";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import RealtimeContext from "@/context/realtime-context";

const loadAuthenticatedRouter = () =>
  import("./components/authenticated-router");
const AuthenticatedRouter = lazy(loadAuthenticatedRouter);
const UnauthenticatedRouter = lazy(
  () => import("./components/unauthenticated-router"),
);

const App = () => {
  const { status, isAuthenticated, user } = AuthContext.useContainer();

  useEffect(() => {
    if (isAuthenticated) {
      void loadAuthenticatedRouter();
    }
  }, [isAuthenticated]);

  // Switching estate takes the whole console down behind the loader, so
  // no page, stream or cached answer of the estate before it survives.
  if (status === "booting" || status === "switchingEstate") {
    return <CircleLoader />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<CircleLoader />}>
        <ToastContainer
          position="bottom-center"
          theme="dark"
          hideProgressBar
          newestOnTop={false}
          closeOnClick
          pauseOnFocusLoss
          draggable
          pauseOnHover
        />
        <div className="router flex min-h-screen w-full">
          {isAuthenticated && user ? (
            // The realtime stream lives exactly as long as the signed-in
            // console: signing out unmounts the provider and closes it.
            <RealtimeContext.Provider>
              <LiveCountsContext.Provider>
                <AuthenticatedRouter />
              </LiveCountsContext.Provider>
            </RealtimeContext.Provider>
          ) : (
            <UnauthenticatedRouter />
          )}
        </div>
      </Suspense>
    </ErrorBoundary>
  );
};

export default App;
