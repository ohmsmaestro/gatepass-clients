/**
 * The record a detail page is showing, for the top bar's breadcrumb:
 * "Palm Estate › People & property › Houses & units › House 12". The route
 * map knows the page ("Unit") but not the record, so the detail page
 * reports the record's name and its list once it has loaded
 * (`useRecordCrumb`), and the breadcrumb reads it from here.
 */
export interface RecordCrumb {
  /** The list the record belongs to: "Houses & units". */
  listLabel: string;
  /** Where that list lives: "/units". */
  listPath: string;
  /** The record's own name: "House 12". */
  recordName: string;
}

let currentRecordCrumb: RecordCrumb | null = null;
const recordCrumbListeners = new Set<() => void>();

export function setRecordCrumb(recordCrumb: RecordCrumb | null) {
  currentRecordCrumb = recordCrumb;
  for (const notifyListener of recordCrumbListeners) {
    notifyListener();
  }
}

export function subscribeToRecordCrumb(notifyListener: () => void) {
  recordCrumbListeners.add(notifyListener);
  return () => {
    recordCrumbListeners.delete(notifyListener);
  };
}

export function readRecordCrumb(): RecordCrumb | null {
  return currentRecordCrumb;
}
