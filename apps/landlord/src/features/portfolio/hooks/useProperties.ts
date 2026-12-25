import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/**
 * `GET /landlord/properties`: the whole list; search and the filter chips
 * of 112 work on the phone. A caretaker receives only their properties,
 * with money fields only when they see the ledger.
 */
export function useProperties() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.properties(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    queryFn: async () => {
      const { data: propertyList } = await apiClient.GET(
        "/landlord/properties",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      if (!propertyList) {
        throw new Error("The properties answer was empty.");
      }
      return propertyList.items;
    },
  });
}

/**
 * `GET /landlord/properties/{id}`: the property with its units, caretaker
 * and reminder state (115, and the edit form of 113).
 */
export function usePropertyDetail(propertyId: string | null) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.property(landlordProfileId ?? "", propertyId ?? ""),
    enabled: landlordProfileId !== null && propertyId !== null,
    queryFn: async () => {
      const { data: property } = await apiClient.GET(
        "/landlord/properties/{id}",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: propertyId ?? "" },
          },
        },
      );
      if (!property) {
        throw new Error("The property answer was empty.");
      }
      return property;
    },
  });
}

interface AssignedUnitsOptions {
  /** Only units not yet grouped under a property. */
  isUnallocatedOnly: boolean;
  /** Off for caretakers: only the landlord groups units. */
  isEnabled?: boolean;
}

/**
 * `GET /landlord/assigned-units`: the units the estate gave this landlord
 * (the unit picker of 113, the "units to group" banner of 112).
 */
export function useAssignedUnits({
  isUnallocatedOnly,
  isEnabled = true,
}: AssignedUnitsOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.assignedUnits(
      landlordProfileId ?? "",
      isUnallocatedOnly,
    ),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: assignedUnits } = await apiClient.GET(
        "/landlord/assigned-units",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            query: isUnallocatedOnly ? { unallocated: true } : {},
          },
        },
      );
      return assignedUnits ?? [];
    },
  });
}

/**
 * `GET /landlord/units/{id}`: a unit with its listing, and for an occupied
 * unit the tenant, rent state, payments and tenancy (118; the edit form of
 * 116). A caretaker who does not see the ledger gets a reduced answer.
 */
export function useUnitDetail(unitId: string | null) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.unit(landlordProfileId ?? "", unitId ?? ""),
    enabled: landlordProfileId !== null && unitId !== null,
    queryFn: async () => {
      const { data: unit } = await apiClient.GET("/landlord/units/{id}", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          path: { id: unitId ?? "" },
        },
      });
      if (!unit) {
        throw new Error("The unit answer was empty.");
      }
      return unit;
    },
  });
}

interface UnitListFilter {
  occupancy?: "VACANT" | "OCCUPIED";
  propertyId?: string;
}

/**
 * `GET /landlord/units`: units with their listing defaults, for the unit
 * picker of 119. Landlord, or a caretaker who invites tenants.
 */
export function useUnitList(filter: UnitListFilter, isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.units(landlordProfileId ?? "", filter),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: units } = await apiClient.GET("/landlord/units", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          query: filter,
        },
      });
      return units ?? [];
    },
  });
}
