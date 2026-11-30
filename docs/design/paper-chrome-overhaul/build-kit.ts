import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { buildAllArtboards, type ArtboardSpec } from "./artboards";
import { overviewPage } from "./canvas";
import { esc } from "./primitives";
import { checkBoards, checkContrast, checkPlacements } from "./check";
import { buildTokensCss, DARK, FONT_MONO, FONT_SANS } from "./tokens";

const OUT_DIR = import.meta.dir;
const ARTBOARDS_DIR = join(OUT_DIR, "artboards");

function standalonePage(board: ArtboardSpec): string {
  const bg = board.theme === "light" ? "#d9dbdf" : "#0a0a0b";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(board.title)} — Chalk Paper Chrome Kit</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: ${bg};
    font-family: ${FONT_SANS};
    -webkit-font-smoothing: antialiased;
  }
</style>
</head>
<body>
${board.html}
</body>
</html>
`;
}

function galleryPage(
  boards: readonly ArtboardSpec[],
  tokensCss: string,
): string {
  const payloads: Record<string, string> = {};
  for (const b of boards) {
    payloads[b.id] = b.html;
  }

  const cards = boards
    .map((b) => {
      const scale = Math.min(1, 560 / b.width);
      const previewW = Math.round(b.width * scale);
      const previewH = Math.round(b.height * scale);
      return `<section class="card" data-board-id="${esc(b.id)}">
        <div class="card-head">
          <div class="card-meta">
            <span class="num">${esc(b.number)}</span>
            <div>
              <h2>${esc(b.title)}</h2>
              <p>${esc(b.subtitle)}</p>
            </div>
          </div>
          <div class="card-actions">
            <span class="dims">${b.width}×${b.height}</span>
            <a class="btn ghost" href="artboards/${esc(b.id)}.html" target="_blank">Open 1:1</a>
            <button class="btn primary" data-copy="${esc(b.id)}">Copy for Paper</button>
          </div>
        </div>
        <div class="preview-stage">
          <div class="scale-box" style="width:${previewW}px;height:${previewH}px;">
            <div class="scale-inner" style="width:${b.width}px;height:${b.height}px;transform:scale(${scale});">
              ${b.html}
            </div>
          </div>
        </div>
      </section>`;
    })
    .join("");

  const jsonPayloads = JSON.stringify(payloads).replace(
    /<\/script/gi,
    "<\\/script",
  );
  const jsonTokens = JSON.stringify(tokensCss).replace(
    /<\/script/gi,
    "<\\/script",
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Chalk — Paper Chrome Overhaul Design Kit</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    background: #0d0d0e;
    color: ${DARK.ink};
    font-family: ${FONT_SANS};
    font-size: 13px;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
  }
  .top {
    position: sticky;
    top: 0;
    z-index: 30;
    background: rgba(20, 20, 21, 0.92);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid ${DARK.border};
    padding: 14px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }
  .top h1 { font-size: 15px; font-weight: 600; letter-spacing: -0.2px; }
  .top p { font-size: 12px; color: ${DARK.muted}; margin-top: 2px; }
  .top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .grid {
    max-width: 1320px;
    margin: 0 auto;
    padding: 24px 28px 64px;
    display: flex;
    flex-wrap: wrap;
    gap: 22px;
    align-items: flex-start;
  }
  .card {
    flex: 1 1 580px;
    max-width: 620px;
    background: ${DARK.chrome};
    border: 1px solid ${DARK.borderStrong};
    border-radius: 12px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .card-head {
    padding: 12px 14px;
    border-bottom: 1px solid ${DARK.border};
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .card-meta { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .num {
    width: 26px;
    height: 26px;
    border-radius: 6px;
    background: ${DARK.well};
    color: ${DARK.inkSoft};
    font-family: ${FONT_MONO};
    font-size: 11px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .card-meta h2 { font-size: 13px; font-weight: 600; color: ${DARK.ink}; }
  .card-meta p { font-size: 11px; color: ${DARK.muted}; margin-top: 1px; }
  .card-actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .dims { font-family: ${FONT_MONO}; font-size: 11px; color: ${DARK.muted}; margin-right: 4px; }
  .btn {
    height: 28px;
    padding: 0 10px;
    border-radius: 6px;
    border: 1px solid ${DARK.borderStrong};
    background: ${DARK.well};
    color: ${DARK.ink};
    font: inherit;
    font-size: 11.5px;
    font-weight: 500;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn:hover { background: ${DARK.active}; }
  .btn.primary {
    background: ${DARK.accent};
    border-color: ${DARK.accent};
    color: #fff;
  }
  .btn.primary:hover { filter: brightness(1.08); }
  .btn.copied {
    background: #1f7a3e;
    border-color: #1f7a3e;
    color: #fff;
  }
  .preview-stage {
    padding: 18px;
    background: #101012;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }
  .scale-box {
    position: relative;
    overflow: hidden;
    border-radius: 6px;
    box-shadow: 0 8px 28px rgba(0,0,0,0.45);
  }
  .scale-inner {
    transform-origin: top left;
    pointer-events: none;
  }
  .toast {
    position: fixed;
    bottom: 20px;
    right: 20px;
    padding: 10px 14px;
    border-radius: 8px;
    background: ${DARK.popover};
    border: 1px solid ${DARK.borderStrong};
    color: ${DARK.ink};
    font-size: 12px;
    box-shadow: 0 12px 32px rgba(0,0,0,0.5);
    opacity: 0;
    transform: translateY(8px);
    transition: opacity 160ms ease, transform 160ms ease;
    pointer-events: none;
    z-index: 50;
  }
  .toast.show { opacity: 1; transform: translateY(0); }
</style>
</head>
<body>
  <header class="top">
    <div>
      <h1>Chalk · Paper chrome overhaul: ${boards.length} boards</h1>
      <p>Click <strong>Copy for Paper</strong> on any screen, then press <strong>Ctrl+V</strong> inside your Chalk Design System page in Paper Desktop.</p>
    </div>
    <div class="top-actions">
      <button class="btn" id="copyTokensBtn">Copy CSS Tokens</button>
    </div>
  </header>

  <main class="grid">
    ${cards}
  </main>

  <div class="toast" id="toast"></div>

  <script>
    const PAYLOADS = ${jsonPayloads};
    const TOKENS_CSS = ${jsonTokens};
    const toast = document.getElementById("toast");
    let timer;

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add("show");
      clearTimeout(timer);
      timer = setTimeout(() => toast.classList.remove("show"), 2600);
    }

    async function copyHtmlForPaper(html, btn, label) {
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          const item = new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([html], { type: "text/plain" }),
          });
          await navigator.clipboard.write([item]);
        } else {
          await navigator.clipboard.writeText(html);
        }
        const orig = btn.textContent;
        btn.textContent = "Copied · Ctrl+V in Paper";
        btn.classList.add("copied");
        showToast("Copied " + label + " as text/html — press Ctrl+V in Paper Desktop.");
        setTimeout(() => {
          btn.textContent = orig;
          btn.classList.remove("copied");
        }, 2000);
      } catch (err) {
        showToast("Clipboard blocked in file:// mode. Run: bun docs/design/paper-chrome-overhaul/copy-to-paper.ts " + label);
      }
    }

    document.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-copy");
        copyHtmlForPaper(PAYLOADS[id], btn, id);
      });
    });

    document.getElementById("copyTokensBtn").addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      await navigator.clipboard.writeText(TOKENS_CSS);
      const orig = btn.textContent;
      btn.textContent = "Tokens copied";
      btn.classList.add("copied");
      showToast("Copied tokens.css for Paper Theme / CSS import.");
      setTimeout(() => {
        btn.textContent = orig;
        btn.classList.remove("copied");
      }, 2000);
    });
  </script>
</body>
</html>
`;
}

async function main(): Promise<void> {
  mkdirSync(ARTBOARDS_DIR, { recursive: true });
  const boards = buildAllArtboards();
  const tokensCss = buildTokensCss();

  const problems = [...checkContrast(), ...checkPlacements(boards), ...checkBoards(boards)];
  if (problems.length > 0) {
    console.error(`${problems.length} problem(s). Nothing was written.`);
    for (const line of problems) console.error(`  ${line}`);
    process.exit(1);
  }

  await Bun.write(join(OUT_DIR, "tokens.css"), tokensCss);
  for (const board of boards) {
    await Bun.write(
      join(ARTBOARDS_DIR, `${board.id}.html`),
      standalonePage(board),
    );
  }
  await Bun.write(join(ARTBOARDS_DIR, "all.html"), overviewPage(boards));
  await Bun.write(join(OUT_DIR, "index.html"), galleryPage(boards, tokensCss));

  console.log(`Built ${boards.length} Paper-ready artboards in ${OUT_DIR}`);
}

await main();
