import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import {
  afterPropertySaved,
  afterUnitListingSaved,
} from "../../../shared/api/invalidate";
import { analytics } from "../../../shared/analytics/analytics";

/**
 * `POST /landlord/properties`. Throws `UNIT_NOT_ASSIGNED_TO_YOU`,
 * `PROPERTY_PHOTO_LIMIT` and field errors (`VALIDATION_FAILED`). Never
 * retried automatically: the contract gives this create no idempotency key.
 */
export function useCreateProperty() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (property: Schema<"LandlordCreatePropertyRequest">) => {
      const { data: createdProperty } = await apiClient.POST(
        "/landlord/properties",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
          body: property,
        },
      );
      if (!createdProperty) {
        throw new Error("The property answer was empty.");
      }
      return createdProperty;
    },
    onSuccess(_createdProperty, property) {
      analytics.track("lnd_property_added", {
        units: property.unitIds?.length ?? property.unitCount ?? 0,
        type: property.type,
        managed_for_owner: property.managedForOwner === true,
      });
      if (landlordProfileId !== null) {
        void afterPropertySaved(queryClient, landlordProfileId);
      }
    },
  });
}

interface UpdatePropertyInput {
  propertyId: string;
  /** `version` of the property the form was filled from; sent as `If-Match`. */
  version: number;
  changes: Schema<"LandlordUpdatePropertyRequest">;
}

/**
 * `PATCH /landlord/properties/{id}` with `If-Match`. Throws
 * `STALE_VERSION` when the property changed elsewhere, and
 * `UNIT_NOT_ASSIGNED_TO_YOU`.
 */
export function useUpdateProperty() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({
      propertyId,
      version,
      changes,
    }: UpdatePropertyInput) => {
      const { data: updatedProperty } = await apiClient.PATCH(
        "/landlord/properties/{id}",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "If-Match": String(version),
            },
            path: { id: propertyId },
          },
          body: changes,
        },
      );
      if (!updatedProperty) {
        throw new Error("The property answer was empty.");
      }
      return updatedProperty;
    },
    onSuccess() {
      if (landlordProfileId !== null) {
        void afterPropertySaved(queryClient, landlordProfileId);
      }
    },
  });
}

interface SaveUnitListingInput {
  unitId: string;
  /**
   * `version` of the listing being replaced, sent as `If-Match`; `null`
   * for the first save, which sends none.
   */
  version: number | null;
  listing: Schema<"LandlordUnitListingRequest">;
}

/**
 * `PUT /landlord/units/{id}/listing`: the unit's details and default
 * terms. Throws `UNIT_TERMS_LOCKED` (a tenancy is active: change terms by
 * proposal) and `STALE_VERSION`.
 */
export function useSaveUnitListing() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ unitId, version, listing }: SaveUnitListingInput) => {
      const { data: savedListing } = await apiClient.PUT(
        "/landlord/units/{id}/listing",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              ...(version === null ? {} : { "If-Match": String(version) }),
            },
            path: { id: unitId },
          },
          body: listing,
        },
      );
      if (!savedListing) {
        throw new Error("The unit listing answer was empty.");
      }
      return savedListing;
    },
    onSuccess(_savedListing, { unitId, listing }) {
      analytics.track("lnd_unit_saved", {
        frequency: listing.rentFrequency,
        instalments:
          listing.instalmentsAllowed === true
            ? (listing.instalmentCount ?? 0)
            : 0,
        has_meter: Boolean(listing.electricityMeterNo),
      });
      if (landlordProfileId !== null) {
        void afterUnitListingSaved(queryClient, landlordProfileId, unitId);
      }
    },
  });
}
