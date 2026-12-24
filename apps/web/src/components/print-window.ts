/**
 * The original's `printDoc` tail: a blank window, the document written into
 * it, and the print dialog raised once the fonts have had a moment. A
 * blocked popup or a refused dialog is a no-op, as the original's is.
 */
export function openPrintWindow(
  html: string,
  open: typeof globalThis.open = (...args) => globalThis.open(...args),
): boolean {
  const popup = open("", "_blank");
  if (!popup) return false;
  popup.document.write(html);
  popup.document.close();
  globalThis.setTimeout(() => {
    try {
      popup.focus();
      popup.print();
    } catch {
      // A blocked print dialog is a no-op, as the original's is.
    }
  }, 400);
  return true;
}

/**
 * The same window for a document that is still being read from the device.
 * The window opens during the press, because a browser blocks one opened
 * later, and the document is written in once it is ready. Nothing to print
 * closes the window again.
 */
export function openPrintWindowFor(
  html: Promise<string | undefined>,
  open: typeof globalThis.open = (...args) => globalThis.open(...args),
): boolean {
  const popup = open("", "_blank");
  if (!popup) return false;
  void html.then(
    (ready) => {
      if (!ready) {
        popup.close();
        return;
      }
      popup.document.write(ready);
      popup.document.close();
      globalThis.setTimeout(() => {
        try {
          popup.focus();
          popup.print();
        } catch {
          // A blocked print dialog is a no-op, as the original's is.
        }
      }, 400);
    },
    () => popup.close(),
  );
  return true;
}
