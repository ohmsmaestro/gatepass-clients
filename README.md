# Gatepass clients

The four Gatepass client apps and the code they share, in one pnpm workspace.

This is the M0 foundation: app shells, design tokens, navigation skeletons and the data layer. No product screen is built yet. Every route in every app is registered and renders a placeholder that names the design screen it will implement, so each app can be clicked through from end to end.

Product, design and architecture documents live in [`../docs/`](../docs/README.md). Each app has its own `ARCHITECTURE.md`, `SYSTEM_DESIGN.md` and `TICKETS.md` there; read them before building a screen.

## What is here

| Path                    | What it is                                                                                                                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/tenant`           | Tenant app (Expo, iOS and Android). `ng.gatepass.tenant`. Design screens 01–66.                                                                                                                 |
| `apps/guard`            | Guard gate app (Expo, Android only). `ng.gatepass.guard`. Design screens 67–99.                                                                                                                 |
| `apps/landlord`         | Landlord app (Expo, iOS and Android). `ng.gatepass.landlord`. Design screens 100–149.                                                                                                           |
| `apps/estate-web`       | Estate admin console (Vite, React 18, Tailwind v3). Design screens 150–207.                                                                                                                     |
| `packages/tokens`       | Colours, type, spacing and radii as TypeScript, plus the Tailwind preset the console uses.                                                                                                      |
| `packages/core`         | Formatters and validators with no UI: naira, phone numbers, dates in Lagos time, codes, password rules, zod schemas.                                                                            |
| `packages/api-client`   | Types generated from the platform's OpenAPI contract and a thin typed fetch client.                                                                                                             |
| `packages/mobile-ui`    | React Native primitives: Screen, Button, TextField, OtpInput, PinPad, Card, StatusPill, MoneyText, ResultScreen, BottomSheet, DesignPlaceholderScreen.                                          |
| `packages/mobile-shell` | What the three mobile apps share above the UI: session store, secure storage, API provider, app-lock state machine, push registration stub, font loading, and the route-map navigation helpers. |

## Set up

You need Node 22.18 or newer and pnpm 9.

```sh
pnpm install
```

## Run an app

### Estate console

```sh
pnpm --filter estate-web dev      # http://localhost:3000
pnpm --filter estate-web build
```

`apps/estate-web/.env.development` sets `VITE_DESIGN_PREVIEW=true`. In design preview the console signs in with a sample session and makes no API calls, so the shell and every route can be opened without a backend. Set it to `false` and set `VITE_API_URL` to work against a running platform.

### Mobile apps

The apps use Expo development builds, not Expo Go.

```sh
cd apps/tenant                    # or apps/guard, apps/landlord
cp .env.example .env
npx expo run:ios                  # or: npx expo run:android (builds the dev client once)
pnpm start                        # Metro, for the installed dev client
```

`APP_VARIANT` (`development`, `preview` or `production`) picks the app name and the bundle id suffix in `app.config.ts`. `eas.json` in each app has the matching build profiles.

App icons and splash images are not in the repo yet; add them in each app's `assets/` folder and reference them from `app.config.ts`.

## Checks

```sh
pnpm -r typecheck                 # tsc --noEmit in every package and app
pnpm lint
pnpm format:check
pnpm check:routes                 # every design screen 01–207 has a registered route or overlay state
```

There are no test suites yet.

## The API client

The platform contract is authored in `../gatepass-api/api-contract/openapi/` and bundled to `gatepass-v1.yaml`. The client types are generated from that bundle:

```sh
pnpm generate:api
# the same as: pnpm --filter @gatepass/api-client generate
# another file or URL: pnpm --filter @gatepass/api-client generate -- --input <path-or-url>
```

This runs `openapi-typescript` and writes `packages/api-client/src/generated/schema.d.ts`. Commit the result. Run it again whenever the contract changes, then fix what `pnpm -r typecheck` reports. Do not edit the generated file.

- The mobile apps call the API through `createGatepassApiClient` (`openapi-fetch`), provided by `ApiProvider` in `mobile-shell`. It adds the bearer token, refreshes it once on `AUTH_TOKEN_EXPIRED`, and throws `AppError` built from the contract's error envelope.
- The console calls the API through its own axios client (`apps/estate-web/src/api/client`) and `handleRequest`, which returns `[data, error]`. Its request and response types come from the same generated schema (`Schema<"AuthMe">`). The console session lives in httpOnly cookies; the page stores only the selected estate id.

## Routes and design screens

Each app has one typed route map. Navigators and placeholder screens are generated from it; no placeholder screen is written by hand.

| App            | Route map                                   |
| -------------- | ------------------------------------------- |
| Tenant         | `apps/tenant/src/navigation/route-map.ts`   |
| Guard          | `apps/guard/src/navigation/route-map.ts`    |
| Landlord       | `apps/landlord/src/navigation/route-map.ts` |
| Estate console | `apps/estate-web/src/routes/route-map.ts`   |

A mobile route names its navigator, its feature folder, the design screens it implements and its exits. An exit to a route that is not registered fails `pnpm -r typecheck`. In the console, drawers and modals are overlay states of the page that owns them and open from a query parameter (`?drawer=…`, `?modal=…`); they are not routes.

To build a real screen, write it in the route's feature folder and register it in place of the placeholder for that route. Keep the route map entry: it is the record of which design screen the route implements.

## Conventions

- Names are full words: no one-letter variables and no abbreviations.
- Colours, type sizes and spacing come from `@gatepass/tokens`. Do not write a hex value in a component.
- Console files are kebab-case and import through `@/`. Console primitives take `variant` and `dimension`. The console's code structure follows the enterprise portal architecture; its look follows the Gatepass design.
- Mobile component files are PascalCase, as the mobile architecture documents set out.
- Money is shown with `formatNaira` (`₦1,800,000`) in Space Grotesk; everything else is Manrope.
