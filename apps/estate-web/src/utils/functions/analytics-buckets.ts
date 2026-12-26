/**
 * Buckets for the counts sent with analytics events (estate SYSTEM_DESIGN
 * 14.3): an event carries the size band of a count, never the count.
 */
export type CountBucket = "0" | "1-50" | "51-200" | "201-500" | "500+";

/** `bucketOfCount(120)` is "51-200". */
export function bucketOfCount(count: number): CountBucket {
  if (count <= 0) {
    return "0";
  }
  if (count <= 50) {
    return "1-50";
  }
  if (count <= 200) {
    return "51-200";
  }
  if (count <= 500) {
    return "201-500";
  }
  return "500+";
}

/**
 * The names of the fields whose value differs between two versions of a
 * form, for `settings_saved`: names only, never the values.
 */
export function changedFieldNames<FormValues extends object>(
  initialValues: FormValues,
  savedValues: FormValues,
): string[] {
  const fieldNames = Object.keys(savedValues) as (keyof FormValues & string)[];
  return fieldNames.filter(
    (fieldName) =>
      JSON.stringify(savedValues[fieldName]) !==
      JSON.stringify(initialValues[fieldName]),
  );
}
