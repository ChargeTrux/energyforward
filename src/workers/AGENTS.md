# Spreadsheet preview worker

- Keep one long-lived spreadsheet worker with id-tagged jobs, warmed when a spreadsheet is listed; small spreadsheets are fetched and parsed ahead through the same authorized request path, and reopening a cached one still runs the server access check, because speed must never bypass authorization.
