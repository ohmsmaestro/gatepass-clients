import {
  Bars3Icon,
  BellIcon,
  MagnifyingGlassIcon,
  QuestionMarkCircleIcon,
  SpeakerWaveIcon,
  SpeakerXMarkIcon,
} from "@heroicons/react/24/outline";
import { useNavigate } from "react-router-dom";
import { useAlertToneMute } from "@/components/hooks/use-emergency-tone";
import { useOverlay } from "@/components/hooks/use-overlay";
import IconButton from "@/components/ui/icon-button";
import LiveCountsContext from "@/context/live-counts-context";
import Breadcrumb from "./breadcrumb";

interface HeaderProps {
  onOpenMobileNavigation: () => void;
}

const IS_APPLE_PLATFORM =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Top bar, 52 px: breadcrumb on the left; search trigger, Help and the
 * notifications bell on the right. While an emergency alert is open a
 * mute control for its tone sits before Help.
 */
const Header = ({ onOpenMobileNavigation }: HeaderProps) => {
  const navigate = useNavigate();
  const panel = useOverlay("panel");
  const { unreadNotifications, activeEmergency } =
    LiveCountsContext.useContainer();
  const alertTone = useAlertToneMute();

  const notificationsLabel =
    unreadNotifications > 0
      ? `Notifications, ${unreadNotifications} unread`
      : "Notifications";

  return (
    <header className="flex h-topbar shrink-0 items-center justify-between gap-4 border-b border-line bg-white px-4 lg:px-7">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          aria-label="Open navigation"
          onClick={onOpenMobileNavigation}
          className="h-11 w-11 lg:hidden"
        >
          <Bars3Icon className="h-5 w-5" aria-hidden="true" />
        </IconButton>
        <Breadcrumb />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => panel.open("search")}
          className="hidden h-8 w-[280px] items-center gap-2 rounded border border-line bg-paper-side px-2.5 text-base text-content-muted hover:bg-line-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:flex"
        >
          <MagnifyingGlassIcon className="h-4 w-4" aria-hidden="true" />
          <span className="flex-1 text-left">Search</span>
          <kbd className="rounded-sm border border-line bg-white px-1.5 font-body text-tiny text-content-secondary">
            {IS_APPLE_PLATFORM ? "⌘K" : "Ctrl K"}
          </kbd>
        </button>
        <IconButton
          aria-label="Search"
          onClick={() => panel.open("search")}
          className="sm:hidden"
        >
          <MagnifyingGlassIcon
            className="h-[18px] w-[18px]"
            aria-hidden="true"
          />
        </IconButton>
        {activeEmergency ? (
          // not designed: the mute control of the emergency alert tone
          // (EST-017). It shows only while an emergency alert is open.
          <IconButton
            aria-label={
              alertTone.isMuted
                ? // Proposed copy
                  "Turn the alert sound on"
                : // Proposed copy
                  "Mute the alert sound"
            }
            aria-pressed={alertTone.isMuted}
            onClick={() => alertTone.setIsMuted(!alertTone.isMuted)}
          >
            {alertTone.isMuted ? (
              <SpeakerXMarkIcon
                className="h-[18px] w-[18px]"
                aria-hidden="true"
              />
            ) : (
              <SpeakerWaveIcon
                className="h-[18px] w-[18px]"
                aria-hidden="true"
              />
            )}
          </IconButton>
        ) : null}
        <IconButton aria-label="Help" onClick={() => navigate("/help")}>
          <QuestionMarkCircleIcon
            className="h-[18px] w-[18px]"
            aria-hidden="true"
          />
        </IconButton>
        <IconButton
          aria-label={notificationsLabel}
          onClick={() => panel.open("notifications")}
        >
          <BellIcon className="h-[18px] w-[18px]" aria-hidden="true" />
          {unreadNotifications > 0 ? (
            <span
              className="absolute right-1.5 top-1.5 h-2 w-2 rounded-pill border-2 border-white bg-danger-badge"
              aria-hidden="true"
            />
          ) : null}
        </IconButton>
      </div>
    </header>
  );
};

export default Header;
