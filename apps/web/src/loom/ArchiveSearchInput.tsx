// loom: the Archive page's own search, which the settings find shortcut focuses .
import { SearchIcon } from "lucide-react";
import { useGT } from "gt-react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "../components/ui/input-group";

/** Focuses the Archive page's search when it is on screen; false leaves the shortcut to the settings search. */
export function focusArchiveSearch(): boolean {
  const input = document.querySelector<HTMLInputElement>("[data-archive-search]");
  input?.focus();
  input?.select();
  return input !== null;
}

export function ArchiveSearchInput(props: {
  readonly query: string;
  readonly onChange: (query: string) => void;
}) {
  const gt = useGT();
  return (
    <InputGroup className="**:[input]:h-8">
      <InputGroupAddon>
        <SearchIcon aria-hidden className="size-3.5" />
      </InputGroupAddon>
      {/* Native search inputs clear on Escape even during IME composition. */}
      <InputGroupInput
        data-archive-search
        type="text"
        role="searchbox"
        enterKeyHint="search"
        value={props.query}
        onChange={(event) => props.onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || event.nativeEvent.isComposing || event.keyCode === 229)
            return;
          event.preventDefault();
          if (props.query.length > 0 || event.repeat) {
            event.stopPropagation();
            props.onChange("");
          } else event.currentTarget.blur();
        }}
        placeholder={gt`Search archived threads`}
        aria-label={gt`Search archived threads`}
        size="sm"
      />
    </InputGroup>
  );
}
