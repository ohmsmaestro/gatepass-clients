/** 157 · Request received (WebRequestSent.dc.html) */
import { Navigate, useNavigate } from "react-router-dom";
import { IS_DESIGN_PREVIEW } from "@/api/design-preview";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import { SuccessMark } from "@/components/auth/auth-marks";
import type { RegisterReceivedLocationState } from "@/components/auth/auth-navigation-state";
import { useLocationState } from "@/components/auth/auth-navigation-state";
import SummaryCard from "@/components/auth/summary-card";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import Button from "@/components/ui/button";
import { formatPhone } from "@/utils/functions/format";
import { SIGN_IN_PATH } from "@/utils/functions/navigation";

/** Design preview only: the artboard's shortcut for the approval email. */
const DESIGN_PREVIEW_APPROVAL_LINK = "/welcome/sample-approval";

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

const RegisterReceived = () => {
  useDocumentTitle("Request received");
  const navigate = useNavigate();
  const receivedState =
    useLocationState<RegisterReceivedLocationState>("reference");

  // Opened directly, without a request sent.
  if (receivedState === null) {
    return <Navigate to="/register" replace />;
  }

  const unitsLabel = `${receivedState.units.toLocaleString("en-NG")} ${receivedState.units === 1 ? "unit" : "units"}`;

  return (
    <AuthColumn dimension="lg">
      <SuccessMark />
      <AuthHeading title="Request received">
        We’ll call {firstNameOf(receivedState.requesterName)} on{" "}
        <span className="whitespace-nowrap">
          {formatPhone(receivedState.phone)}
        </span>{" "}
        to confirm {receivedState.estateName}, then email a link to set your
        password.
      </AuthHeading>

      <SummaryCard
        rows={[
          {
            label: "Reference",
            value: receivedState.reference,
            isStrong: true,
          },
          {
            label: "Estate",
            value: `${receivedState.estateName} · ${unitsLabel}`,
          },
          { label: "Usually within", value: "1 working day" },
        ]}
      />

      {IS_DESIGN_PREVIEW ? (
        <Button
          variant="outline"
          dimension="md"
          isBlock
          onClick={() => navigate(DESIGN_PREVIEW_APPROVAL_LINK)}
        >
          Open the approval email
        </Button>
      ) : (
        <Button
          variant="outline"
          dimension="md"
          isBlock
          onClick={() => navigate(SIGN_IN_PATH)}
        >
          Back to sign in
        </Button>
      )}
    </AuthColumn>
  );
};

export default RegisterReceived;
