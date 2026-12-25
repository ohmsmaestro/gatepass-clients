import { useEffect, useRef } from "react";
import type { LiveFeedEvent, LiveFeedEventType } from "@/api/live-feed";
import RealtimeContext from "@/context/realtime-context";

/**
 * Hears the realtime events of the given types while the component is
 * mounted: `useTopic(["gate.event", "visit.updated"], (liveFeedEvent) =>
 * …)`. The handler may change between renders; the subscription does not.
 * Pass the types as a constant declared outside the component.
 */
export function useTopic(
  eventTypes: readonly LiveFeedEventType[],
  handleEvent: (liveFeedEvent: LiveFeedEvent) => void,
) {
  const { subscribe } = RealtimeContext.useContainer();
  const latestHandler = useRef(handleEvent);
  latestHandler.current = handleEvent;

  useEffect(
    () =>
      subscribe((liveFeedEvent) => {
        if (eventTypes.includes(liveFeedEvent.type)) {
          latestHandler.current(liveFeedEvent);
        }
      }),
    [subscribe, eventTypes],
  );
}

/**
 * Runs after the realtime connection comes back, when events may have been
 * missed: `useResync(() => void listRequest.makeRequest())`.
 */
export function useResync(handleResync: () => void) {
  const { subscribeToResync } = RealtimeContext.useContainer();
  const latestHandler = useRef(handleResync);
  latestHandler.current = handleResync;

  useEffect(
    () => subscribeToResync(() => latestHandler.current()),
    [subscribeToResync],
  );
}
