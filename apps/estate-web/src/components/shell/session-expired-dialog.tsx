/** not designed: warning before the expiry redirect while a form holds unsaved values (EST-032). */
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import AuthContext from "@/context/auth-context";

/**
 * Shown when the session has expired while a form on the page is dirty.
 * The values are not kept across sign-in, so the user can stay to copy
 * them; without unsaved values the console goes straight to sign-in.
 */
const SessionExpiredDialog = () => {
  const {
    isSessionExpiryPending,
    confirmSessionExpiry,
    postponeSessionExpiry,
  } = AuthContext.useContainer();

  return (
    <Modal
      isOpen={isSessionExpiryPending}
      onClose={postponeSessionExpiry}
      title="You were signed out"
      description="What you’ve typed on this page isn’t saved, and it won’t be here after you sign in. Copy anything you need first."
      dimensions="md"
      footer={
        <>
          <Button
            variant="outline"
            dimension="md"
            onClick={postponeSessionExpiry}
          >
            Stay on this page
          </Button>
          <Button
            variant="primary"
            dimension="md"
            onClick={confirmSessionExpiry}
          >
            Sign in
          </Button>
        </>
      }
    />
  );
};

export default SessionExpiredDialog;
