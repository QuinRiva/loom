import { useAtomValue } from "@effect/atom-react";
import { ListTodoIcon } from "lucide-react";

import { leftForYou } from "./leftForYouState";

/** The icon and label of the sidebar's Left for you button; the count shows above zero. */
export function useLeftForYouSidebarItem() {
  const count = useAtomValue(leftForYou.openCountAtom);
  return {
    label: count === 0 ? "Left for you" : `Left for you, ${count} open`,
    icon: (
      <>
        <ListTodoIcon />
        {count === 0 ? null : (
          <span
            aria-hidden
            className="absolute top-0 right-0 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.75 text-3xs leading-none font-semibold text-primary-foreground tabular-nums ring-2 ring-sidebar"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </>
    ),
  };
}
