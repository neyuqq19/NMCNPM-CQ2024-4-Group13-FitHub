# UC14 Mobile — Progress & Recovery contract

The mobile client reads member progress from `GET /api/progress/my?from=YYYY-MM-DD&to=YYYY-MM-DD`.
Both dates use the `Asia/Ho_Chi_Minh` calendar, and `from` must be on or before `to`.
The default window is the latest 30 calendar days, including today; members can choose 7, 30,
or 90 days or apply a custom range. A newly selected range cancels the previous request.

The response contract is `MemberProgressResponse` in `shared/src/pa5-quyen.ts`:

- `period` contains the returned dates and timezone; `asOf`, `sourceUpdatedAt`, and `freshness`
  describe when the response was generated and whether its source data is current or stale.
- `exerciseProgress` contains one entry per exercise ID, with dated `estimated1RMKg` points,
  baseline/PR markers, and a nullable `currentPRKg`. An empty history or null PR means no record,
  never a zero kilogram record.
- `muscleRecovery` contains the group label, number of hard sets in the last 72 hours,
  `lastHardSetAt`, and one of `RED`, `YELLOW`, `GREEN`, or `NO_DATA`.

The mobile screen draws the selected exercise's points with `react-native-svg` and provides an
accessible data table. It shows all recovery states with text, icon, and color; `NO_DATA` uses a
neutral color. Timestamps are displayed in Vietnam time. Recovery is an estimate from workout
logs and is not a medical diagnosis.

When a request fails, the screen distinguishes invalid ranges, expired sessions, forbidden access,
network failures, and a not-yet-integrated endpoint. A failed refresh keeps an existing response,
marks it stale, and shows the error with a refresh action. Superseded requests are ignored.
