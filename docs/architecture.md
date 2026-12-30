# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

- Presentation tier decision: Keep route components focused on rendering and interaction. Use the shared API client for `/api` requests, and present accessible loading, empty, and error states without duplicating business rules or persistence logic.
- Logic tier decision: Keep request validation, domain rules, points calculation, aggregation, and recommendation selection in Express routes/services. Return deliberate 4xx responses for invalid input or missing records; do not expose Mongoose cast errors as 500 responses.
- Data tier decision: Define required fields, references, and validation in the Mongoose models. Keep representative users, teams, activities, and workouts in the seed script, and make seeding safe to rerun.
- Activity tracking approach: Validate `userId` and `teamId` formats and confirm both records exist before creating an activity. Persist the referenced user/team, submitted type and minutes, and server-computed points and occurrence time.
- Team management approach: Require a name (400 if absent), preserve the submitted name and mascot, and store members as user references. Return the team and its members consistently from create and list operations.
- Leaderboard approach: Sum activity points by team, include teams with no activity at zero points, sort highest total first, and return each team's name, total, and 1-based position.
- Workout suggestions approach: Find the user by email, use their goal and recent activity to choose a relevant first suggestion, and include a reason for that choice. Return a deliberate 4xx response when the email has no matching user.

## Test plan

Run in dependency order: data contracts, API contracts, frontend contracts, then both builds. A failure at an earlier tier should be fixed there before diagnosing dependent tiers.

- Data tier — `npm run test:data --prefix octofit-tracker/backend`: checks model validation, references/fields, and repeatable representative seed data. Failures indicate a schema or seed contract gap.
- Logic tier — `npm run test:api --prefix octofit-tracker/backend`: checks activity and team create/list behavior, invalid-input handling, leaderboard totals/ranks, and user-specific workout suggestions. Failures indicate route/service behavior or persistence integration does not meet the API contract.
- Presentation tier — `npm test --prefix octofit-tracker/frontend`: checks API-backed page content and accessible loading, empty, and error states across routes. Failures indicate a frontend integration or presentation-state gap.
- Backend build — `npm run build --prefix octofit-tracker/backend`: runs the TypeScript type check. Failures indicate backend type or compile errors.
- Frontend build — `npm run build --prefix octofit-tracker/frontend`: runs the TypeScript check and Vite production build. Failures indicate frontend type, compile, or bundling errors.
