---
status: accepted
amends: 0075-the-defense-is-called-by-unit
amended_by: 0106-the-sidebar-shows-what-a-coach-uses-first, 0108-the-sidebar-draws-what-a-man-can-run
---

# An adjustment changes one man (amends ADR 0075 and ADR 0060)

ADR 0075 refilled any zone a man left. When a Coach picked Cover 2 and gave the Mike the A gap, Chalk turned the left tackle from Rush to Hook in the same step. When he rolled the free safety down to the curl/flat, a corner rotated to the deep half and an end dropped into the corner's curl/flat. One adjustment changed three men.

Man coverage did the same. In Cover 1, giving the Mike the A gap took the Will off H and put him on F.

Product request (2026-12-23): when a Coach picks a coverage and then adjusts a man, Chalk should not reassign other men to satisfy the coverage. A man he has adjusted should also keep his job when the first front or linebackers' call goes on.

## Decision

**With a coverage on, an adjustment to one man changes that man only.** An adjustment is a man's own call, a cleared line, a pick from the "Covers" list, a defensive adjustment, or a new letter.

**A zone he leaves stays open.** The roster names it, such as "Open: Curl / flat right". A phone did not list open zones before. Its "All 11" list now names them under the calls. The Coach closes one by giving another man that zone. An open hook is closed by any man given "Hook" on its side of the ball, or on either side when the hook is over the ball.

**The men in man keep the receivers they have.** Chalk matches a man in man who has nobody to a receiver nobody covers. When the Coach gives a man the receiver another man had, the man who lost him is matched the same way.

**A unit call still moves men.** The linebackers' call sends the backers it names, and the coverage drops the nearest men into the zones they leave, as ADR 0075 says. The Coach asks for that when he calls "Fire". Changing the coverage, the front's call or the linebackers' call works the refills out again. Those refills fill only the zones left by men the linebackers' call sends.

**The first front or linebackers' call keeps a man's own call.** ADR 0075 let the first call of a group replace whatever its men had. Now it redraws only the lines a call drew, as every later call does. The first coverage on a defense still gives every man who drops his job.

A Play stored before 2 October 2026 has a defensive call's lines without the mark that says a call drew them. Chalk compares them with the call the Play remembers. When every man in the group still has the line that call gave him, the first call redraws them. When the Coach has changed one of those men, Chalk takes them all for the men's own and leaves them.

**These still match every man in man again.** A new set, a receiver moved, a unit call, and "Best match" picked for a man the Coach had given a receiver. With no coverage on, giving a man "Man" matches them all again, as ADR 0060 says.

There is no setting for this. A Coach who wants the refill has it on the "Linebackers" row.

## Consequences

- ADR 0075's scenarios "The strong safety's own call: Middle 1/3" and "The left corner's own call: D gap" now move nobody. The curl/flat and the deep third are named open.
- When a man who filled a zone after "Fire" is given his own call, the zone he had is open and nobody else moves.
- A Play stored with a refill keeps it until a unit call changes.
- A man put in man when every receiver is taken has nobody until the Coach picks a receiver for him.

## Evidence

`tests/e2e/unit-calls.spec.ts` adjusts one man at a time in Cover 2, Cover 1 and Cover 2 Man. It checks that his is the only job that changed and saves a picture of each field. `tests/e2e/linebacker-calls.spec.ts` covers the open zones, the zone the Coach fills himself, and the refills "Fire" and "Mike" still make. It also checks that the first linebackers' call keeps the Will's own blitz, and `tests/e2e/front-calls.spec.ts` that the first front call keeps an end's own call. `tests/editor/stored-defense-first-call.test.ts` puts a first call on a Play stored the older way. `tests/e2e/phone-unit-calls.spec.ts` sends the Mike by hand on a phone and saves the list with the open hook named.
