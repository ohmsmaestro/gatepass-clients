/** 159 · Let's set up Palm Estate (WebSetupWelcome.dc.html) */
import { useNavigate } from "react-router-dom";
import PageHeader from "@/components/layout/page-header";
import DesignPlaceholderPage from "@/components/placeholder/design-placeholder-page";
import Button from "@/components/ui/button";
import AuthContext from "@/context/auth-context";
import { OVERVIEW_PATH, markSetupSkipped } from "@/utils/functions/setup";

/**
 * The page header is built, with "Skip to overview" (EST-038); the
 * checklist and the cards under it are still the design placeholder.
 */
const Setup = () => {
  const navigate = useNavigate();
  const { membership } = AuthContext.useContainer();

  function skipToOverview() {
    if (membership) {
      markSetupSkipped(membership.estateId);
    }
    navigate(OVERVIEW_PATH);
  }

  return (
    <DesignPlaceholderPage
      pageKey="setup"
      header={
        <PageHeader
          title={`Let’s set up ${membership?.name ?? "your estate"}`}
          subtitle="Most estates finish in under an hour. Guards can start the day you add them."
          actions={
            <Button variant="outline" dimension="md" onClick={skipToOverview}>
              Skip to overview
            </Button>
          }
        />
      }
    />
  );
};

export default Setup;
