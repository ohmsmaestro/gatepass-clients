/** 172 · Guards & gates (WebGuards.dc.html): a gate phone card. */
import {
  ArrowPathIcon,
  BoltIcon,
  DevicePhoneMobileIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { Gate } from "@/api/interfaces/settings";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { TableItemMenu } from "@/components/ui/table-item-menu";
import { formatDayAndMonth, formatTime } from "@/utils/functions/format";
import { shortGuardName } from "@/utils/functions/guards";

interface GatePhoneCardProps {
  gate: Gate;
  /** Opens 176 · Enrol a gate phone with this gate chosen. */
  onEnrol: (gateId: string) => void;
  /** Opens the "Phone lost or stolen" confirmation for this phone. */
  onRevoke: (deviceId: string) => void;
}

/** "Synced 2:20 pm", or "4 waiting · 1:52 pm" when entries are queued. */
function syncLabel(device: NonNullable<Gate["device"]>): string {
  const lastSync = device.lastSyncAt ? formatTime(device.lastSyncAt) : null;
  if (device.pendingEvents > 0) {
    return lastSync
      ? `${device.pendingEvents} waiting · ${lastSync}`
      : `${device.pendingEvents} waiting`;
  }
  return lastSync ? `Synced ${lastSync}` : "Not synced yet";
}

/**
 * One gate and its one enrolled phone: the model and the day it was
 * enrolled, whether it is online (the tile turns amber when it is not),
 * its battery, its last sync or the entries waiting on it, and who is
 * signed in. A gate without a phone says so and offers to enrol one. The
 * ellipsis holds "Phone lost or stolen".
 */
const GatePhoneCard = ({ gate, onEnrol, onRevoke }: GatePhoneCardProps) => {
  const { device } = gate;

  if (!device) {
    return (
      <div className="flex flex-col rounded-lg border border-dashed border-line-dashed bg-white p-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded bg-line-soft text-content-muted">
            <DevicePhoneMobileIcon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-md font-semibold text-content">
              {gate.name}
            </h3>
            <p className="text-sm text-content-secondary">No phone enrolled</p>
          </div>
        </div>
        <div className="mt-3 border-t border-line-soft pt-3">
          <Button
            variant="outline"
            dimension="sm"
            onClick={() => onEnrol(gate.id)}
          >
            Enrol a phone
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-line bg-white p-4">
      <div className="flex items-start gap-3">
        <span
          className={classNames(
            "inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded",
            device.online
              ? "bg-primary-100 text-primary-500"
              : "bg-warning-bg text-warning-fg",
          )}
        >
          <DevicePhoneMobileIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-md font-semibold text-content">
            {gate.name}
          </h3>
          <p className="truncate text-sm text-content-secondary">
            {device.model} · enrolled{" "}
            {formatDayAndMonth(`${device.enrolledOn}T12:00:00+01:00`)}
          </p>
        </div>
        <StatusBadge
          status={device.online ? "ONLINE" : "OFFLINE"}
          tone={device.online ? "success" : "warning"}
          label={device.online ? "Online" : "Offline"}
          hasDot
        />
        <TableItemMenu
          label={`Actions for the ${gate.name} phone`}
          actions={[
            {
              label: "Phone lost or stolen",
              tone: "danger",
              onSelect: () => onRevoke(device.id),
            },
          ]}
        />
      </div>
      <div className="mt-3 flex items-center gap-4 border-t border-line-soft pt-3 text-sm text-content-secondary">
        <span className="flex items-center gap-1 font-figure tabular-nums">
          <BoltIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only">Battery</span>
          {device.batteryPct === null ? "—" : `${device.batteryPct}%`}
        </span>
        <span className="flex min-w-0 items-center gap-1">
          <ArrowPathIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{syncLabel(device)}</span>
        </span>
        <span className="ml-auto shrink-0 font-semibold text-content">
          {gate.currentGuard ? (
            shortGuardName(gate.currentGuard.name)
          ) : (
            <span className="font-normal text-content-muted">
              No one signed in
            </span>
          )}
        </span>
      </div>
    </div>
  );
};

export default GatePhoneCard;
