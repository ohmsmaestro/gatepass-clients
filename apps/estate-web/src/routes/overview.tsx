/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html) */
import SetupStrip from "@/components/overview/setup-strip";
import DesignPlaceholderPage from "@/components/placeholder/design-placeholder-page";

/**
 * The set-up strip is built (EST-038); the dashboard under it is still the
 * design placeholder.
 */
const Overview = () => (
  <DesignPlaceholderPage pageKey="overview">
    <SetupStrip />
  </DesignPlaceholderPage>
);

export default Overview;
