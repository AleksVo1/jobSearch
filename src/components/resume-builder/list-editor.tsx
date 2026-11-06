"use client";

import { useState } from "react";

/** Keep separators while typing, but publish parsed values immediately (not on blur). */
export function ListEditor({ value, onChange, separator = ",", ...props }: {
  value: string[];
  onChange: (value: string[]) => void;
  separator?: "," | "\n";
} & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const source = JSON.stringify(value);
  const [editing, setEditing] = useState({ source, text: value.join(separator === "," ? ", " : "\n") });
  return <textarea {...props} value={editing.source === source ? editing.text : value.join(separator === "," ? ", " : "\n")}
    onChange={(event) => {
      const text = event.target.value;
      const parsed = text.split(separator).map((item) => item.trim()).filter(Boolean);
      setEditing({ source: JSON.stringify(parsed), text });
      onChange(parsed);
    }} />;
}
