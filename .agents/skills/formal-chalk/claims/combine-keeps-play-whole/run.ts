// Runs the combine properties in tests/sync/combine-properties.ts on the code
// in $CODE_ROOT and prints the formal-chalk contract: "compared <n>" when every
// property holds, "differ <n>" and the shrunk case when one fails, and
// "finding <name>" or "holds <name>" for each property listed in $FINDINGS.
// FC_SEED and FC_RUNS pick the seed and the number of generated cases.
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const root = process.env.CODE_ROOT ?? process.cwd();
const seed = Number(process.env.FC_SEED ?? 7);
const runs = Number(process.env.FC_RUNS ?? 1000);
const findings = new Set((process.env.FINDINGS ?? "").split(/\s+/).filter(Boolean));

const mod = await import(pathToFileURL(join(root, "tests/sync/combine-properties.ts")).href);
const { fc, caseArb, build, properties, tell } = mod;

let compared = 0;
const failed: string[] = [];
const reports: string[] = [];

for (const name of Object.keys(properties)) {
  const check = properties[name];
  let last = "";
  const result = fc.check(
    fc.property(caseArb, (input: unknown) => {
      let built;
      try {
        built = build(input);
      } catch (cause) {
        // The generator's own edits or the combine threw. Under a break the
        // combine may throw: that is a difference, not a crash.
        last = `the combine threw: ${cause instanceof Error ? cause.message : String(cause)}`;
        return false;
      }
      let wrong: string | undefined;
      try {
        wrong = check(built);
      } catch (cause) {
        wrong = `the check threw: ${cause instanceof Error ? cause.message : String(cause)}`;
      }
      if (wrong === undefined) return true;
      last = `${wrong}\n${tell(input, built)}`;
      return false;
    }),
    { seed, numRuns: runs },
  );
  // Re-run the shrunk case so the message describes it, not the last one tried.
  if (result.failed && result.counterexample) {
    const [input] = result.counterexample;
    try {
      const built = build(input);
      const wrong = check(built);
      if (wrong !== undefined) last = `${wrong}\n${tell(input, built)}`;
    } catch (cause) {
      last = `the combine threw: ${cause instanceof Error ? cause.message : String(cause)}`;
    }
  }
  const tried = `${result.numRuns} cases, ${result.numShrinks} shrinks, seed ${seed}`;
  if (findings.has(name)) {
    reports.push(result.failed ? `finding ${name}\n  (${tried})\n${last}` : `holds ${name}`);
    continue;
  }
  if (result.failed) failed.push(`${name} fails after ${tried}:\n${last}`);
  else compared += result.numRuns;
}

for (const report of reports) console.log(report);
if (failed.length > 0) {
  console.log(`differ ${failed.length}`);
  for (const line of failed) console.log(line);
  process.exit(1);
}
console.log(`compared ${compared}`);
