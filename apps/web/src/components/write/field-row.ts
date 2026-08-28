// 06.02's Publish Settings sidebar (269:1066) draws the article's metadata
// as label→value rows — 460x56, divided — where the phone frames draw the
// same fields as a label stacked above its control.
//
// That is ONE field in two shapes, not two fields. The sidebar and the
// phone's metadata block are the same DOM node moved by the editor's grid,
// so the shape has to come from a responsive class set on the field itself;
// a `layout` prop would be a second copy of every picker in the file that
// only one width ever renders.
//
// The breakpoint is `wide` (1440, defined in globals.css), not md: the
// sidebar is 520 wide and the frame gives the writing canvas 1040 beside
// it. Below 1440 there is no room for both, so the editor stays one column
// and these fields keep the stacked shape they already had.
export const FIELD_ROW =
  "wide:flex wide:min-h-[56px] wide:items-center wide:justify-between wide:gap-4 wide:border-b wide:border-border";

export const FIELD_LABEL =
  "mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted wide:mb-0 wide:shrink-0 wide:text-[13px] wide:font-medium wide:normal-case wide:tracking-normal wide:text-text-secondary";

// The control sits against the sidebar's right edge at that width, so its
// menu hangs from the right rather than running off it.
export const FIELD_MENU_ALIGN = "wide:left-auto wide:right-0";
