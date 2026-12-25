import { useOverlay } from "@/components/hooks/use-overlay";
import { NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Modal, type ModalDimensions } from "@/components/ui/modal";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import {
  type OverlayParameterName,
  type OverlayState,
  formatDesignScreenLabel,
} from "@/routes/route-map";
import DesignScreenNote from "./design-screen-note";

const SAMPLE_RECORD_ID = "sample";

/** The value put in the URL: a `:name` value stands for a record id. */
function overlayUrlValue(overlayState: OverlayState): string {
  return overlayState.value?.startsWith(":")
    ? SAMPLE_RECORD_ID
    : (overlayState.value ?? "");
}

function overlayAddress(overlayState: OverlayState): string {
  return overlayState.parameter
    ? `?${overlayState.parameter}=${overlayState.value}`
    : "no URL change";
}

function overlayTitle(overlayState: OverlayState): string {
  return overlayState.designScreen
    ? overlayState.designScreen.title
    : (overlayState.note ?? "Overlay");
}

function modalDimensionsFor(width: number | null): ModalDimensions {
  if (width === null || width <= 460) {
    return "md";
  }
  if (width <= 500) {
    return "lg";
  }
  return width <= 580 ? "xl" : "2xl";
}

interface OverlayStatesProps {
  overlays: readonly OverlayState[];
}

/**
 * Lists a page's overlay states and opens each as a placeholder drawer or
 * modal from its query parameter, exactly as the real overlay will open.
 */
const OverlayStates = ({ overlays }: OverlayStatesProps) => {
  const overlayControls: Record<
    OverlayParameterName,
    ReturnType<typeof useOverlay>
  > = {
    modal: useOverlay("modal"),
    drawer: useOverlay("drawer"),
    panel: useOverlay("panel"),
    visit: useOverlay("visit"),
    assign: useOverlay("assign"),
  };

  const openOverlay = overlays.find(
    (overlayState) =>
      overlayState.parameter !== null &&
      overlayState.parameter !== "panel" &&
      overlayControls[overlayState.parameter].value ===
        overlayUrlValue(overlayState),
  );

  function showOverlay(overlayState: OverlayState) {
    if (overlayState.parameter === null) {
      NotifySuccess(
        overlayState.designScreen
          ? formatDesignScreenLabel(overlayState.designScreen)
          : overlayTitle(overlayState),
      );
      return;
    }
    overlayControls[overlayState.parameter].open(overlayUrlValue(overlayState));
  }

  function closeOpenOverlay() {
    if (openOverlay?.parameter) {
      overlayControls[openOverlay.parameter].close();
    }
  }

  return (
    <>
      <Table>
        <TableHead>
          <tr>
            <TableHeadItem first>Overlay state</TableHeadItem>
            <TableHeadItem>Kind</TableHeadItem>
            <TableHeadItem>URL state</TableHeadItem>
            <TableHeadItem last>Open</TableHeadItem>
          </tr>
        </TableHead>
        <TableBody>
          {overlays.map((overlayState) => (
            <TableRow
              key={`${overlayState.parameter}-${overlayState.value}-${overlayState.component}`}
            >
              <TableCell first className="whitespace-normal">
                {overlayState.designScreen
                  ? formatDesignScreenLabel(overlayState.designScreen)
                  : overlayState.note}
                {overlayState.designScreen ? null : (
                  <StatusBadge
                    status="NOT_DESIGNED"
                    tone="warning"
                    label="Not designed"
                    className="ml-2"
                  />
                )}
              </TableCell>
              <TableCell>
                {overlayState.kind}
                {overlayState.width ? ` · ${overlayState.width} px` : ""}
              </TableCell>
              <TableCell className="font-figure">
                {overlayAddress(overlayState)}
              </TableCell>
              <TableCell last>
                <Button
                  variant="outline"
                  dimension="sm"
                  onClick={() => showOverlay(overlayState)}
                >
                  {overlayState.kind === "toast" ? "Show" : "Open"}
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {openOverlay?.kind === "drawer" ? (
        <Drawer
          isOpen
          onClose={closeOpenOverlay}
          title={overlayTitle(openOverlay)}
          dimensions={openOverlay.width === 440 ? "sm" : "md"}
          footer={
            <Button variant="outline" dimension="md" onClick={closeOpenOverlay}>
              Close
            </Button>
          }
        >
          <DesignScreenNote
            designScreen={openOverlay.designScreen}
            notDesignedNote={openOverlay.note}
            component={openOverlay.component}
          />
        </Drawer>
      ) : null}

      {openOverlay && openOverlay.kind !== "drawer" ? (
        <Modal
          isOpen
          onClose={closeOpenOverlay}
          title={overlayTitle(openOverlay)}
          dimensions={modalDimensionsFor(openOverlay.width)}
          footer={
            <Button variant="outline" dimension="md" onClick={closeOpenOverlay}>
              Close
            </Button>
          }
        >
          <DesignScreenNote
            designScreen={openOverlay.designScreen}
            notDesignedNote={openOverlay.note}
            component={openOverlay.component}
          />
        </Modal>
      ) : null}
    </>
  );
};

export default OverlayStates;
