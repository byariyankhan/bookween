import { useEffect } from "react";
import { isOtherNavPopoverEvent, NAV_POPOVER_OPEN_EVENT, type NavPopoverId } from "@/lib/nav-popovers";

// The two effects every navbar popover mounted by hand: close on Escape,
// and close when a sibling popover announces it opened. Three components
// carried them as identical copies (profile menu, notifications, messages);
// Messages keeps its own Escape handler because it also has to close the
// floating chat window, so only the sibling-close half is shared there.

export function useEscapeToClose(close: () => void) {
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [close]);
}

export function useCloseOnOtherNavPopover(id: NavPopoverId, close: () => void) {
  useEffect(() => {
    function handleOpen(event: Event) {
      if (isOtherNavPopoverEvent(event, id)) close();
    }
    window.addEventListener(NAV_POPOVER_OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(NAV_POPOVER_OPEN_EVENT, handleOpen);
  }, [id, close]);
}
