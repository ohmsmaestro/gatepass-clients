import { useMutation } from "@tanstack/react-query";
import { enrolDevice } from "../../../services/enrolment/enrolDevice";

/** "Link this phone": keys, `POST /guard/devices/enrol`, secrets, database. */
export function useEnrolDevice() {
  return useMutation({ mutationFn: enrolDevice });
}
