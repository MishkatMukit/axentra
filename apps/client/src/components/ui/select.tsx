"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { ChevronDownIcon, ChevronsUpDownIcon, ChevronUpIcon } from "lucide-react";
import type * as React from "react";
import { useDialogContainer } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export const Select: typeof SelectPrimitive.Root = SelectPrimitive.Root;

const TRIGGER_SIZES = {
  sm: "h-8 gap-1.5 px-2.5 text-[13px]",
  default: "h-9 gap-2 px-3 text-[13px]",
  lg: "h-10 gap-2 px-3 text-[15px]",
} as const;

export type SelectSize = keyof typeof TRIGGER_SIZES;

export const selectTriggerIconClassName = "-me-0.5 size-4 shrink-0 text-text-muted";

export function selectTriggerClassName(size: SelectSize = "default") {
  return cn(
    "relative inline-flex w-full min-w-32 cursor-pointer select-none items-center justify-between rounded-md border border-border bg-surface text-left text-text shadow-xs/5 outline-none transition-[border-color,box-shadow] hover:border-ink-950/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink-950 aria-invalid:border-status-danger data-disabled:pointer-events-none data-disabled:bg-surface-muted data-disabled:opacity-65 data-popup-open:border-ink-950/40",
    TRIGGER_SIZES[size],
  );
}

export function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: SelectPrimitive.Trigger.Props & { size?: SelectSize }): React.ReactElement {
  return (
    <SelectPrimitive.Trigger className={cn(selectTriggerClassName(size), className)} data-slot="select-trigger" {...props}>
      {children}
      <SelectPrimitive.Icon data-slot="select-icon">
        <ChevronsUpDownIcon aria-hidden="true" className={selectTriggerIconClassName} />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

export function SelectValue({ className, ...props }: SelectPrimitive.Value.Props): React.ReactElement {
  return (
    <SelectPrimitive.Value
      className={cn("flex-1 truncate data-placeholder:text-text-muted/75", className)}
      data-slot="select-value"
      {...props}
    />
  );
}

export function SelectPopup({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "start",
  alignOffset = 0,
  alignItemWithTrigger = false,
  anchor,
  portalProps,
  ...props
}: SelectPrimitive.Popup.Props & {
  portalProps?: SelectPrimitive.Portal.Props;
  side?: SelectPrimitive.Positioner.Props["side"];
  sideOffset?: SelectPrimitive.Positioner.Props["sideOffset"];
  align?: SelectPrimitive.Positioner.Props["align"];
  alignOffset?: SelectPrimitive.Positioner.Props["alignOffset"];
  alignItemWithTrigger?: SelectPrimitive.Positioner.Props["alignItemWithTrigger"];
  anchor?: SelectPrimitive.Positioner.Props["anchor"];
}): React.ReactElement {
  const dialogContainer = useDialogContainer();

  return (
    <SelectPrimitive.Portal {...portalProps} container={portalProps?.container ?? dialogContainer ?? undefined}>
      <SelectPrimitive.Positioner
        align={align}
        alignItemWithTrigger={alignItemWithTrigger}
        alignOffset={alignOffset}
        anchor={anchor}
        className="z-50 select-none"
        data-slot="select-positioner"
        side={side}
        sideOffset={sideOffset}
      >
        <SelectPrimitive.Popup
          className="origin-(--transform-origin) text-text outline-none transition-[transform,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none"
          data-slot="select-popup"
          {...props}
        >
          <SelectPrimitive.ScrollUpArrow
            className="top-0 z-50 flex h-6 w-full cursor-default items-center justify-center rounded-t-lg bg-linear-to-b from-surface from-60% text-text-muted"
            data-slot="select-scroll-up-arrow"
          >
            <ChevronUpIcon aria-hidden="true" className="relative size-4" />
          </SelectPrimitive.ScrollUpArrow>
          <div className="relative h-full min-w-(--anchor-width) rounded-lg border border-border bg-surface shadow-lg">
            <SelectPrimitive.List className={cn("max-h-(--available-height) overflow-y-auto p-1", className)} data-slot="select-list">
              {children}
            </SelectPrimitive.List>
          </div>
          <SelectPrimitive.ScrollDownArrow
            className="bottom-0 z-50 flex h-6 w-full cursor-default items-center justify-center rounded-b-lg bg-linear-to-t from-surface from-60% text-text-muted"
            data-slot="select-scroll-down-arrow"
          >
            <ChevronDownIcon aria-hidden="true" className="relative size-4" />
          </SelectPrimitive.ScrollDownArrow>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({ className, children, ...props }: SelectPrimitive.Item.Props): React.ReactElement {
  return (
    <SelectPrimitive.Item
      className={cn(
        "grid min-h-8 cursor-pointer grid-cols-[1rem_minmax(0,1fr)] items-center gap-2 rounded-sm py-1.5 ps-2 pe-4 text-[13px] text-text outline-none data-disabled:pointer-events-none data-highlighted:bg-surface-muted data-highlighted:text-ink-950 data-selected:font-medium data-disabled:opacity-55",
        className,
      )}
      data-slot="select-item"
      {...props}
    >
      <SelectPrimitive.ItemIndicator className="col-start-1 text-mint-700">
        <svg aria-hidden="true" fill="none" height="16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.25" viewBox="0 0 24 24" width="16">
          <path d="M5.252 12.7 10.2 18.63 18.748 5.37" />
        </svg>
      </SelectPrimitive.ItemIndicator>
      <SelectPrimitive.ItemText className="col-start-2 min-w-0 truncate">{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

export function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props): React.ReactElement {
  return <SelectPrimitive.Separator className={cn("mx-2 my-1 h-px bg-border", className)} data-slot="select-separator" {...props} />;
}

export function SelectGroup(props: SelectPrimitive.Group.Props): React.ReactElement {
  return <SelectPrimitive.Group data-slot="select-group" {...props} />;
}

export function SelectLabel({ className, ...props }: SelectPrimitive.Label.Props): React.ReactElement {
  return (
    <SelectPrimitive.Label
      className={cn("inline-flex cursor-default items-center gap-2 text-[13px] font-medium text-text", className)}
      data-slot="select-label"
      {...props}
    />
  );
}

export function SelectGroupLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props): React.ReactElement {
  return (
    <SelectPrimitive.GroupLabel
      className={cn("px-2 py-1.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase", className)}
      data-slot="select-group-label"
      {...props}
    />
  );
}

export { SelectPrimitive, SelectPopup as SelectContent };
