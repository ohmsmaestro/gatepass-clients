/** 196 · Announcements (WebAnnouncements.dc.html): the "New announcement" card. */
import {
  addDaysToDayKey,
  formatDayAndDate,
  formatTime,
  plural,
  todayDayKey,
} from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import { createAnnouncementApi } from "@/api/announcements";
import type {
  AnnouncementAudiences,
  AnnouncementCreateResponse,
  AudienceRole,
} from "@/api/interfaces/announcements";
import { getUnitApi } from "@/api/units";
import LeaveGuard from "@/components/guards/leave-guard";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardHeader } from "@/components/ui/card";
import Checkbox from "@/components/ui/checkbox";
import Input from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
  ANNOUNCEMENT_TITLE_MAX_LENGTH,
  announcementSchema,
} from "@/schema/announcement";
import {
  audienceRoleCount,
  dayKeyAtMidday,
  smsEstimateText,
  smsSegmentCount,
} from "@/utils/functions/announcements";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatDayAndMonth } from "@/utils/functions/format";
import { formatCount } from "@/utils/functions/reports";
import AudienceChips, { type AudienceKind } from "./audience-chips";
import HousePicker, { type PickedHouse } from "./house-picker";
import SchedulePopover from "./schedule-popover";
import { bucketOfCount } from "@/utils/functions/analytics-buckets";
import { track } from "@/utils/functions/track";

const FORM_ID = "announcement-form";
/** A new announcement starts pinned for this many days ahead. */
const DEFAULT_PIN_DAYS = 7;
const NO_AUDIENCE_MESSAGE = "Choose who to send to.";

interface AnnouncementValues {
  title: string;
  body: string;
  audienceKind: AudienceKind;
  audienceRoles: AudienceRole[];
  streetId: string;
  unitId: string;
  isPinned: boolean;
  pinUntil: string;
  alsoSms: boolean;
}

interface ComposerProps {
  /** The live counts; left out while they load. */
  audiences: AnnouncementAudiences | undefined;
  /** The platform does not serve announcements yet (404). */
  isNotServed: boolean;
  /** `?unitId=`: "Message" on a unit, resident or landlord page. */
  initialUnitId: string | null;
  /** `?streetId=` */
  initialStreetId: string | null;
  /** Sent now: the page shows 197 · Announcements — sent. */
  onSent: (sentResult: AnnouncementCreateResponse) => void;
  /** Scheduled for later: the page clears the composer and reads the list again. */
  onScheduled: () => void;
}

/**
 * Title, message, who it goes to, whether it is pinned and whether it
 * also goes by SMS. It is sent in the app to the chosen audiences; SMS is
 * a paid extra whose estimate is shown before sending. "Send to N people"
 * counts the chosen audiences live and is off while nobody is chosen.
 * "Schedule" sends the same announcement at a later moment.
 */
