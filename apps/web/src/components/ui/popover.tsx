import * as PopoverPrimitive from "@radix-ui/react-popover";
import type { ComponentProps, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PopoverRoot(props: ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

export function PopoverTrigger(props: ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

export function PopoverAnchor(props: ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />;
}

export function PopoverContent({
  className,
  align = "center",
  sideOffset = 6,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        className={cn(
          "menu-surface z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-xl border border-border/80 bg-popover p-3 text-popover-foreground shadow-[0_12px_32px_-8px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.05)] outline-hidden",
          className,
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

/**
 * Convenience wrapper used by filter & column popovers across the workspace,
 * powered by Radix UI Popover for accessible portals, collision detection, and Escape handling.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  align = "start",
  side = "bottom",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  className?: string;
  children: ReactNode;
}) {
  return (
    <PopoverRoot open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} side={side} className={cn("min-w-48 w-auto p-2", className)}>
        {children}
      </PopoverContent>
    </PopoverRoot>
  );
}

export function PopoverLabel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="popover-label"
      className={cn("px-2 py-1.5 text-[11px] font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}

export function PopoverSeparator({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="popover-separator"
      className={cn("-mx-2 my-1.5 h-px bg-border/80", className)}
      {...props}
    />
  );
}
