import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ALL_NAV_ITEMS } from "@/lib/nav";
import { CornerDownLeft, Search } from "lucide-react";

/**
 * Global navigation palette (⌘K / Ctrl+K). Searches the route map by label,
 * group, hint and keyword — no data queries, so nothing can leak outside the
 * user's scope.
 */
export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const go = (to: string) => {
    onOpenChange(false);
    void navigate({ to });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-0 gap-0 max-w-xl overflow-hidden">
        <DialogTitle className="sr-only">Go to page</DialogTitle>
        <Command shouldFilter>
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder="Search pages: tickets, claims, audit, reports…"
              className="border-0 focus:ring-0 h-11"
            />
          </div>
          <CommandList className="max-h-80">
            <CommandEmpty>No page matches “{query}”.</CommandEmpty>
            <CommandGroup heading="Jump to">
              {ALL_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <CommandItem
                    key={item.to}
                    value={[item.label, item.group, item.hint ?? "", ...(item.keywords ?? []), item.to].join(" ")}
                    onSelect={() => go(item.to)}
                    className="gap-2.5"
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{item.label}</span>
                    <span className="text-xs text-muted-foreground truncate">{item.hint}</span>
                    <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground/70">{item.group}</span>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          <div className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground flex items-center gap-1.5">
            <CornerDownLeft className="h-3 w-3" /> to open
            <span className="mx-1 opacity-40">·</span>
            <kbd className="rounded border border-border px-1">esc</kbd> to close
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
