import type { KeyboardEventHandler } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** A search box with its icon; `label` is both the placeholder and the accessible name. */
export default function SearchInput({
  value,
  onChange,
  label,
  onKeyDown,
  autoFocus,
  className,
  inputClassName,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
  autoFocus?: boolean;
  className?: string;
  inputClassName?: string;
}) {
  return (
    <div className={cn("relative w-full sm:w-56", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
        aria-label={label}
        onKeyDown={onKeyDown}
        autoFocus={autoFocus}
        className={cn("pl-9", inputClassName)}
      />
    </div>
  );
}
