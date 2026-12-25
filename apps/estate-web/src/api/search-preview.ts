/**
 * Design preview of 162 · Global search over the overview: the people,
 * houses, passes and visits the palette can find. Typing "kemi" answers
 * the artboard's four rows. Nothing here holds a rent amount.
 */
import type { SearchResponse, SearchResult } from "./interfaces/search";

function previewId(recordNumber: number): string {
  return `00000000-0000-4000-8000-00005ea${String(recordNumber).padStart(5, "0")}`;
}

/*
 * Records the other previews hold, so a result opens a real page: Kemi
 * Bello's visit (165 · visit detail), House 12 and its tenant, Emeka
 * Okafor and Musa Abubakar. Kemi Ogundipe of House 44 is drawn on this
 * artboard only: her row opens a resident page with nobody on it.
 */
const KEMI_VISIT_ID = "00000000-0000-4000-8000-0000f2000004";
const HOUSE_12_UNIT_ID = "00000000-0000-4000-8000-0000a1000012";
const ADAEZE_TENANCY_ID = "00000000-0000-4000-8000-00007e000012";
const EMEKA_LANDLORD_ID = "00000000-0000-4000-8000-00001a000001";
const MUSA_GUARD_ID = "00000000-0000-4000-8000-000000006001";

/** A result and the extra words it is found by (plate, code, house). */
interface PreviewSearchEntry {
  section: keyof SearchResponse;
  keywords: string;
  result: SearchResult;
}

const PREVIEW_SEARCH_ENTRIES: PreviewSearchEntry[] = [
  {
    section: "people",
    keywords: "house 12 adaeze obi",
    result: {
      kind: "VISIT",
      id: KEMI_VISIT_ID,
      title: "Kemi Bello",
      subtitle: "Guest of Adaeze Obi · House 12 · inside since 2:14 pm",
      visitId: KEMI_VISIT_ID,
      badge: "Inside",
    },
  },
  {
    section: "people",
    keywords: "house 44 tunde lawal",
    result: {
      kind: "RESIDENT",
      id: previewId(2),
      title: "Kemi Ogundipe",
      subtitle: "Tenant · House 44 · invited by Tunde Lawal",
      tenancyId: previewId(2),
      badge: "Resident",
    },
  },
  {
    section: "people",
    keywords: "house 12",
    result: {
      kind: "RESIDENT",
      id: ADAEZE_TENANCY_ID,
      title: "Adaeze Obi",
      subtitle: "Tenant · House 12",
      tenancyId: ADAEZE_TENANCY_ID,
      unitId: HOUSE_12_UNIT_ID,
      badge: "Resident",
    },
  },
  {
    section: "people",
    keywords: "landlord",
    result: {
      kind: "LANDLORD",
      id: EMEKA_LANDLORD_ID,
      title: "Emeka Okafor",
      subtitle: "Landlord · 3 units",
    },
  },
  {
    section: "people",
    keywords: "guard gate 1",
    result: {
      kind: "GUARD",
      id: MUSA_GUARD_ID,
      title: "Musa Abubakar",
      subtitle: "Guard · Gate 1",
    },
  },
  {
    section: "houses",
    keywords: "palm avenue adaeze obi emeka okafor",
    result: {
      kind: "UNIT",
      id: HOUSE_12_UNIT_ID,
      title: "House 12",
      subtitle: "Palm Avenue · Occupied",
      unitId: HOUSE_12_UNIT_ID,
    },
  },
  {
    section: "passesAndVisits",
    keywords: "kemi bello 482913 482 913",
    result: {
      kind: "PASS",
      id: previewId(7),
      title: "Guest pass 482 913",
      subtitle: "Kemi Bello · today 2:00 – 6:00 pm · Gate 1",
      visitId: KEMI_VISIT_ID,
    },
  },
  {
    section: "passesAndVisits",
    keywords: "kemi bello house 12",
    result: {
      kind: "VISIT",
      id: previewId(8),
      title: "3 earlier visits by Kemi Bello",
      subtitle: "Last on 12 Dec · House 12",
    },
  },
  {
    section: "passesAndVisits",
    keywords: "chinedu eze lnd-482-kj lnd482kj plate",
    result: {
      kind: "VISIT",
      id: previewId(9),
      title: "Chinedu Eze · LND-482-KJ",
      subtitle: "Inside · House 12 · Gate 1",
    },
  },
];

const RESULTS_PER_SECTION = 5;

export function previewSearch(search: string): SearchResponse {
  const searchText = search.trim().toLowerCase();
  const searchResponse: SearchResponse = {
    people: [],
    houses: [],
    passesAndVisits: [],
    goTo: [],
  };
  for (const { section, keywords, result } of PREVIEW_SEARCH_ENTRIES) {
    const isMatch =
      result.title.toLowerCase().includes(searchText) ||
      keywords.includes(searchText);
    if (isMatch && searchResponse[section].length < RESULTS_PER_SECTION) {
      searchResponse[section].push(result);
    }
  }
  return searchResponse;
}
