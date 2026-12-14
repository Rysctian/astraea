import { PanelLeft } from "lucide-react";
import {
  type ButtonHTMLAttributes,
  createContext,
  type HTMLAttributes,
  type ReactNode,
  useContext,
  useState,
} from "react";
import { cn } from "@/lib/utils";

interface SidebarContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

export function useSidebar(): SidebarContextValue {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error("useSidebar must be used within a SidebarProvider");
  }
  return ctx;
}

export function SidebarProvider({
  defaultOpen = true,
  className,
  children,
}: {
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [mobileOpen, setMobileOpen] = useState(false);

  function toggleSidebar() {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setMobileOpen((prev) => !prev);
      return;
    }
    setOpen((prev) => !prev);
  }

  return (
    <SidebarContext.Provider value={{ open, setOpen, mobileOpen, setMobileOpen, toggleSidebar }}>
      <div className={cn("flex min-h-svh w-full bg-sidebar text-foreground", className)}>
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

export function Sidebar({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  const { open, mobileOpen, setMobileOpen } = useSidebar();

  return (
    <>
      <button
        type="button"
        aria-label="Close navigation menu"
        tabIndex={mobileOpen ? 0 : -1}
        onClick={() => setMobileOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] transition-opacity duration-200 ease-out md:hidden motion-reduce:transition-none",
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        data-state={open ? "expanded" : "collapsed"}
        className={cn(
          "group/sidebar fixed inset-y-0 left-0 z-50 flex w-[236px] shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] md:sticky md:top-0 md:z-auto md:h-svh md:transition-[width] md:duration-250 md:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          mobileOpen
            ? "translate-x-0 border-r border-sidebar-border shadow-xl md:border-r-0 md:shadow-none"
            : "-translate-x-full md:translate-x-0",
          open ? "md:w-[236px]" : "md:w-[60px]",
          className,
        )}
        {...props}
      >
        <div className="flex h-full w-full flex-col overflow-hidden">{children}</div>
      </aside>
    </>
  );
}

export function SidebarHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { open } = useSidebar();
  return (
    <div
      className={cn(
        "flex h-12 shrink-0 items-center transition-[padding] duration-200",
        open ? "justify-between gap-2 px-3 pt-1" : "justify-center px-2 pt-1",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { open } = useSidebar();
  return (
    <div
      className={cn(
        "sidebar-scroll flex flex-1 flex-col gap-3.5 overflow-y-auto py-2 transition-[padding] duration-200",
        open ? "px-2.5" : "px-2",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { open } = useSidebar();
  return (
    <div
      className={cn(
        "mt-auto shrink-0 transition-[padding] duration-200",
        open ? "space-y-2.5 p-2.5" : "p-2",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarGroup({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex flex-col gap-0.5", className)} {...props} />;
}

export function SidebarGroupLabel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { open } = useSidebar();
  if (!open) {
    return (
      <div
        aria-hidden="true"
        className="mx-auto my-1.5 hidden h-px w-5 bg-sidebar-border md:block"
      />
    );
  }
  return (
    <div
      className={cn(
        "px-2.5 pb-1 pt-1 text-[11px] font-medium text-muted-foreground/85 select-none",
        className,
      )}
      {...props}
    />
  );
}

export function SidebarMenu({ className, ...props }: HTMLAttributes<HTMLUListElement>) {
  return <ul className={cn("flex flex-col gap-0.5", className)} {...props} />;
}

export function SidebarMenuItem({ className, ...props }: HTMLAttributes<HTMLLIElement>) {
  return <li className={cn("relative list-none", className)} {...props} />;
}

export function sidebarMenuButtonClasses(
  isActive = false,
  disabled = false,
  collapsed = false,
): string {
  return cn(
    "group relative flex items-center rounded-lg text-left text-[12.5px] transition-colors duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/25 motion-reduce:transition-none",
    collapsed ? "mx-auto h-8.5 w-8.5 justify-center px-0" : "h-8 w-full gap-2.5 px-2.5",
    disabled
      ? "cursor-default text-muted-foreground/50"
      : isActive
        ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
        : "cursor-pointer text-sidebar-foreground hover:bg-black/[0.035] hover:text-foreground dark:hover:bg-white/[0.05]",
  );
}

export function SidebarMenuButton({
  isActive = false,
  collapsed = false,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { isActive?: boolean; collapsed?: boolean }) {
  return (
    <button
      type="button"
      data-active={isActive}
      className={cn(sidebarMenuButtonClasses(isActive, props.disabled, collapsed), className)}
      {...props}
    />
  );
}

export function SidebarTrigger({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { open, toggleSidebar } = useSidebar();
  return (
    <button
      type="button"
      aria-label="Toggle sidebar"
      title={open ? "Collapse sidebar" : "Expand sidebar"}
      onClick={toggleSidebar}
      className={cn(
        "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-black/[0.05] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 dark:hover:bg-white/[0.08]",
        className,
      )}
      {...props}
    >
      <PanelLeft className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export function SidebarInset({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className="flex min-w-0 flex-1 flex-col p-2 md:pl-0">
      <div
        className={cn(
          "flex min-h-[calc(100svh-1rem)] min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/80 bg-background shadow-[0_1px_2px_rgba(0,0,0,0.025)]",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}
