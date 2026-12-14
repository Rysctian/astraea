import { Check, ChevronDown } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function Select({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative flex w-full items-center">
      <select
        data-slot="select"
        className={cn(
          "flex h-9 w-full min-w-0 cursor-pointer appearance-none rounded-lg border border-border bg-background py-1 pr-8 pl-3 text-xs font-medium text-foreground transition-[color,box-shadow,border-color] hover:border-input hover:bg-muted/35 focus-visible:border-foreground/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-foreground/8 aria-invalid:border-destructive aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        {...props}
      />
      <ChevronDown
        className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}

export interface SelectMenuOption {
  value: string;
  label: string;
}

export function SelectMenu({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Select...",
  disabled = false,
  align = "start",
  className,
}: {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SelectMenuOption[];
  placeholder?: string;
  disabled?: boolean;
  align?: "start" | "center" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((opt) => opt.value === value);

  return (
    <PopoverRoot open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          data-state={open ? "open" : "closed"}
          className={cn(
            "inline-flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-background px-3 py-1.5 text-left text-xs font-medium text-foreground transition-all duration-150 hover:border-input hover:bg-muted/35 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
            open
              ? "border-foreground/40 ring-3 ring-foreground/8"
              : "border-border focus-visible:border-foreground/40 focus-visible:ring-3 focus-visible:ring-foreground/8",
            className,
          )}
        >
          <span className={cn("truncate", !selected && "font-normal text-muted-foreground")}>
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
              open && "rotate-180 text-foreground",
            )}
            aria-hidden="true"
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        className="menu-surface max-h-72 min-w-[var(--radix-popover-trigger-width)] w-auto overflow-y-auto rounded-xl border border-border/80 bg-popover p-1.5 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.05)]"
      >
        <div role="listbox" className="flex flex-col gap-0.5">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onValueChange(opt.value);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-4 rounded-lg px-2.5 py-2 text-left text-xs transition-colors",
                  isSelected
                    ? "bg-muted font-medium text-foreground"
                    : "text-foreground/85 hover:bg-muted/60 hover:text-foreground",
                )}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </PopoverRoot>
  );
}
