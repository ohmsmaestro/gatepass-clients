/** 169 · Gate 1 — incident detail (WebIncidentDetail.dc.html): "Add a note". */
import { useFormik } from "formik";
import { Card, CardHeader } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  INCIDENT_NOTE_MAXIMUM_LENGTH,
  type IncidentNoteValues,
  incidentNoteSchema,
} from "@/schema/incident";

interface AddNoteCardProps {
  isSending: boolean;
  /** Sends the note; resolves to whether it was saved. */
  onAddNote: (noteText: string) => Promise<boolean>;
}

/**
 * A note on what was done. It joins the timeline at once; the text stays
 * in the box when it could not be saved, so nothing typed is lost.
 */
const AddNoteCard = ({ isSending, onAddNote }: AddNoteCardProps) => {
  const formik = useFormik<IncidentNoteValues>({
    initialValues: { text: "" },
    validationSchema: incidentNoteSchema,
    async onSubmit(values, { resetForm }) {
      const isSaved = await onAddNote(values.text.trim());
      if (isSaved) {
        resetForm();
      }
    },
  });

  return (
    <Card>
      <CardHeader title="Add a note" />
      <form onSubmit={formik.handleSubmit} noValidate className="space-y-3">
        <Textarea
          id="incident-note"
          aria-label="Note"
          placeholder="Write what you did…"
          maxLength={INCIDENT_NOTE_MAXIMUM_LENGTH}
          {...formik.getFieldProps("text")}
          error={formik.touched.text ? formik.errors.text : undefined}
        />
        <Button
          type="submit"
          variant="outline"
          dimension="md"
          isLoading={isSending}
        >
          Add note
        </Button>
      </form>
    </Card>
  );
};

export default AddNoteCard;
