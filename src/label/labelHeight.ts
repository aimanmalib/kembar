/** Height in px of the event label along the bottom edge, for code that has to stop above it. */
export const labelHeight = () => document.querySelector<HTMLElement>('[data-part="LabelBar"]')?.offsetHeight ?? 0;

/** For the panels and menus that place themselves in the window. */
export const aboveLabel = () => ({ bottom: labelHeight() });
