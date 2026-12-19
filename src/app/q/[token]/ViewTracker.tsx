"use client";

import { useEffect } from "react";
import { markViewed } from "./actions";

export default function ViewTracker({ token, enabled }: { token: string; enabled: boolean }) {
  useEffect(() => {
    if (enabled) void markViewed(token);
  }, [token, enabled]);
  return null;
}