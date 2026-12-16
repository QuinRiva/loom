// loom: the settings find shortcut focuses the Archive page's search (upstream's input, marked `data-archive-search`).

/** Focuses the Archive page's search when it is on screen; false leaves the shortcut to the settings search. */
export function focusArchiveSearch(): boolean {
  const input = document.querySelector<HTMLInputElement>("[data-archive-search]");
  input?.focus();
  input?.select();
  return input !== null;
}
