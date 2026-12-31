---
status: accepted
amends: 0101-coaches-sign-in-with-google
---

# Each account has its own database on a device (amends ADR 0101)

A device kept one local database whoever signed in. When a second Google account signed in, it took over the first one's place in the cloud's list of changes. Chalk said "Synced" and never fetched the changes before that place, so Plays were missing. Changes the first account had not sent yet would have gone to the second account's cloud. Bug found on 2026-12-25, before any Coach had signed in on production.

## Decision

**A database on a device belongs to one account.** The first account to sign in keeps the database the device already had, with what the Coach drew before he signed in. Any other account gets its own, named for its Coach id. Plays, the queue of unsent changes, conflicts, undo history, Game Plans and sync's place in the cloud's list all live in that database, so none of them can mix.

**Signing in to another account reloads Chalk into that account's database.** Settings opens on Account after the reload. It says that the device also keeps the Playbooks of another account. Nothing is moved, merged or deleted. The first account finds its Plays and its unsent changes when it signs in again.

**Signed out, Chalk shows the last account's Playbooks.** ADR 0001 asks for that. "Remove local data" deletes only the database that is open. Chalk then opens another account's database if the device keeps one.

**A page names its Coach on each sync call.** Tabs share one session cookie. A tab left open for the first account would send his Plays under the second account's session. The Worker answers 409 when the session is another Coach's, and the tab shows as signed out. It keeps its changes for his next sign-in.

**A backup leaves out sync's notes.** The Coach id, the device id and the place in the list describe the device that wrote the file. Chalk also ignores them in a file an earlier release wrote. Restoring one would have made a device skip changes in the same way.

## Considered Options

- **Start from the beginning of the list when the account changes.** The missing Plays would arrive. The first account's unsent changes would still go to the second one's cloud, his open conflicts would stay in an inbox that cannot settle them, and both accounts' Plays would share one list.
- **Mark every record with its account.** Each table, index and query in the local database would need the account, and one missed query would show or send the wrong Plays.
- **Ask the Coach to remove the first account's data before he signs in.** It deletes work that may not have reached the cloud.

## Consequences

- A Coach who signs in to the wrong account and draws there finds those Plays under that account only. A backup file carries them to the other one.
- The list of databases is in the browser's local storage. If it is lost, Chalk opens the device's first database and finds the others by Coach id at the next sign-in.
- A browser that refuses local storage cannot hold a second account. Chalk says so and does not sign in.
- Anyone who uses the device can sign out and see the Playbooks it keeps, as before.
