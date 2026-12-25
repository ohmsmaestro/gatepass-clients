/** Parameters of the reminder routes (126–127). */
export type RemindersRouteParameters = {
  Reminders: undefined;
  /** The saved schedule, so 127 renders without a request. */
  RemindersSaved: {
    daysBefore: number[];
    onDueDate: boolean;
    /** `null` when late reminders are off. */
    lateEveryDays: number | null;
    /** `null` when the landlord summary is off. */
    landlordSummaryAfterDays: number | null;
    channels: ("WHATSAPP" | "SMS" | "APP" | "EMAIL")[];
  };
};
