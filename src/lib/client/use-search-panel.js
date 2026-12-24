"use client";

import { useEffect, useState } from "react";

const TYPING_MS = 250;

/**
 * State of a search panel (`AdminSearchToggleButton` + `AdminSearchCard`):
 * closed at first, like every other one. `fields` follow the typing, and
 * `applied` follows them once it stops. `empty` must keep its identity.
 */
export function useSearchPanel(empty) {
  const [open, setOpen] = useState(false);
  const [fields, setFields] = useState(empty);
  const [applied, setApplied] = useState(empty);

  useEffect(() => {
    if (fields === applied) return;
    const timer = setTimeout(() => setApplied(fields), TYPING_MS);
    return () => clearTimeout(timer);
  }, [fields, applied]);

  const activeCount = Object.values(fields).filter((v) => v.trim()).length;
  return {
    fields,
    applied,
    activeCount,
    /** Props of an input or select for one of the fields. */
    field: (name) => ({
      value: fields[name],
      onChange: (e) => {
        const { value } = e.target;
        setFields((old) => ({ ...old, [name]: value }));
      },
    }),
    toggle: { open, activeCount, onToggle: () => setOpen((old) => !old) },
    card: {
      open,
      onSubmit: () => setApplied(fields),
      onReset: () => {
        setFields(empty);
        setApplied(empty);
      },
    },
  };
}
