"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function RefreshStatus() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}
