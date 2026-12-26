import { create } from "zustand";

interface ProposalUpdatesState {
  /** How many `proposal.updated` live messages arrived in this run of the app. */
  updateCount: number;
}

/**
 * Counts the live `proposal.updated` messages, so a screen that waits for
 * the landlord's answer to a suggestion (13 · Review your tenancy invite)
 * notices one without reading a proposal itself. Memory only.
 */
export const useProposalUpdatesStore = create<ProposalUpdatesState>()(() => ({
  updateCount: 0,
}));

export function noteProposalUpdated(): void {
  useProposalUpdatesStore.setState((proposalUpdates) => ({
    updateCount: proposalUpdates.updateCount + 1,
  }));
}
