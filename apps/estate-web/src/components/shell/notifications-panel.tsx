import { useOverlay } from "@/components/hooks/use-overlay";
import DesignScreenNote from "@/components/placeholder/design-screen-note";
import { Drawer } from "@/components/ui/drawer";
import { globalOverlays } from "@/routes/route-map";

const PANEL_VALUE = "notifications";

/** `?panel=notifications`: right drawer, 440 px, over the current page. */
const NotificationsPanel = () => {
  const panel = useOverlay("panel");
  const overlayState = globalOverlays.find(
    (globalOverlay) => globalOverlay.value === PANEL_VALUE,
  );

  return (
    <Drawer
      isOpen={panel.value === PANEL_VALUE}
      onClose={panel.close}
      title="Notifications"
      dimensions="sm"
    >
      <DesignScreenNote
        designScreen={overlayState?.designScreen ?? null}
        component={overlayState?.component}
      />
    </Drawer>
  );
};

export default NotificationsPanel;
