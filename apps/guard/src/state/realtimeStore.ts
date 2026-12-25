import { create } from "zustand";

interface RealtimeStore {
  /** True while the STOMP subscription is up; polls slow down then. */
  isConnected: boolean;
  setConnected: (isConnected: boolean) => void;
}

export const useRealtimeStore = create<RealtimeStore>()((setState) => ({
  isConnected: false,
  setConnected: (isConnected) => setState({ isConnected }),
}));
