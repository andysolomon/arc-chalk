# Chalk

Chalk is a football play-design and playbook product for an individual coach. The beta keeps each coach's football work private and independently owned.

## Product constraint

The boards in the Paper chrome kit (`docs/design/paper-chrome-overhaul/`) are the canonical design: where each control lives and how each screen looks on a desktop, an iPad and an iPhone. `Chalk Play Editor.dc.html` at the repo root is the canonical list of features. Every feature it has must still exist in the app. A redesign may move a control or merge two into one, but dropping a feature is a product-owner exception.

## Language

### Playbooks and plays

**Coach**:
The individual who owns and manages one or more private Chalk Playbooks.
_Avoid_: Team, program, organization, workspace owner

**Playbook**:
The private, durable body of football knowledge a Coach maintains across a season; it persists beyond any single diagram or editing session.
_Avoid_: Project, workspace, drawing collection

**Unit**:
Offense or Defense, the side of the ball a Play is drawn for. A Play keeps its Unit for good, and every Concept, Formation and Play Type belongs to one.
_Avoid_: Side, special teams, group (the group a Unit call addresses is part of the defense)

**Concept**:
A reusable football idea, such as Mesh, Flood, Inside Zone, or Cover 3, that may organize multiple related Plays.
_Avoid_: Parent play, folder

**Play**:
A callable implementation of an optional Concept with specific personnel, formation, motion, assignments, adjustments, and diagram. A Play keeps its own copy of everything on it and is not silently rewritten when a reusable source changes.
_Avoid_: Drawing, concept variation, canvas document

**Chalk's name**:
The name Chalk gives a Play the Coach has not named. It is made of the Concept and the Formation on the field, or the front and the coverage. It changes with the Play until the Coach types a name of his own.
_Avoid_: Auto-name, generated name, AI name

**Variation**:
Another Play of the same Concept, made from a Play and kept as its own Play in the Playbook. "Save as variant" makes one.
_Avoid_: Variant, version, copy

**Snapshot**:
A named state of one Play, kept in that Play's History for the Coach to restore. It adds no Play to the Playbook.
_Avoid_: Save, backup, Prepared Revision

**Play Type**:
An optional Coach-managed classification within a Play's Unit, seeded with useful football types but open to custom definitions. A Play never requires classification below Unit.
_Avoid_: Category, Unit, mandatory hierarchy

**Personnel Label**:
An optional searchable label describing the package used by a Play without acting as a Player or Formation template.
_Avoid_: Personnel entity, roster package

**Install order**:
The order a Coach puts a Playbook's Plays in to teach them. The "Full playbook" prints in it.
_Avoid_: Sort order, play number

### Lining up

**Formation**:
A reusable, role-aware alignment template that a Coach copies into a Play. A Play remembers its source Formation, but later Formation changes affect it only through an explicit previewed reapplication.
_Avoid_: Live template, player preset

**Base alignment**:
The Formation and the Defensive call a Coach can reset a side of the ball to when he wants a clean start rather than the one he chose. On offense it is Gun Doubles Right, and on defense 4-3 Cover 3. Resetting to it chooses it; nobody is added.
_Avoid_: Default formation, starting template

**Shadow**:
The other Unit's men, lines and notes drawn on a Play that is not theirs. An offensive Play shows the defense as its Shadow, and a defensive Play shows the offense. A Coach shows or hides it; it never changes what the Play is.
_Avoid_: Opponent, scout team, the other play

**On the line**:
Standing level with the snapper, within half a yard of his depth on the diagram. Every other man of the offense is a back. No more than four backs are allowed, so with eleven on offense at least seven are on the line; there is no most. A receiver a step off the line is a back.
_Avoid_: Lineman (a position, not a place), on the ball

