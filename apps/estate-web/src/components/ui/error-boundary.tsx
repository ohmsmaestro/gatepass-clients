import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportThrownError } from "@/utils/functions/error-tracking";
import PageError from "./page-error";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  /** `null` while nothing has failed. */
  failure: { error: unknown } | null;
}

/**
 * Catches a failure outside the routers, such as a router file that could
 * not be loaded after a release, and shows the reload prompt instead of a
 * blank window. Failures inside a route are caught by the route itself
 * (`RouteError`), which keeps the shell on screen.
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failure: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { failure: { error } };
  }

  componentDidCatch(error: unknown, errorInformation: ErrorInfo) {
    reportThrownError(error, "boundary");
    if (import.meta.env.DEV) {
      console.error("The console failed to draw", error, errorInformation);
    }
  }

  render() {
    if (this.state.failure) {
      return <PageError error={this.state.failure.error} isFullPage />;
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
