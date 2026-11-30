/**
 * A menu that closes gives focus back to its trigger one frame later. An
 * action that opens a field elsewhere, such as the Variation's name, runs
 * after that, so the caret stays in the field the Coach asked for.
 */
export function afterFocusReturns(action: (() => void) | undefined) {
  return () => {
    requestAnimationFrame(() => requestAnimationFrame(() => action?.()));
  };
}
