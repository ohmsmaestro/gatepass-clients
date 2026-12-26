/**
 * Copy for 112 · Properties (Properties.dc.html) and 115 · Property (PropertyDetail.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const propertiesCopy = {
  s112: {
    title: "Properties",
    summary: (propertyCount: number, unitCount: number) =>
      `${propertyCount} ${propertyCount === 1 ? "property" : "properties"} · ${unitCount} ${unitCount === 1 ? "unit" : "units"}`,
    add: "Add",
    addProperty: "Add property",
    portfolio: "Portfolio",
    portfolioOccupancy: "Portfolio occupancy",
    percent: (percent: number) => `${percent}%`,
    unitsOccupied: (occupiedCount: number, unitCount: number) =>
      `${occupiedCount} of ${unitCount} units occupied`,
    occupied: "Occupied",
    vacant: "Vacant",
    rentPerYear: "Rent per year",
    searchPlaceholder: "Search property, unit or tenant",
    noMatch: (searchText: string) =>
      `No property, unit or tenant matches “${searchText}”.`,
    address: (street: string, areaLga: string) => `${street}, ${areaLga}`,
    occupiedOfUnits: (occupiedCount: number, unitCount: number) =>
      `${occupiedCount} / ${unitCount}`,
    rentRoll: "Rent roll",
    owing: "Owing",
    vacantCount: (vacantCount: number) => `${vacantCount} vacant`,
    fullyLet: "Fully let",
    // Proposed: a property whose units are not known yet.
    noUnits: "No units",
    fillVacantUnits: (vacantCount: number) =>
      vacantCount === 1
        ? "Fill your vacant unit"
        : `Fill your ${vacantCount} vacant units`,
    fillVacantUnitsDetail: "Send an invite and the tenant joins on Gatepass",
    emptyTitle: "No properties yet",
    // Proposed.
    emptyBody: "Add a property your estate assigned to you.",
    // Proposed: a caretaker with no property assigned.
    emptyCaretakerBody: "The landlord has not given you a property yet.",
    // Proposed: accessibility label of a property card.
    propertyLabel: (name: string, address: string) => `${name}, ${address}`,
    loading: "Loading properties",
  },

  s115: {
    editProperty: "Edit property",
    overview: (propertyName: string) => `${propertyName} overview`,
    location: (street: string, areaLga: string, propertyType: string) =>
      `${street}, ${areaLga} · ${propertyType}`,
    collectedCycle: (cycleLabel: string) => `Collected · ${cycleLabel}`,
    // Proposed: the cycle is not known.
    collected: "Collected",
    percent: (percent: number) => `${percent}%`,
    // The artboard says "of ₦9.6m rent roll"; the figure is what falls due
    // in the cycle, so it is named as on the dashboard. The yearly rent
    // roll is on the property card (112).
    ofExpected: (expected: string) => `of ${expected} expected`,
    percentCollected: (percent: number) => `${percent}% collected`,
    units: "Units",
    occupied: "Occupied",
    vacant: "Vacant",
    propertyActions: "Property actions",
    addUnit: "Add unit",
    invites: "Invites",
    reminders: "Reminders",
    caretaker: "Caretaker",
    letCount: (occupiedCount: number, unitCount: number) =>
      `${occupiedCount} of ${unitCount} let`,
    tenantAndBedrooms: (tenantName: string, bedrooms: string) =>
      `${tenantName} · ${bedrooms}`,
    vacantUnit: (bedrooms: string, rent: string) =>
      `Vacant · ${bedrooms} · ${rent}`,
    vacantUnitNoRent: (bedrooms: string) => `Vacant · ${bedrooms}`,
    /** "₦1.8m a year". */
    rentPer: {
      YEARLY: (amount: string) => `${amount} a year`,
      QUARTERLY: (amount: string) => `${amount} a quarter`,
      MONTHLY: (amount: string) => `${amount} a month`,
    },
    invite: "Invite",
    // Proposed: accessibility label of the vacant row's pill.
    inviteToUnit: (unitName: string) => `Invite a tenant to ${unitName}`,
    addRentAndDetails: "Add rent and details",
    invitePending: "Invite pending",
    // Proposed: an occupied unit shown without its tenant or rent.
    occupiedUnit: (bedrooms: string) => `Occupied · ${bedrooms}`,
    // Proposed: a property with no units.
    noUnitsTitle: "No units yet",
    caretakerSummary: (firstName: string, permissions: string) =>
      permissions.length > 0 ? `${firstName} · ${permissions}` : firstName,
    // Proposed: an invited caretaker who has not joined.
    caretakerPending: (firstName: string) => `${firstName} · invited`,
    addCaretaker: "Add a caretaker",
    remindersFootnote:
      "Rent reminders go out automatically for every occupied unit.",
    seeSchedule: "See the schedule",
    ownershipBeingChecked: "Ownership being checked",
    ownershipRejected:
      "Your proof of ownership was not accepted. Upload a new one.",
    // Proposed: confirmation after the edit form of 113.
    propertyUpdated: "Property updated",
    loading: "Loading property",
  },
} as const;