**Covered**:
Standing on the line inside the end man on his side, and so not allowed to catch a pass. The end man on each side and the backs are eligible, and a lineman is never covered.
_Avoid_: Ineligible (say which end covers him), in coverage (that is the defense's)

**Illegal formation**:
An offense that breaks a rule of lining up. The four faults are a man over the line of scrimmage, more than eleven men, more than four backs, and a Covered man. Chalk names the fault and offers a fix, and it never stops the Coach from drawing the formation.
_Avoid_: Invalid formation, error, blocked edit

**Motion**:
What one man does before the snap. It is a jet, an orbit, across, a return or a shift, or a line the Coach drew for him. It is his own, apart from his route, so he can have both, and it says whether he is **moving** or **set** when the ball is snapped. His route starts where it leaves him.
_Avoid_: Motion route, kind of route, pre-snap route

**Group**:
Players, lines and notes a Coach ties together so that one click picks them all and they move as one. A Group stays tied until he ungroups it.
_Avoid_: Selection (a selection is not kept), position group, Unit

**Play group**:
Plays of one Playbook that the list of Plays shows together under a name the Coach gave them, or under a Play's own name when he kept both versions of it in the Conflict Inbox. A Play is in one Play group at most, and a Play group with no Play left is gone. The list's menus call it a "group".
_Avoid_: Package (a Personnel Label names the package a Play uses), folder, Section, Group

**Archived Play**:
A Play the Coach put away. The list of Plays keeps it under "Archived", at the end. It stays in its Playbook and in any Game Plan that calls it, and "Restore" brings it back to the list.
_Avoid_: Deleted Play (that one is in the Trash), hidden Play

### Routes and blocks

**Alternate route**:
A second route a man could be asked to run, drawn dotted from the same stance as his route.
_Avoid_: Option route, second route, Choice

**Choice**:
A fork in one route at a break, where the man reads and takes one way. A break takes three Choices at most.
_Avoid_: Branch, option, Alternate route

**Conversion**:
The words for what a route becomes against a look the defense gives, such as a fade against press. A Choice draws the fork, and a Conversion only says it.
_Avoid_: Adjustment (that is the defense's), Choice

**Read number**:
A route's place in the quarterback's progression.
_Avoid_: Offense read key, Defensive read

**Quarterback's call**:
The one thing the quarterback is told to do: a drop, play action, a boot, a sprint-out, a handoff, a zone read, a sneak or a draw. It takes the place of a route, with no Alternate route and no Choice.
_Avoid_: Quarterback route, alternate call

**Line call**:
One call given to the whole offensive line at once, such as "Screen". Each lineman's block is drawn from where he stands.
_Avoid_: Unit call (that is the defense's), blocking scheme

**Protection**:
The call that says who each lineman blocks on a pass, such as "Half slide left" or "Max protect". It is read against the defense on the field and follows it. The Mike, a double team and a man left free adjust it, and a block the Coach gives one lineman himself is his own and stays. A Line call and a Protection replace each other.
_Avoid_: Pass pro, blocking scheme, Line call (that gives every man the same block)

**Play side**:
The side the ball is going. Chalk reads it off the Play in this order: the down blocks, the ball carrier's path or a screen, the pulls, and the strength of the Formation.
_Avoid_: Strong side, call side

### Defense

**Defensive call**:
A front and a coverage the defense lines up in, with the lines its men run, chosen from the Defenses browser. 4-3 Cover 3 is one. It sets where the men stand; Unit calls set what they do.
_Avoid_: Defense preset, defensive formation

**Unit call**:
One call given to a whole group of the defense that sets the job of every man in it except those with an Own call. The groups are the Front, the Linebackers and the Secondary.
_Avoid_: Group assignment, defensive concept, Line call (that is the offense's)

**Coverage**:
The Unit call that is in charge of the defense, such as Cover 3 or Cover 4. It names the zones it plays and who is in man, gives those jobs to every man who drops, linebackers included, and refills the zones left by the men the Linebackers' Unit call sends.
_Avoid_: Coverage template, shell preset

**Own call**:
A job the Coach gives one man himself. Unit calls and refills work around it and never change it, except that the first Coverage on a defense gives every man who drops his job. It changes no other man's job. The zone he leaves is an Open zone.
_Avoid_: Override, hot route

**Zone shell**:
A defense's zone drops taken together rather than one defender at a time. Each zone is the ground its call names, such as Middle 1/3, the outside third on a man's side, his half or his quarter. No two men stand in one bubble. Men called into the same zone split it side by side, and every bubble sits beside its neighbours instead of stacking.
_Avoid_: Coverage template, zone preset

**Open zone**:
A zone the Coverage plays that nobody is in. The roster names it, and the Coach closes it by giving a man that zone.
_Avoid_: Hole (the Cover 1 hole is a zone someone plays), gap (a gap is in the offensive line)

**Man match**:
The receiver a defender in man covers. By default the defense matches its men in man to the receivers it makes most sense for each to take, and lines each up on his man. Corners take the wide receivers, the nickel the slot, the safety the tight end, and a linebacker the back. The Coach can pick a different man, which is kept while that man is on the field. The defense matches again whenever the offense or a Unit call changes. An adjustment to one man under a Coverage leaves the others the receivers they have.
_Avoid_: Man assignment target, coverage pairing

**Defensive adjustment**:
A change to where defenders stand or the technique they play, such as a front shifted left, Show blitz, Press or zones shaded under. It addresses the entire defense or the defenders picked. A Unit call or an Own call says who rushes and who drops.
_Avoid_: New defensive call, replacement formation, blitz, stunt

**Plaster**:
A defender's instruction to stay attached to a receiver when the quarterback scrambles. It supplements the original coverage with a scramble response.
_Avoid_: Blitz, spy, base man coverage

### Assignments and reads

**Assignment**:
Optional Play-owned coaching direction for one Player that may combine the Coach's exact wording with ordered structured football actions.
_Avoid_: Route label, required task template

**Offense read key**:
A defender whose reaction the offense reads to choose a give, keep, pitch, or pass. Option Read, Pitch Key, RPO Read, and Pass Key identify that defender's place in the offense's decision.
_Avoid_: Defensive read, man match

**Defensive read**:
An offensive player a defender watches for an option, pitch, RPO, or pass cue. It is the defender's coaching responsibility and can coexist with his designation as an Offense read key.
_Avoid_: Offense read key, coverage target

### Sharing and film

**Share Link**:
A revocable, read-only presentation of one Play or a curated set of Plays. It grants no ownership, editing, history, internal-note, or broader Playbook access.
_Avoid_: Collaboration, invitation, public playbook

**Film Reference**:
An external link associated with a Play for coaching context. Chalk does not own, upload, transcode, stream, or offline-cache the referenced video.
_Avoid_: Hosted video, film library

**Film Observation**:
What was seen on one snap of film: where each man lined up and how each moved, measured from the ball, before anything is named. It records what happened on that snap, not what was called, so it becomes a Play only when the Coach accepts a draft of it.
_Avoid_: Recognized play, detected formation, film import

**Present**:
One Play full-screen, the field and one bar to step through it, with a way back to the editor. The page a Share Link opens is Present without the way back.
_Avoid_: Slideshow, presentation mode, Focus mode

### Game plans

**Game Plan**:
A named, durable view for one game and one coordinator Unit, kept in one Playbook, which is its home and where it is listed, printed and prepared from. It says which Plays will be called, from that book or any other of the Coach's, the Sections they are called from, and the code each answers to. It references Plays and never copies their editable source.
_Avoid_: Game playbook, weekly playbook copy, folder

**Call**:
One Play's place in a Game Plan, with one stable call code. The Play may live in any of the Coach's Playbooks; a Call from another book says which. A Call may be listed in several Sections and remains one Call.
_Avoid_: Play copy, numbered play, slot

**Section**:
An ordered heading inside a Game Plan, such as Openers, 3rd down or Red zone, that lists Calls in the order the coordinator reads them. Removing a Section never removes its Calls.
_Avoid_: Folder, category, tag

**Prepared Revision**:
The immutable copy **Prepare for game** makes of a Game Plan and every Play it references. A Game Plan's call sheet, wristband and handout print from its Prepared Revision, never from the live library. Later edits flag the plan as behind it.
_Avoid_: Export, published playbook, sync snapshot, Snapshot

**Game Day reader**:
The read-only view a coordinator calls Plays from during a game. It shows a Game Plan's Prepared Revision, so it always matches the printed call sheet and wristband; a plan never prepared shows its live version and says so.
_Avoid_: Game mode, call sheet view, live plan

### Saving and sync

**Saved**:
An edit stored on the Coach's device. Chalk saves each edit as it is made and has no Save command; a failed write reads "save failed".
_Avoid_: Synced, backed up, Save (as a command)

**Synced**:
A Saved edit that has also reached the Coach's cloud copy, so the Coach's other devices load it.
_Avoid_: Saved, uploaded, backed up
