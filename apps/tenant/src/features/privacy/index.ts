/**
 * Privacy, DataExport, DeleteAccount, RefundAccount, AccountDeleted, LegalDocument (60–63).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { AccountDeleted } from "./screens/AccountDeleted";
import { DataExport } from "./screens/DataExport";
import { DeleteAccount } from "./screens/DeleteAccount";
import { LegalDocument } from "./screens/LegalDocument";
import { Privacy } from "./screens/Privacy";
import { RefundAccount } from "./screens/RefundAccount";

export { DataExportConfirmSheet } from "./components/DataExportConfirmSheet";
export { PendingDeletionSheet } from "./components/PendingDeletionSheet";
export {
  forgetSignupDocuments,
  readSignupDocumentVersions,
} from "./hooks/useLegalDocument";
export { useRequestDataExport } from "./hooks/useRequestDataExport";

/** Route name → screen, for the routes this feature has built. */
export const privacyScreens = {
  Privacy,
  DataExportRequested: DataExport,
  DeleteAccount,
  RefundAccount,
  AccountDeleted,
  LegalDocument,
} as const;
