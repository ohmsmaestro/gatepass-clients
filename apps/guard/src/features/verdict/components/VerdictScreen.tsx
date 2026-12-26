import type { ComponentProps } from "react";
import { useVerdictFeedback } from "../../../services/display/useVerdictFeedback";
import { VerdictScreen as VerdictScreenLayout } from "../../../ui/verdict/VerdictLayout";

/**
 * The verdict template (`ui/verdict/VerdictLayout`) with what the gate adds
 * to it: full brightness while it is in front and the haptic of its tone
 * (GRD-107). The layout itself stays props-only.
 */
export function VerdictScreen(
  props: ComponentProps<typeof VerdictScreenLayout>,
) {
  useVerdictFeedback(props.tone);
  return <VerdictScreenLayout {...props} />;
}
