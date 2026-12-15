"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { CustomSelect, type CustomSelectOption } from "@/components/common/custom-select";
import { NativeSelect } from "@/components/ui/native-select";

// A single successful field before and after hydration, even with scripts off.
// Do not replace a native picker while it has focus or an unsent change.
export function GetFilterSelect({ name, label, options, defaultValue, dynamicOptions = false, renderAfter, resetValue }: {
  name: string;
  label: string;
  options: CustomSelectOption[];
  defaultValue?: string;
  dynamicOptions?: boolean;
  // Render a dependent field from the current, not just submitted, choice.
  renderAfter?: (value: string | undefined) => ReactNode;
  // A dependent picker may temporarily omit its applied value while its
  // parent is being edited. Reset restores both applied values together.
  resetValue?: string;
}) {
  const id = useId();
  const field = useRef<HTMLDivElement>(null);
  const [enhanced, setEnhanced] = useState(false);
  const initial = options.find(item => !item.disabled && item.value === defaultValue)?.value
    ?? options.find(item => !item.disabled)?.value;

  const nativeChoice = useRef<string | undefined>(undefined);
  const [draft, setDraft] = useState<string>();
  // A source can disappear when pilot access changes. Forget only a draft
  // that is no longer offered; do not remount a focused trigger or erase DOU.
  if (draft !== undefined && !options.some(item => !item.disabled && item.value === draft)) {
    setDraft(undefined);
  }

  useLayoutEffect(() => {
    if (!enhanced || !dynamicOptions) return;
    const form = field.current?.closest("form");
    if (!form) return;
    const reset = (event: Event) => {
      // Controlled fields own reset. Native FormData must agree immediately.
      const input = form.elements.namedItem(name);
      if (input instanceof HTMLInputElement) input.defaultValue = resetValue ?? initial ?? "";
      queueMicrotask(() => { if (!event.defaultPrevented) setDraft(undefined); });
    };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [dynamicOptions, enhanced, initial, name, resetValue]);

  useLayoutEffect(() => {
    if (enhanced) return;
    const native = field.current?.querySelector("select");
    if (!native) return;
    // A removed option makes the browser silently select the first item.
    // Preserve a valid edit instead; if it disappeared use the applied filter.
    if (dynamicOptions) {
      const pending = nativeChoice.current ?? native.value;
      let next = initial ?? "";
      for (const option of native.options) {
        if (!option.disabled && option.value === pending) next = pending;
        const selected = option.value === initial;
        if (option.defaultSelected !== selected) option.defaultSelected = selected;
      }
      if (native.value !== next) native.value = next;
      nativeChoice.current = next;
    }
    const remember = () => {
      nativeChoice.current = native.value;
      if (renderAfter) setDraft(native.value);
    };
    const reset = () => { queueMicrotask(remember); schedule(); };
    const form = native.form;
    let frame = 0;
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // A user can change the native source before React attaches.
        if (native && renderAfter && native.value !== (initial ?? "")) remember();
        if (native && document.activeElement !== native && native.value === (initial ?? "")) {
          setEnhanced(true);
        }
      });
    }
    schedule();
    native.addEventListener("blur", schedule);
    if (dynamicOptions) native.addEventListener("change", remember);
    form?.addEventListener("reset", reset);
    return () => {
      cancelAnimationFrame(frame);
      native.removeEventListener("blur", schedule);
      native.removeEventListener("change", remember);
      form?.removeEventListener("reset", reset);
    };
  }, [dynamicOptions, enhanced, initial, options, renderAfter]);

  const control = (
    <div ref={field} className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">{label}</label>
      {enhanced ? (
        <CustomSelect key={dynamicOptions ? name : initial} id={id} name={name} ariaLabel={label}
          {...(dynamicOptions ? { value: draft ?? initial, onValueChange: setDraft } : { defaultValue: initial })}
          options={options} buttonClassName="bg-background dark:bg-background"
          dropdownClassName="[&_[data-selected][data-highlighted]]:bg-primary [&_[data-selected][data-highlighted]]:text-primary-foreground" />
      ) : (
        <NativeSelect key={dynamicOptions ? name : initial} id={id} name={name} aria-label={label}
          defaultValue={initial} disabled={initial === undefined} className="bg-background">
          {options.map(item => (
            <option key={item.value} value={item.value} disabled={item.disabled}>{item.label}</option>
          ))}
        </NativeSelect>
      )}
    </div>
  );
  return renderAfter ? <>{control}{renderAfter(draft ?? initial)}</> : control;
}
