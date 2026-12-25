import { ResultScreen } from "@gatepass/mobile-ui";
import { Component, type ErrorInfo, type ReactNode } from "react";
import { copy } from "../copy/en";
import { reportCrash } from "../lib/crashReport";

interface RootErrorBoundaryProps {
  children: ReactNode;
}

interface RootErrorBoundaryState {
  hasFailed: boolean;
  /** Changes on "Restart", so the whole tree below is mounted again. */
  restartCount: number;
}

/**
 * Catches an error thrown while drawing any screen (TEN-119): "Something
 * went wrong" with "Restart", which mounts the app's tree again from the
 * start. The session is kept (it lives in stores outside the tree), so the
 * user comes back behind the lock screen, not at sign-in. The error is
 * handed to the crash reporter (lib/crashReport.ts).
 *
 * A class because React offers error boundaries only as class components.
 */
export class RootErrorBoundary extends Component<
  RootErrorBoundaryProps,
  RootErrorBoundaryState
> {
  override state: RootErrorBoundaryState = {
    hasFailed: false,
    restartCount: 0,
  };

  static getDerivedStateFromError(): Partial<RootErrorBoundaryState> {
    return { hasFailed: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    reportCrash(error, errorInfo.componentStack ?? undefined);
  }

  private readonly restart = (): void => {
    this.setState((currentState) => ({
      hasFailed: false,
      restartCount: currentState.restartCount + 1,
    }));
  };

  override render(): ReactNode {
    if (this.state.hasFailed) {
      return (
        <ResultScreen
          scheme="light"
          tone="deny"
          iconName="warning"
          heading={copy.foundation.errorBoundary.title}
          body={copy.foundation.errorBoundary.body}
          primaryAction={{
            label: copy.foundation.errorBoundary.restart,
            onPress: this.restart,
          }}
        />
      );
    }
    return (
      <RootErrorBoundaryTree key={this.state.restartCount}>
        {this.props.children}
      </RootErrorBoundaryTree>
    );
  }
}

/** Keyed wrapper: a new key throws the old tree away. */
function RootErrorBoundaryTree({ children }: { children: ReactNode }) {
  return children;
}
