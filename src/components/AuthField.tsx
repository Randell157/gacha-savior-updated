import { Input } from "@/components/ui/input";
import type { OfflineLock } from "@/hooks/useOfflineLock";

/** A labeled field of Log in, Create account and Forgot password. It has no `name`, so a submit before the JavaScript loads can't put it in the address. */
export default function AuthField({
  id,
  label,
  type,
  autoComplete,
  value,
  onChange,
  lock,
  children,
}: {
  id: string;
  /** Also the placeholder */
  label: string;
  type: "text" | "email" | "password";
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  lock: OfflineLock;
  /** Shown under the field */
  children?: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <Input
        id={id}
        type={type}
        autoComplete={autoComplete}
        required
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...lock.field}
      />
      {children}
    </div>
  );
}
