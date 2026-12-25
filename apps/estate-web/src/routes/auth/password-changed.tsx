/** 155 · Password changed (WebPasswordDone.dc.html) */
import { useNavigate } from "react-router-dom";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import { SuccessMark } from "@/components/auth/auth-marks";
import type { PasswordChangedLocationState } from "@/components/auth/auth-navigation-state";
import { useLocationState } from "@/components/auth/auth-navigation-state";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import Button from "@/components/ui/button";
import { SIGN_IN_PATH } from "@/utils/functions/navigation";

const PasswordChanged = () => {
  useDocumentTitle("Password changed");
  const navigate = useNavigate();
  const passwordChangedState = useLocationState<PasswordChangedLocationState>(
    "otherSessionsSignedOutCount",
  );
  const signedOutCount = passwordChangedState?.otherSessionsSignedOutCount ?? 0;

  return (
    <AuthColumn>
      <SuccessMark />
      <AuthHeading title="Password changed">
        {signedOutCount > 0
          ? `We signed you out of ${signedOutCount} other ${signedOutCount === 1 ? "computer" : "computers"} and emailed you a note about the change.`
          : "We emailed you a note about the change."}
      </AuthHeading>
      <Button
        variant="primary"
        dimension="md"
        isBlock
        onClick={() => navigate(SIGN_IN_PATH)}
      >
        Sign in
      </Button>
    </AuthColumn>
  );
};

export default PasswordChanged;
