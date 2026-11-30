/**
 * Redesign spikes (#280) open behind the new shell's query string, as
 * `?shell=next&spike=<name>`.
 */
export function spikeFromLocation(location: Location): string | null {
  const query = new URLSearchParams(location.search);
  return query.get("shell") === "next" ? query.get("spike") : null;
}
