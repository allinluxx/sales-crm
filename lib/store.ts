import { createClient as createServiceClient, type SupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { demoStore } from "@/lib/demo";
import { createClient, isDemo } from "@/lib/supabase";
import type { Member, Tables } from "@/lib/types";

export type Store = {
  list<K extends keyof Tables>(table: K): Promise<Tables[K][]>;
  insert<K extends keyof Tables>(table: K, values: Partial<Tables[K]>): Promise<Tables[K]>;
  update<K extends keyof Tables>(table: K, id: string, patch: Partial<Tables[K]>): Promise<void>;
};

const PAGE = 1000; // Supabase returns at most this many rows at once.

function supabaseStore(db: SupabaseClient): Store {
  return {
    async list<K extends keyof Tables>(table: K) {
      const all: Tables[K][] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db.from(table).select("*").order("id").range(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        all.push(...(data as Tables[K][]));
        if (data.length < PAGE) return all;
      }
    },
    async insert<K extends keyof Tables>(table: K, values: Partial<Tables[K]>) {
      const { data, error } = await db.from(table).insert(values as never).select().single();
      if (error) throw new Error(error.message);
      return data as Tables[K];
    },
    async update(table, id, patch) {
      // .single() turns "nothing was changed" into an error instead of silence.
      const { error } = await db.from(table).update(patch as never).eq("id", id).select().single();
      if (error) throw new Error(error.message);
    },
  };
}

/** The signed-in person and their data access. Every page and action starts here. */
export const session = cache(async (): Promise<{ store: Store; me: Member }> => {
  if (isDemo) {
    const store = demoStore();
    return { store, me: (await store.list("team"))[0] };
  }
  const db = await createClient();
  const { data } = await db.auth.getUser();
  if (!data.user) redirect("/login");
  const store = supabaseStore(db);
  const me = (await store.list("team")).find((m) => m.id === data.user.id);
  if (!me) redirect("/login?error=This+account+is+not+on+the+team");
  return { store, me };
});

/** For the lead generator and Gmail sign-ins only. Bypasses the access rules, so check who is asking first. */
export function serviceStore(): Store {
  if (isDemo) return demoStore();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_SERVICE_ROLE_KEY");
  return supabaseStore(createServiceClient(url, key, { auth: { persistSession: false } }));
}
