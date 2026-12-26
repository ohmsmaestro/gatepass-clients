/** 207 · Help & support (WebHelp.dc.html) */
import {
  AcademicCapIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import debounce from "lodash/debounce";
import { useEffect, useMemo, useState } from "react";
import { getEstateHelpApi, searchHelpApi } from "@/api/help";
import { getPublicHelpApi, getPublicStatusApi } from "@/api/public";
import { createTrainingRequestApi } from "@/api/settings";
import ContactChannelList, {
  BUILT_IN_CONTACT_CHANNELS,
  CONTACT_ROW_CLASSES,
  ContactRowContent,
} from "@/components/help/contact-channel-list";
import GuideCategoryCards from "@/components/help/guide-category-cards";
import HelpLinkList from "@/components/help/help-link-list";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import PageHeader from "@/components/layout/page-header";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { formatTime } from "@/utils/functions/format";
import {
  APP_VERSION_LABEL,
  HELP_SEARCH_MINIMUM_LENGTH,
  filterHelpTitles,
} from "@/utils/functions/help";
import type { StatusTone } from "@/utils/functions/status";
import { SUPPORT_HOURS_LABEL } from "@/utils/functions/support";
import { summarizeSystemStatus } from "@/utils/functions/system-status";
import { RefetchHairline } from "@/components/ui/refetch-hairline";
import { track } from "@/utils/functions/track";

const SEARCH_DEBOUNCE_MILLISECONDS = 300;
const SEARCH_FIELD_ID = "help-guide-search";
const GUIDE_CARD_COUNT = 4;

/** The dot of the hero's status pill, on the dark banner. */
const STATUS_DOT_CLASSES: Partial<Record<StatusTone, string>> = {
  success: "bg-success-dot",
  warning: "bg-warning-dot",
  danger: "bg-danger-badge",
};

/** "All systems working · checked 2:50 pm"; nothing while it is unknown. */
const HeroStatusPill = () => {
  const statusRequest = useFetcher(getPublicStatusApi, {});
  const publicStatus = statusRequest.response;

  if (!publicStatus) {
    return null;
  }

  const statusSummary = summarizeSystemStatus(publicStatus);
  return (
    <p className="inline-flex items-center gap-2 rounded-pill bg-white/10 px-3 py-1.5 text-sm font-medium text-white">
      <span
        className={classNames(
          "h-2 w-2 rounded-pill",
          STATUS_DOT_CLASSES[statusSummary.tone] ?? "bg-white",
        )}
        aria-hidden="true"
      />
      {statusSummary.label} · checked {formatTime(publicStatus.checkedAt)}
    </p>
  );
};

/**
 * Guides for the team, the common questions, and the support team's
 * channels. Guides and questions come from `GET /estate/help` and open
 * in the help centre; the hero searches them. When the platform has no
 * guide search the titles on the page are filtered instead, and when it
 * serves no guides at all the page still shows how to reach people.
 */
const Help = () => {
  const estateHelpRequest = useFetcher(getEstateHelpApi, {});
  const contactRequest = useFetcher(getPublicHelpApi, {});
  const trainingRequest = useRequest(createTrainingRequestApi);

  const [searchText, setSearchText] = useState("");
  /** The words the results are for; follows the field 300 ms later. */
  const [search, setSearch] = useState("");
  const isSearching = search.length >= HELP_SEARCH_MINIMUM_LENGTH;
  const searchRequest = useFetcher(
    searchHelpApi,
    { search: isSearching ? search : "" },
    ["search"],
  );

  const applySearch = useMemo(
    () =>
      debounce(
        (enteredText: string) => setSearch(enteredText.trim()),
        SEARCH_DEBOUNCE_MILLISECONDS,
      ),
    [],
  );
  useEffect(() => () => applySearch.cancel(), [applySearch]);

  function changeSearchText(enteredText: string) {
    setSearchText(enteredText);
    applySearch(enteredText);
  }

  const estateHelp = estateHelpRequest.response;
  const helpError = estateHelpRequest.error;
  // The platform serves no guides yet: the page keeps its contact channels.
  const hasNoGuides =
    helpError?.status === 404 ||
    (estateHelp !== undefined &&
      estateHelp.categories.length === 0 &&
      estateHelp.faqs.length === 0);

  // No guide search on the platform (404): match the titles on the page.
  const isSearchNotServed = searchRequest.error?.status === 404;
  const searchResults = isSearchNotServed
    ? filterHelpTitles(estateHelp, search)
    : searchRequest.error
      ? undefined
      : searchRequest.response;

  const contactChannels =
    contactRequest.response?.contact ?? BUILT_IN_CONTACT_CHANNELS;
  const supportHours =
    contactChannels.find((contactChannel) => contactChannel.hours)?.hours ??
    SUPPORT_HOURS_LABEL;

  async function bookTraining() {
    const [, error] = await trainingRequest.makeRequest({});
    if (error) {
      if (error.code === "TRAINING_ALREADY_REQUESTED") {
        NotifyWarning(
          "You’ve already asked for on-site training. We’ll call you to book it.",
        );
        return;
      }
      NotifyError(error.message);
      return;
    }
    track("help_contact_opened", { channel: "TRAINING" });
    NotifySuccess("We’ll call you to book on-site training.");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Help & support"
        subtitle="Guides for your team, and a Lagos support team when you need people"
      />

      <section
        aria-labelledby="help-hero-title"
        className="rounded-2xl bg-night px-7 py-8 text-white"
      >
        <h2 id="help-hero-title" className="text-title font-semibold">
          How can we help?
        </h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full max-w-[460px]">
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-content-muted"
              aria-hidden="true"
            />
            <input
              id={SEARCH_FIELD_ID}
              type="search"
              autoComplete="off"
              aria-label="Search guides"
              placeholder="Search guides, like “reset a guard PIN”"
              value={searchText}
              onChange={(event) => changeSearchText(event.target.value)}
              className="h-11 w-full rounded bg-white pl-10 pr-3.5 text-md text-content placeholder:text-content-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
            />
          </div>
          <HeroStatusPill />
        </div>
      </section>

      {isSearching ? (
        <Card aria-live="polite">
          <h2 className="text-md font-semibold text-content">
            Guides for “{search}”
          </h2>
          <div className="mt-2">
            {searchResults === undefined ? (
              searchRequest.error ? (
                <ErrorState
                  message="We couldn’t search the guides."
                  onRetry={() => void searchRequest.makeRequest()}
                  traceId={searchRequest.error.traceId}
                />
              ) : (
                <SkeletonRows rows={3} label="Searching the guides" />
              )
            ) : searchResults.length === 0 ? (
              <EmptyState
                title={`No guide matches “${search}”`}
                description="Try other words, or talk to us below."
              />
            ) : (
              <div
                aria-busy={searchRequest.isLoading}
                className={
                  searchRequest.isLoading ? "relative opacity-60" : undefined
                }
              >
                <RefetchHairline isActive={searchRequest.isLoading} />
                <HelpLinkList
                  rows={searchResults.map((searchResult) => ({
                    title: searchResult.title,
                    detail: searchResult.snippet || undefined,
                    url: searchResult.url,
                  }))}
                />
              </div>
            )}
          </div>
        </Card>
      ) : null}

      {hasNoGuides ? null : estateHelp ? (
        <section aria-label="Guides">
          <GuideCategoryCards categories={estateHelp.categories} />
        </section>
      ) : helpError ? (
        <Card isPadded={false}>
          <ErrorState
            message="We couldn’t load the guides."
            onRetry={() => void estateHelpRequest.makeRequest()}
            traceId={helpError.traceId}
          />
        </Card>
      ) : (
        <div role="status" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <span className="sr-only">Loading the guides</span>
          {Array.from({ length: GUIDE_CARD_COUNT }, (_, cardNumber) => (
            <div
              key={cardNumber}
              className="rounded-lg border border-line bg-white p-4"
              aria-hidden="true"
            >
              <Skeleton className="h-9 w-9" />
              <Skeleton className="mt-3 h-4 w-40" />
              <Skeleton className="mt-2 h-3 w-full" />
            </div>
          ))}
        </div>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-2">
        {estateHelp && estateHelp.faqs.length > 0 ? (
          <Card>
            <h2 className="text-md font-semibold text-content">
              Common questions
            </h2>
            <div className="mt-2">
              <HelpLinkList
                rows={estateHelp.faqs.map((faq) => ({
                  title: faq.question,
                  url: faq.url,
                }))}
              />
            </div>
          </Card>
        ) : null}

        <Card>
          <h2 className="text-md font-semibold text-content">Talk to us</h2>
          <p className="mt-0.5 text-sm text-content-secondary">
            Lagos team · {supportHours}
          </p>
          <div className="mt-2">
            <ContactChannelList contactChannels={contactChannels}>
              <li className="border-b border-line-soft last:border-b-0">
                <button
                  type="button"
                  onClick={bookTraining}
                  disabled={trainingRequest.isLoading}
                  aria-busy={trainingRequest.isLoading}
                  className={classNames(
                    CONTACT_ROW_CLASSES,
                    "disabled:cursor-progress disabled:opacity-60",
                  )}
                >
                  <ContactRowContent
                    icon={AcademicCapIcon}
                    title="Book on-site training"
                    detail="For new guards · free twice a year"
                  />
                </button>
              </li>
            </ContactChannelList>
          </div>
        </Card>
      </div>

      <p className="text-sm text-content-muted">
        Gatepass Estate console · {APP_VERSION_LABEL}
      </p>
    </div>
  );
};

export default Help;
