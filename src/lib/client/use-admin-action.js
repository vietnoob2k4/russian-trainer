"use client";

import { useCallback, useState } from "react";

/** Shared async mutation wrapper for admin screens (`saving`, `error`, `run`). */
export function useAdminAction() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const run = useCallback(async (task, { onSuccess, onError } = {}) => {
    setSaving(true);
    setError("");
    try {
      const result = await task();
      onSuccess?.(result);
      return result;
    } catch (err) {
      const message = err?.message || "Thao tác không thành công.";
      setError(message);
      onError?.(err);
      return null;
    } finally {
      setSaving(false);
    }
  }, []);
  return { saving, error, setError, run };
}
