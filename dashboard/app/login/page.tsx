import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { signIn } from "./actions";
import { RadarBackdrop } from "./backdrop";
import { GoogleButton } from "./submit";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  "no-access": "This Google account is not on the Radar admin list. Ask Johannes to add you, then sign in again.",
  failed: "Google sign-in did not finish. Try again.",
  config: "Sign-in is not set up yet: SUPABASE_PUBLISHABLE_KEY is missing.",
};

async function ErrorNote({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { error } = await searchParams;
  const message = typeof error === "string" ? ERRORS[error] : undefined;
  if (!message) return null;
  return (
    <p role="alert" className="rounded-[10px] bg-red-soft px-3 py-2.5 text-[13px] leading-snug text-red">
      {message}
    </p>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <RadarBackdrop />
      <section className="card relative z-10 grid w-full max-w-[360px] gap-6 p-6 sm:p-7">
        <div className="flex items-center gap-3">
          <Image src="/logo-settly.svg" alt="Settly" width={82} height={25} priority className="h-[22px] w-auto" />
          <span className="flex items-center gap-1.5 font-display text-[14px] font-semibold text-ink-3">
            <Image src="/radar-mark.svg" alt="" width={20} height={20} className="size-5" />
            Radar
          </span>
        </div>
        <div className="grid gap-1.5">
          <h1 className="font-display text-[22px] font-semibold leading-tight tracking-[-0.01em] text-ink">Sign in</h1>
          <p className="text-[13.5px] leading-relaxed text-ink-3">Use your Settly Google account. Only people on the Radar admin list get in.</p>
        </div>
        <Suspense fallback={null}>
          <ErrorNote searchParams={searchParams} />
        </Suspense>
        <form action={signIn}>
          <GoogleButton />
        </form>
      </section>
    </main>
  );
}
