/** Redesign spikes (#280) open with `?spike=<name>` in the query string. */
export function spikeFromLocation(location: Location): string | null {
  return new URLSearchParams(location.search).get("spike");
}
