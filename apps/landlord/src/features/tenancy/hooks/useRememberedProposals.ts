import type { Schema } from "@gatepass/api-client";
import { useEffect } from "react";
import { create } from "zustand";

type Proposal = Schema<"LandlordProposal">;

interface RememberedProposalsState {
  proposalsById: Record<string, Proposal>;
  rememberProposal: (proposal: Proposal) => void;
}

/**
 * Proposals this run of the app has seen, by id. Memory only. The contract
 * sends an open proposal with the terms in force and its
 * `parentProposalId`, but not the terms of the proposal it answers, so the
 * earlier side of a counter-proposal is only known while it is remembered
 * here.
 */
const useRememberedProposalsStore = create<RememberedProposalsState>()(
  (setState) => ({
    proposalsById: {},
    rememberProposal(proposal) {
      setState((state) =>
        state.proposalsById[proposal.id] === proposal
          ? state
          : {
              proposalsById: {
                ...state.proposalsById,
                [proposal.id]: proposal,
              },
            },
      );
    },
  }),
);

/**
 * Remembers the open proposal and answers the proposal it counters, or
 * `null` when it counters none or this run of the app never saw it.
 */
export function useParentProposal(
  proposal: Proposal | undefined,
): Proposal | null {
  const rememberProposal = useRememberedProposalsStore(
    (state) => state.rememberProposal,
  );
  useEffect(() => {
    if (proposal) {
      rememberProposal(proposal);
    }
  }, [proposal, rememberProposal]);
  const parentProposalId = proposal?.parentProposalId ?? null;
  return useRememberedProposalsStore((state) =>
    parentProposalId === null
      ? null
      : (state.proposalsById[parentProposalId] ?? null),
  );
}
