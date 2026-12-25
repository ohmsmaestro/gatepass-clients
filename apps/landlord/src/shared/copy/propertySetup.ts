/**
 * Copy for 113 · Add property (AddProperty.dc.html), 114 · Property added (PropertyAdded.dc.html), 116 · Add unit (AddUnit.dc.html) and 117 · Unit added (UnitAdded.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const propertySetupCopy = {
  /** 113 · Add property (AddProperty.dc.html). */
  s113: {
    title: "Add property",
    intro: "Add a property your estate assigned to you.",
    // Not designed: edit mode (TICKETS LND-148).
    titleEdit: "Edit property",
    saveChanges: "Save changes",
    // Proposed: skeleton label.
    loading: "Loading property form",
    sectionProperty: "Property",
    nameLabel: "Property name",
    nameHint: "What your tenants call it",
    // Proposed.
    nameRequired: "Enter the property name",
    typeLabel: "Property type",
    estateLabel: "Estate",
    estateHint:
      "Set by your estate invite. Only units your estate assigned to you can be added.",
    streetLabel: "Street address",
    // Proposed.
    streetRequired: "Enter the street address",
    areaLabel: "Area / LGA",
    // Proposed.
    areaPlaceholder: "Choose",
    // Proposed.
    areaRequired: "Choose the area",
    stateLabel: "State",
    // Proposed.
    stateRequired: "Choose the state",
    // Proposed: the not-designed picker sheets.
    stateSheetTitle: "Choose state",
    areaSheetTitle: "Choose area / LGA",
    searchLabel: "Search",
    noMatch: (searchText: string) => `Nothing matches “${searchText}”`,
    sectionUnits: "Units",
    unitsNote: "You can add details like rent and bedrooms for each unit next.",
    unitCountLabel: "Number of units",
    unitCountDetail: (allocatedCount: number) =>
      `From your estate allocation: up to ${allocatedCount}`,
    decreaseUnitCount: "Decrease Number of units",
    increaseUnitCount: "Increase Number of units",
    namingLabel: "Name them",
    namingFlatNumbers: "Flat 1, 2…",
    namingLetters: "A, B…",
    namingCustom: "Custom",
    namingPreviewLabel: "Unit names preview",
    flatName: (unitNumber: number) => `Flat ${unitNumber}`,
    unitName: (unitMark: string | number) => `Unit ${unitMark}`,
    // Not designed: one name per unit for "Custom" (TICKETS LND-147).
    customNameLabel: (unitNumber: number) => `Unit ${unitNumber} name`,
    // Proposed.
    customNameRequired: "Enter a name for this unit",
    customNameDuplicate: "Another unit already has this name",
    // Proposed: the contract saves a unit's name with its details (116).
    customNamingHint:
      "Each name is saved when you add that unit’s rent and details.",
    // Proposed: edit mode, where count and naming are fixed.
    unitsFixedHint: "Units and their names can’t be changed here.",
    noUnitsLeft: (estateName: string) =>
      `Your estate hasn’t assigned you any more units. Ask ${estateName} to add them.`,
    // Proposed: the estate's name is unknown.
    noUnitsLeftNoEstate:
      "Your estate hasn’t assigned you any more units. Ask your estate to add them.",
    sectionOwnership: "Ownership",
    proofLabel: "Proof of ownership",
    proofNote: "your estate will check it",
    addProof: "Add proof of ownership",
    // Proposed.
    proofRequired: "Add proof of ownership",
    // Proposed: name of a proof saved earlier (edit mode).
    savedProofName: "Proof of ownership",
    photosLabel: "Photos (optional)",
    addPhotos: "Add photos",
    addPhotosDetail: "Up to 10 · shown to invited tenants",
    // Proposed: name of a photo saved earlier, for screen readers.
    photoName: (position: number) => `Photo ${position}`,
    managedTitle: "I manage this for an owner",
    managedDetail: "Rent settles to your payout account either way",
    save: "Save property",
    // Proposed: a server-side field error without its own words.
    fieldInvalid: "Check this field",
  },

  /** 114 · Property added (PropertyAdded.dc.html). */
  s114: {
    heading: (propertyName: string) => `${propertyName} is set up`,
    body: (unitCount: number) =>
      `${unitCount} ${unitCount === 1 ? "unit" : "units"} added. Invite tenants now, or do it later from each unit.`,
    address: "Address",
    units: "Units",
    unitsOfKind: (unitCount: number, isFlats: boolean) =>
      isFlats
        ? `${unitCount} ${unitCount === 1 ? "flat" : "flats"}`
        : // Proposed: property types other than a block of flats.
          `${unitCount} ${unitCount === 1 ? "unit" : "units"}`,
    rentRoll: "Rent roll",
    rentRollPerYear: (amount: string) => `${amount} / yr`,
    rentRollNotSet: "Set per unit next",
    inviteTenants: "Invite tenants",
    goToProperties: "Go to properties",
  },

  /** 116 · Add unit (AddUnit.dc.html). */
  s116: {
    title: "Add unit",
    // Proposed: skeleton label.
    loading: "Loading unit form",
    propertyLabel: "Property",
    nameLabel: "Unit name or number",
    nameHint: "Shown on passes, receipts and reminders",
    // Proposed.
    nameRequired: "Enter the unit name or number",
    typeLabel: "Unit type",
    // Proposed.
    typePlaceholder: "Choose",
    // Proposed.
    typeRequired: "Choose the unit type",
    // Proposed: the not-designed picker sheet.
    typeSheetTitle: "Unit type",
    /** PRD LND-OQ-22 (assumption). */
    unitTypes: [
      "Self-contain",
      "Mini flat",
      "1-bedroom flat",
      "2-bedroom flat",
      "3-bedroom flat",
      "4-bedroom flat",
      "5-bedroom flat",
      "Duplex",
      "Terrace",
      "Detached house",
      "Shop/office",
    ],
    bedrooms: "Bedrooms",
    bathrooms: "Bathrooms",
    toilets: "Toilets",
    decrease: (label: string) => `Decrease ${label}`,
    increase: (label: string) => `Increase ${label}`,
    furnishingLabel: "Furnishing",
    sectionRent: "Rent & charges",
    rentNote:
      "Tenants see these exact amounts in their invite. Changing them later needs the tenant to accept.",
    rentLabel: "Rent amount",
    // Proposed.
    rentRequired: "Enter the rent amount",
    frequencyLabel: "Rent is paid",
    serviceChargeLabel: "Service charge (optional)",
    serviceChargeSuffix: "/qtr",
    depositLabel: "Caution deposit (optional)",
    agencyFeeLabel: "Agency fee (optional)",
    legalFeeLabel: "Legal fee (optional)",
    // Proposed.
    amountInvalid: "Enter a valid amount",
    instalmentsTitle: "Allow instalments",
    instalmentsDetail: "Tenant pays in parts on fixed dates",
    instalmentCountLabel: "Number of instalments",
    // Proposed: preview under the instalment count.
    instalmentPreview: (partCount: number, largestPart: string) =>
      `${partCount} payments of up to ${largestPart}`,
    termsLocked:
      "This unit has a tenant. Use Propose new terms to change rent.",
    sectionMeters: "Meters",
    electricityLabel: "Electricity meter (optional)",
    // Proposed.
    meterInvalid: "Enter 11 to 13 digits",
    discoLabel: "DisCo",
    // Proposed.
    discoPlaceholder: "Choose",
    // Proposed: the not-designed picker sheet.
    discoSheetTitle: "DisCo",
    /** Electricity distribution companies; values are the platform's codes. */
    discos: {
      ABA: "Aba",
      ABUJA: "Abuja",
      BENIN: "Benin",
      EKO: "Eko",
      ENUGU: "Enugu",
      IBADAN: "Ibadan",
      IKEJA: "Ikeja",
      JOS: "Jos",
      KADUNA: "Kaduna",
      KANO: "Kano",
      PORT_HARCOURT: "Port Harcourt",
      YOLA: "Yola",
    },
    waterLabel: "Water meter (optional)",
    waterPlaceholder: "If the unit has one",
    sectionStatus: "Status",
    occupancyLabel: "Right now this unit is",
    vacant: "Vacant",
    occupied: "Occupied",
    photosLabel: "Photos (optional)",
    addPhotos: "Add unit photos",
    addPhotosDetail: "Up to 10",
    photoName: (position: number) => `Photo ${position}`,
    save: "Save unit",
    // Not designed: choosing which unit to set up (TICKETS LND-151).
    whichUnit: "Which unit?",
    allSetUp: "Every unit here is set up.",
    // Not designed: attaching another assigned unit from "Add unit" on 115
    // (gap G-16). Proposed strings.
    attachBody: (unitCount: number, propertyName: string) =>
      unitCount === 1
        ? `Your estate assigned you 1 more unit. Add it to ${propertyName}.`
        : `Your estate assigned you ${unitCount} more units. Add one to ${propertyName}.`,
    attachUnit: "Choose a unit to add",
    attachSheetTitle: "Add which unit?",
    attaching: "Adding the unit",
    // Not designed: 116 opened without a unit or a property (from 119's
    // empty state), so the property is chosen first.
    whichProperty: "Which property?",
    chooseProperty: "Choose property",
    chooseAnotherProperty: "Choose another property",
    noPropertyTitle: "Add a property first",
    noPropertyBody: "A unit belongs to a property your estate assigned to you.",
    addProperty: "Add property",
    // Proposed.
    chooseUnit: "Choose unit",
    fieldInvalid: "Check this field",
  },

  /** 117 · Unit added (UnitAdded.dc.html). */
  s117: {
    heading: (unitName: string) => `${unitName} is ready`,
    body: "Invite a tenant whenever you’re ready. Their invite will carry these terms.",
    unit: "Unit",
    furnishing: {
      UNFURNISHED: "unfurnished",
      SEMI_FURNISHED: "semi-furnished",
      FURNISHED: "furnished",
    },
    rent: "Rent",
    instalments: "Instalments",
    instalmentsUpTo: (instalmentCount: number) => `Up to ${instalmentCount}`,
    instalmentsNotAllowed: "Not allowed",
    inviteTenant: "Invite a tenant",
    inviteCurrentTenant: "Invite your current tenant",
    backToProperty: (propertyName: string) => `Back to ${propertyName}`,
    // Proposed: the property's name is unknown.
    backToProperties: "Back to properties",
  },
} as const;