const Composer = ({
  audiences,
  isNotServed,
  initialUnitId,
  initialStreetId,
  onSent,
  onScheduled,
}: ComposerProps) => {
  const createRequest = useRequest(createAnnouncementApi);
  const idempotencyKey = useRef(crypto.randomUUID());
  /** Set by "Schedule" for the one submit it starts. */
  const scheduledFor = useRef<string | null>(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [pickedHouse, setPickedHouse] = useState<PickedHouse | null>(null);

  const formik = useFormik<AnnouncementValues>({
    initialValues: {
      title: "",
      body: "",
      audienceKind: initialUnitId
        ? "house"
        : initialStreetId
          ? "street"
          : "roles",
      audienceRoles: [],
      streetId: initialUnitId ? "" : (initialStreetId ?? ""),
      unitId: initialUnitId ?? "",
      isPinned: true,
      pinUntil: addDaysToDayKey(todayDayKey(), DEFAULT_PIN_DAYS),
      alsoSms: false,
    },
    validationSchema: announcementSchema,
    onSubmit: async (values, formikHelpers) => {
      const scheduledMoment = scheduledFor.current;
      const [sentResult, error] = await createRequest.makeRequest({
        idempotencyKey: idempotencyKey.current,
        title: values.title.trim(),
        body: values.body.trim(),
        audienceRoles:
          values.audienceKind === "roles" ? values.audienceRoles : [],
        streetId: values.audienceKind === "street" ? values.streetId : null,
        unitId: values.audienceKind === "house" ? values.unitId : null,
        pinUntil: values.isPinned ? values.pinUntil : null,
        alsoSms: values.alsoSms,
        ...(scheduledMoment ? { scheduledFor: scheduledMoment } : {}),
      });
      if (error) {
        // The platform refused the request: the next try is a new one.
        idempotencyKey.current = crypto.randomUUID();
        if (error.code === "ANNOUNCEMENT_NO_AUDIENCE") {
          formikHelpers.setFieldError("audienceKind", NO_AUDIENCE_MESSAGE);
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(
            fieldErrorsOf(error, { audienceRoles: "audienceKind" }),
          );
          return;
        }
        NotifyError(
          isAccessDeniedError(error)
            ? NO_PERMISSION_MESSAGE
            : error.status === 404
              ? "Announcements aren’t available yet."
              : error.message,
        );
        return;
      }
      idempotencyKey.current = crypto.randomUUID();
      const { recipientCounts } = sentResult;
      track("announcement_sent", {
        audiences:
          values.audienceKind === "roles"
            ? values.audienceRoles
            : [values.audienceKind.toUpperCase()],
        sms: values.alsoSms,
        pinned: values.isPinned,
        scheduled: Boolean(scheduledMoment),
        recipients: bucketOfCount(
          recipientCounts.residents +
            recipientCounts.landlords +
            recipientCounts.guards,
        ),
      });
      if (scheduledMoment) {
        NotifySuccess(
          `Scheduled for ${formatDayAndDate(scheduledMoment)}, ${formatTime(scheduledMoment)}`,
        );
        onScheduled();
        return;
      }
      onSent(sentResult);
    },
  });
  const { values, touched, errors, setFieldValue } = formik;

  // "Message household" names the house by its id: its label is read once.
  useEffect(() => {
    if (!initialUnitId) {
      return undefined;
    }
    let isCurrent = true;
    void getUnitApi({ unitId: initialUnitId }).then(([unitDetail, error]) => {
      if (!isCurrent) {
        return;
      }
      if (error) {
        void setFieldValue("unitId", "");
        return;
      }
      setPickedHouse({
        id: unitDetail.unit.id,
        label: unitDetail.unit.label,
        street: unitDetail.unit.street,
        people:
          unitDetail.people.household.length +
          (unitDetail.people.tenant ? 1 : 0),
      });
    });
    return () => {
      isCurrent = false;
    };
  }, [initialUnitId, setFieldValue]);

  const chosenStreet = audiences?.streets.find(
    (audienceStreet) => audienceStreet.id === values.streetId,
  );

  /** People the announcement reaches; `null` while it cannot be known. */
  function countRecipients(): number | null {
    if (values.audienceKind === "street") {
      return values.streetId ? (chosenStreet?.residents ?? null) : 0;
    }
    if (values.audienceKind === "house") {
      return values.unitId ? (pickedHouse?.people ?? null) : 0;
    }
    if (!audiences) {
      return 0;
    }
    return values.audienceRoles.reduce(
      (peopleCount, audienceRole) =>
        peopleCount + audienceRoleCount(audiences, audienceRole),
      0,
    );
  }
  const recipientCount = countRecipients();
  const hasNobody = recipientCount === 0;

  function toggleRole(audienceRole: AudienceRole) {
    const chosenRoles =
      values.audienceKind === "roles" ? values.audienceRoles : [];
    void formik.setValues({
      ...values,
      audienceKind: "roles",
      streetId: "",
      unitId: "",
      audienceRoles: chosenRoles.includes(audienceRole)
        ? chosenRoles.filter((chosenRole) => chosenRole !== audienceRole)
        : [...chosenRoles, audienceRole],
    });
    setPickedHouse(null);
  }

  function chooseKind(audienceKind: "street" | "house") {
    if (values.audienceKind === audienceKind) {
      return;
    }
    void formik.setValues({
      ...values,
      audienceKind,
      audienceRoles: [],
      streetId: "",
      unitId: "",
    });
    setPickedHouse(null);
  }

  async function scheduleAnnouncement(scheduledMoment: string) {
    scheduledFor.current = scheduledMoment;
    setIsScheduling(true);
    await formik.submitForm();
    scheduledFor.current = null;
    setIsScheduling(false);
  }

  const pinDayText = values.pinUntil
    ? formatDayAndMonth(dayKeyAtMidday(values.pinUntil))
    : "a day you choose";
  const smsLabel =
    audiences && recipientCount !== null && recipientCount > 0
      ? `Also send by SMS · ${smsEstimateText(recipientCount, values.body, audiences.smsUnitCostKobo)}`
      : "Also send by SMS";
  const sendLabel =
    recipientCount === null
      ? "Send announcement"
      : `Send to ${plural(recipientCount, "person", "people")}`;
  const audienceError =
    touched.audienceKind || formik.submitCount > 0
      ? errors.audienceKind
      : undefined;
  const isSending = createRequest.isLoading && !isScheduling;

  return (
    <Card isPadded={false}>
      <LeaveGuard isDirty={formik.dirty} />
      <div className="px-5 pt-5">
        <CardHeader title="New announcement" />
      </div>
      <form
        id={FORM_ID}
        noValidate
        onSubmit={formik.handleSubmit}
        className="space-y-4 px-5 pb-5"
      >
        {isNotServed ? (
          <Callout variant="info">Announcements aren’t available yet.</Callout>
        ) : null}
        <Input
          id="announcement-title"
          name="title"
          dimension="md"
          label="Title"
          isRequired
          maxLength={ANNOUNCEMENT_TITLE_MAX_LENGTH}
          value={values.title}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          error={touched.title ? errors.title : undefined}
        />
        <div>
          <Textarea
            id="announcement-message"
            name="body"
            label="Message"
            isRequired
            rows={4}
            className="[&_textarea]:min-h-[104px]"
            maxLength={ANNOUNCEMENT_MESSAGE_MAX_LENGTH}
            value={values.body}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            error={touched.body ? errors.body : undefined}
          />
          <p className="mt-1 text-right font-figure text-sm tabular-nums text-content-muted">
            {formatCount(values.body.length)} /{" "}
            {formatCount(ANNOUNCEMENT_MESSAGE_MAX_LENGTH)}
            {values.alsoSms
              ? ` · ${plural(smsSegmentCount(values.body), "SMS part")}`
              : ""}
          </p>
        </div>

        <AudienceChips
          audiences={audiences}
          audienceKind={values.audienceKind}
          audienceRoles={values.audienceRoles}
          streetChipLabel={
            chosenStreet
              ? chosenStreet.residents === undefined
                ? chosenStreet.name
                : `${chosenStreet.name} · ${chosenStreet.residents}`
              : null
          }
          houseChipLabel={
            pickedHouse
              ? pickedHouse.people === null
                ? pickedHouse.label
                : `${pickedHouse.label} · ${pickedHouse.people}`
              : null
          }
          onToggleRole={toggleRole}
          onChooseKind={chooseKind}
          error={audienceError}
        />
        {values.audienceKind === "street" ? (
          <Select
            id="announcement-street"
            name="streetId"
            label="Street"
            isRequired
            value={values.streetId}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
          >
            <option value="">Choose a street</option>
            {(audiences?.streets ?? []).map((audienceStreet) => (
              <option key={audienceStreet.id} value={audienceStreet.id}>
                {audienceStreet.residents === undefined
                  ? audienceStreet.name
                  : `${audienceStreet.name} · ${plural(audienceStreet.residents, "resident")}`}
              </option>
            ))}
          </Select>
        ) : null}
        {values.audienceKind === "house" ? (
          <div>
            <HousePicker
              id="announcement-house"
              pickedHouse={pickedHouse}
              onChange={(chosenHouse) => {
                setPickedHouse(chosenHouse);
                void setFieldValue("unitId", chosenHouse.id);
              }}
              onBlur={() => void formik.setFieldTouched("audienceKind", true)}
            />
            {pickedHouse?.people === 0 ? (
              <p className="mt-1.5 text-sm text-content-muted">
                No one lives in {pickedHouse.label} yet, so there is nobody to
                send to.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Checkbox
              id="announcement-pinned"
              name="isPinned"
              checked={values.isPinned}
              onChange={formik.handleChange}
              label={`Pin to the top of the app until ${pinDayText}`}
            />
            {values.isPinned ? (
              <Input
                id="announcement-pin-until"
                name="pinUntil"
                type="date"
                dimension="xs"
                aria-label="Pinned until"
                className="w-[140px]"
                min={todayDayKey()}
                value={values.pinUntil}
                onChange={formik.handleChange}
                onBlur={formik.handleBlur}
              />
            ) : null}
          </div>
          {values.isPinned && touched.pinUntil && errors.pinUntil ? (
            <p role="alert" className="text-sm text-danger-fg">
              {errors.pinUntil}
            </p>
          ) : null}
          <Checkbox
            id="announcement-also-sms"
            name="alsoSms"
            checked={values.alsoSms}
            onChange={formik.handleChange}
            label={smsLabel}
          />
        </div>
      </form>
      <div className="flex items-center justify-end gap-2 border-t border-line-soft px-5 py-3">
        <SchedulePopover
          disabled={hasNobody || isNotServed || createRequest.isLoading}
          isScheduling={isScheduling}
          onSchedule={(scheduledMoment) =>
            void scheduleAnnouncement(scheduledMoment)
          }
        />
        <Button
          type="submit"
          form={FORM_ID}
          variant="primary"
          dimension="md"
          disabled={hasNobody || isNotServed || isScheduling}
          isLoading={isSending}
        >
          {sendLabel}
        </Button>
      </div>
    </Card>
  );
};

export default Composer;
