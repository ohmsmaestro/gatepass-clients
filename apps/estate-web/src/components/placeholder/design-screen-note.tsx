import { StatusBadge } from "@/components/ui/status-badge";
import { type DesignScreen, formatDesignScreenLabel } from "@/routes/route-map";

interface DesignScreenNoteProps {
  designScreen: DesignScreen | null;
  /** Shown instead of the citation when the design does not draw this. */
  notDesignedNote?: string;
  /** File that will hold the real component. */
  component?: string;
}

/** Names the artboard a placeholder stands in for. */
const DesignScreenNote = ({
  designScreen,
  notDesignedNote,
  component,
}: DesignScreenNoteProps) => (
  <div className="space-y-2">
    <StatusBadge
      status={designScreen ? "PLACEHOLDER" : "NOT_DESIGNED"}
      tone={designScreen ? "success" : "warning"}
      label={designScreen ? "Design placeholder" : "Not designed"}
    />
    <p className="text-md font-semibold text-content">
      {designScreen
        ? formatDesignScreenLabel(designScreen)
        : (notDesignedNote ?? "Minimum state, built from existing patterns.")}
    </p>
    {designScreen && notDesignedNote ? (
      <p className="text-base text-content-secondary">{notDesignedNote}</p>
    ) : null}
    {component ? (
      <p className="text-sm text-content-muted">
        Will be built in <code className="font-figure">{component}</code>
      </p>
    ) : null}
  </div>
);

export default DesignScreenNote;
