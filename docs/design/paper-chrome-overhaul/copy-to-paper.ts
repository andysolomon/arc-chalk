/**
 * Copies any Chalk Paper-chrome artboard onto the Wayland clipboard as `text/html`
 * so pressing Ctrl+V in Paper Desktop pastes it directly as native editable Flexbox layers.
 *
 * Usage:
 *   bun docs/design/paper-chrome-overhaul/copy-to-paper.ts list
 *   bun docs/design/paper-chrome-overhaul/copy-to-paper.ts 02
 *   bun docs/design/paper-chrome-overhaul/copy-to-paper.ts 03-editor-player-selected-dark
 *   bun docs/design/paper-chrome-overhaul/copy-to-paper.ts tokens
 *   bun docs/design/paper-chrome-overhaul/copy-to-paper.ts all
 *   bun docs/design/paper-chrome-overhaul/copy-to-paper.ts 32-43
 *
 * `all` and a range copy several boards in one wrapper, laid out in rows.
 * After pasting, press Ctrl+Shift+G in Paper to ungroup the wrapper.
 */
import { buildAllArtboards } from "./artboards";
import { canvasHtml } from "./canvas";
import { buildTokensCss } from "./tokens";

const arg = process.argv[2] ?? "list";
const boards = buildAllArtboards();

if (arg === "list" || arg === "--help" || arg === "-h") {
  console.log("Chalk Paper Chrome Overhaul — Copy to Paper (text/html)");
  console.log("");
  for (const b of boards) {
    console.log(`  ${b.number}  ${b.id.padEnd(34)} ${b.width}×${b.height}  ${b.title}`);
  }
  console.log("");
  console.log("  tokens  Copy Tailwind v4 / CSS variables (tokens.css)");
  console.log("  all     Copy every board in one wrapper, laid out in rows");
  console.log("  32-43   Copy a range of boards the same way");
  console.log("");
  console.log("Example:");
  console.log("  bun docs/design/paper-chrome-overhaul/copy-to-paper.ts 02");
  process.exit(0);
}

async function copyClipboard(content: string, mime: string): Promise<void> {
  const proc = Bun.spawn(["wl-copy", "--type", mime], {
    stdin: new Blob([content]),
    stdout: "inherit",
    stderr: "inherit",
  });
  const code = await proc.exited;
  if (code !== 0) {
    console.error(`wl-copy failed with exit code ${code}`);
    process.exit(code);
  }
}

if (arg === "tokens") {
  await copyClipboard(buildTokensCss(), "text/plain");
  console.log("Copied tokens.css to clipboard (text/plain).");
  process.exit(0);
}

const range = arg.match(/^(\d+)-(\d+)$/);
if (arg === "all" || range) {
  const picked = range
    ? boards.filter((b) => Number(b.number) >= Number(range[1]) && Number(b.number) <= Number(range[2]))
    : boards;
  if (picked.length === 0) {
    console.error(`No artboards in "${arg}". Run with "list" to see options.`);
    process.exit(1);
  }
  await copyClipboard(canvasHtml(picked), "text/html");
  console.log(`Copied ${picked.length} boards in one wrapper as text/html.`);
  console.log("In Paper Desktop press Ctrl+V on the canvas, then Ctrl+Shift+G to ungroup the wrapper.");
  process.exit(0);
}

const match = boards.find(
  (b) =>
    b.number === arg ||
    b.number === arg.padStart(2, "0") ||
    b.id === arg ||
    b.id.includes(arg),
);

if (!match) {
  console.error(`No artboard matched "${arg}". Run with "list" to see options.`);
  process.exit(1);
}

await copyClipboard(match.html, "text/html");
console.log(
  `Copied [${match.number}] ${match.title} (${match.width}×${match.height}) as text/html.`,
);
console.log(
  "Switch to Paper Desktop and press Ctrl+V to paste as editable Flexbox layers.",
);
