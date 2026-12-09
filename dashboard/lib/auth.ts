import { cookies } from "next/headers";
import { connection } from "next/server";
import { authClient, isAdmin } from "@/lib/admins";

export { isAdmin };

export async function serverAuth() {
  await connection();
  const store = await cookies();
  return authClient({
    getAll: () => store.getAll(),
    setAll: (list) => {
      try {
        for (const { name, value, options } of list) store.set(name, value, options);
      } catch {}
    },
  });
}

export async function currentAdmin(): Promise<string | null> {
  const { data } = await (await serverAuth()).auth.getClaims();
  const email = (data?.claims.email as string | undefined) ?? null;
  return (await isAdmin(email)) ? email : null;
}

export async function requireAdmin() {
  const email = await currentAdmin();
  if (!email) throw new Error("Not signed in as a Radar admin.");
  return email;
}
