import { Check, ChevronsUpDown, Search, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@/components/ui/popover";
import type { ApiEmployee } from "@/lib/api";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "E";
  if (parts.length === 1) return (parts[0] ?? "E").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export function EmployeeMultiSelectPopover({
  employees,
  value,
  onChange,
  disabled = false,
  placeholder = "Select target employee(s)...",
  searchPlaceholder = "Search by name, ID, or department...",
  maxSelection = 500,
  maxVisibleChips = 8,
  id,
}: {
  employees: ApiEmployee[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  maxSelection?: number;
  maxVisibleChips?: number;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const employeeById = useMemo(() => new Map(employees.map((e) => [e.employeeId, e])), [employees]);

  const filteredEmployees = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return employees;
    return employees.filter((e) => {
      const fullName = `${e.firstName} ${e.lastName}`.toLowerCase();
      return (
        fullName.includes(term) ||
        e.employeeId.toLowerCase().includes(term) ||
        (e.department ?? "").toLowerCase().includes(term) ||
        (e.position ?? "").toLowerCase().includes(term)
      );
    });
  }, [employees, search]);

  const toggleEmployee = (employeeId: string) => {
    if (disabled) return;
    if (value.includes(employeeId)) {
      onChange(value.filter((item) => item !== employeeId));
    } else if (value.length < maxSelection) {
      onChange([...value, employeeId]);
    }
  };

  const selectAllFiltered = () => {
    if (disabled) return;
    const merged = new Set(value);
    for (const emp of filteredEmployees) {
      if (merged.size >= maxSelection) break;
      merged.add(emp.employeeId);
    }
    onChange(Array.from(merged));
  };

  const triggerLabel = useMemo(() => {
    if (value.length === 0) return placeholder;
    if (value.length === 1) {
      const firstId = value[0] ?? "";
      const emp = employeeById.get(firstId);
      return emp ? `${emp.firstName} ${emp.lastName} (${emp.employeeId})` : firstId;
    }
    return `${value.length} employees selected`;
  }, [value, employeeById, placeholder]);

  const visibleChips = value.slice(0, maxVisibleChips);
  const overflowCount = Math.max(0, value.length - maxVisibleChips);

  return (
    <div className="space-y-2">
      {!disabled ? (
        <PopoverRoot
          open={open}
          onOpenChange={(next) => {
            setOpen(next);
            if (!next) setSearch("");
          }}
        >
          <PopoverTrigger asChild>
            <button
              id={id}
              type="button"
              role="combobox"
              aria-expanded={open}
              className={cn(
                "flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-xs shadow-2xs transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                value.length === 0 ? "text-muted-foreground" : "font-medium text-foreground",
              )}
            >
              <span className="truncate">{triggerLabel}</span>
              <span className="flex shrink-0 items-center gap-1.5">
                {value.length > 0 ? (
                  <Badge variant="blue" className="px-1.5 py-0 text-[10px]">
                    {value.length}
                  </Badge>
                ) : null}
                <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </span>
            </button>
          </PopoverTrigger>

          <PopoverContent
            align="start"
            sideOffset={6}
            className="z-[60] w-(--radix-popover-trigger-width) overflow-hidden p-0 shadow-lg"
          >
            {/* Sticky Search Bar */}
            <div className="border-b border-border p-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="h-8 pr-7 pl-8 text-xs"
                  autoFocus
                />
                {search ? (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch("")}
                    className="absolute right-2 top-2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] text-muted-foreground">
                  {filteredEmployees.length}{" "}
                  {filteredEmployees.length === 1 ? "employee" : "employees"}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllFiltered}
                    disabled={filteredEmployees.length === 0}
                    className="cursor-pointer text-[11px] font-medium text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Select all
                  </button>
                  <span className="text-border">·</span>
                  <button
                    type="button"
                    onClick={() => onChange([])}
                    disabled={value.length === 0}
                    className="cursor-pointer text-[11px] font-medium text-muted-foreground hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Clear
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Employee List */}
            <div
              onWheel={(e) => e.stopPropagation()}
              className="max-h-60 divide-y divide-border/50 overflow-y-auto"
            >
              {filteredEmployees.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-xs text-muted-foreground">
                  <Users className="h-4 w-4 opacity-60" aria-hidden="true" />
                  <span>No matching employees found</span>
                </div>
              ) : (
                filteredEmployees.map((emp) => {
                  const checked = value.includes(emp.employeeId);
                  const fullName = `${emp.firstName} ${emp.lastName}`;
                  return (
                    <button
                      key={emp.employeeId}
                      type="button"
                      onClick={() => toggleEmployee(emp.employeeId)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2.5 px-3 py-2 text-left transition-colors",
                        checked ? "bg-primary/[0.06]" : "hover:bg-muted/50",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background",
                          )}
                        >
                          {checked ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
                        </span>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          {getInitials(fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-foreground">{fullName}</p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            <span className="font-mono">{emp.employeeId}</span>
                            {emp.department ? ` · ${emp.department}` : ""}
                          </p>
                        </div>
                      </div>
                      {emp.position ? (
                        <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                          {emp.position}
                        </span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-3 py-2">
              <span className="text-[11px] text-muted-foreground">{value.length} selected</span>
              <Button
                type="button"
                size="sm"
                className="h-7 px-2.5 text-[11px]"
                onClick={() => setOpen(false)}
              >
                Done
              </Button>
            </div>
          </PopoverContent>
        </PopoverRoot>
      ) : null}

      {/* Selected Employee Chips */}
      {value.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-muted/20 p-2">
          {visibleChips.map((empId) => {
            const emp = employeeById.get(empId);
            const name = emp ? `${emp.firstName} ${emp.lastName}` : empId;
            return (
              <span
                key={empId}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-foreground shadow-2xs"
              >
                <span className="max-w-[160px] truncate">{name}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{empId}</span>
                {!disabled ? (
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => toggleEmployee(empId)}
                    className="cursor-pointer rounded text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                ) : null}
              </span>
            );
          })}
          {overflowCount > 0 ? <Badge variant="neutral">+{overflowCount} more</Badge> : null}
        </div>
      ) : null}
    </div>
  );
}
