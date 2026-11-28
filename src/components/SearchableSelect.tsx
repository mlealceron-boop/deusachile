import { Children, isValidElement, useId, useState, type ReactNode } from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { matchesName, customNameOption } from "@/lib/name-search";
import { cn } from "@/lib/utils";

interface ChildProps {
  children?: ReactNode;
  value?: string;
  placeholder?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
}

function textOf(node: ReactNode): string {
  return Children.toArray(node).map((child) => {
    if (typeof child === "string" || typeof child === "number") return String(child);
    return isValidElement<ChildProps>(child) ? textOf(child.props.children) : "";
  }).join("");
}

/** Reuses existing Select option declarations, preserving their filtered data and IDs. */
export function SearchableSelect({ value, onValueChange, children, disabled = false, allowCustom = false }: {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  disabled?: boolean;
  allowCustom?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const listId = useId();
  const options: { value: string; label: ReactNode; text: string; disabled: boolean }[] = [];
  let trigger: ChildProps = {};
  let placeholder = "Selecciona una opción";
  function visit(nodes: ReactNode) {
    Children.forEach(nodes, (child) => {
      if (!isValidElement<ChildProps>(child)) return;
      if (child.type === SelectItem && child.props.value) {
        options.push({ value: child.props.value, label: child.props.children, text: textOf(child.props.children), disabled: child.props.disabled ?? false });
        return;
      }
      if (child.type === SelectTrigger) trigger = child.props;
      if (child.type === SelectValue && child.props.placeholder) placeholder = child.props.placeholder;
      visit(child.props.children);
    });
  }
  visit(children);
  const selected = options.find((option) => option.value === value);
  const customValue = customNameOption(search, options.map((option) => option.text), allowCustom);
  const selectedLabel = selected?.label ?? (allowCustom && value ? value : placeholder);
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); setSearch(""); }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-controls={listId}
          id={trigger.id} disabled={disabled || trigger.disabled}
          className={cn("h-9 w-full min-w-0 justify-between px-3 font-normal", trigger.className)}>
          <span className={cn("truncate text-left", !selected && !(allowCustom && value) && "text-muted-foreground")}>{selectedLabel}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" side="bottom" collisionPadding={16} className="z-[60] w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0">
        <Command shouldFilter={false}>
          <CommandInput aria-label={allowCustom ? "Buscar o escribir nombre" : "Buscar por nombre"} placeholder={allowCustom ? "Buscar o escribir nombre…" : "Buscar por nombre…"} value={search} onValueChange={setSearch} />
          <CommandList id={listId} className="max-h-[min(300px,var(--radix-popover-content-available-height))] overscroll-contain">
            <CommandEmpty>Sin resultados</CommandEmpty>
            <CommandGroup>
              {options.filter((option) => matchesName(option.text, search)).map((option) => (
                <CommandItem key={option.value} value={option.value} disabled={option.disabled}
                  onSelect={() => { onValueChange(option.value); setOpen(false); setSearch(""); }}>
                  <Check className={cn("shrink-0", value === option.value ? "opacity-100" : "opacity-0")} />
                  <span className="min-w-0 break-words">{option.label}</span>
                </CommandItem>
              ))}
              {customValue && (
                <CommandItem value={`custom:${customValue}`} onSelect={() => {
                  onValueChange(customValue);
                  setOpen(false);
                  setSearch("");
                }}>
                  <Plus className="shrink-0" />
                  <span className="min-w-0 break-words">Agregar “{customValue}”</span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}