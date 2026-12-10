"use client";
import { useEffect } from "react";
import { createClient } from "@supabase/supabase-js";
export function useClassroomUpdates(id: string, refresh: () => unknown) {
  useEffect(() => {
    let subscribed = false;
    let pending: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    const get = () => {
      if (!active || pending) return;
      pending = setTimeout(() => {
        pending = undefined;
        if (active) void refresh();
      }, 80);
    };
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const interval = setInterval(get, url && key ? 10000 : 2000);
    const recover = () => get();
    window.addEventListener("online", recover);
    document.addEventListener("visibilitychange", recover);
    if (url && key) {
      const client = createClient(url, key, {
        auth: { persistSession: false },
      });
      const channel = client
        .channel(`classroom:${id}`)
        .on("broadcast", { event: "update" }, get)
        .subscribe((status) => {
          subscribed = status === "SUBSCRIBED";
          if (subscribed) get();
        });
      const fallback = setInterval(() => {
        if (!subscribed) get();
      }, 2000);
      return () => {
        active = false;
        clearInterval(interval);
        clearInterval(fallback);
        clearTimeout(pending);
        window.removeEventListener("online", recover);
        document.removeEventListener("visibilitychange", recover);
        void client.removeChannel(channel);
      };
    }
    return () => {
      active = false;
      clearInterval(interval);
      clearTimeout(pending);
      window.removeEventListener("online", recover);
      document.removeEventListener("visibilitychange", recover);
    };
  }, [id, refresh]);
}
