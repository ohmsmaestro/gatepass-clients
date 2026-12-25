/** Parameters of the caretaker routes (138–139). */
export type TeamRouteParameters = {
  Caretakers: undefined;
  /**
   * The invited caretaker as `POST /landlord/caretakers` answered, with the
   * names of the chosen properties, so 139 renders without a request.
   */
  CaretakerInvited: {
    firstName: string;
    propertyNames: string[];
    permissions: ("RECORD_CASH" | "INVITE_TENANTS" | "SEE_LEDGER")[];
  };
};
