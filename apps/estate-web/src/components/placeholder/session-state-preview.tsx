import { useFormik } from "formik";
import { useState } from "react";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import Button from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import Input from "@/components/ui/input";
import AuthContext from "@/context/auth-context";

/** What a browser reports when a page file is gone after a release. */
const SAMPLE_CHUNK_LOAD_MESSAGE =
  "Failed to fetch dynamically imported module (design preview)";

const FailedPageFile = (): never => {
  throw new TypeError(SAMPLE_CHUNK_LOAD_MESSAGE);
};

/**
 * Design preview only: opens the session states the design does not draw
 * (EST-032), which otherwise need a backend to reach. The field is a form
 * with unsaved values once it is typed in; "End the session" does what a
 * failed refresh does; "Fail a page file" does what a release does to a tab
 * opened before it.
 */
const SessionStatePreview = () => {
  const { expireSession } = AuthContext.useContainer();
  const [hasFailedPageFile, setHasFailedPageFile] = useState(false);
  const formik = useFormik({
    initialValues: { sampleNote: "" },
    onSubmit: () => undefined,
  });
  useUnsavedChanges(formik.dirty);

  if (hasFailedPageFile) {
    return <FailedPageFile />;
  }

  return (
    <Card>
      <CardHeader
        title="Session states (design preview)"
        subtitle="Not designed: the expiry warning for an unsaved form, and the reload prompt after a release."
      />
      <form
        onSubmit={formik.handleSubmit}
        className="flex flex-wrap items-end gap-3"
        noValidate
      >
        <div className="w-full max-w-[320px]">
          <Input
            id="sampleNote"
            type="text"
            label="Sample form field"
            dimension="md"
            {...formik.getFieldProps("sampleNote")}
          />
        </div>
        <Button variant="outline" dimension="md" onClick={expireSession}>
          End the session
        </Button>
        <Button
          variant="outline"
          dimension="md"
          onClick={() => setHasFailedPageFile(true)}
        >
          Fail a page file
        </Button>
      </form>
      <p className="mt-3 text-sm text-content-muted">
        {formik.dirty
          ? "The form has unsaved values: ending the session asks first."
          : "The form is untouched: ending the session goes straight to sign-in."}
      </p>
    </Card>
  );
};

export default SessionStatePreview;
