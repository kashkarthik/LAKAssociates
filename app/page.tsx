import Link from "next/link";
import Image from "next/image";
import { buttonVariants } from "@/components/ui/button";

// Logged-in users never actually see this page — middleware redirects them
// to their role's dashboard before render. This only renders for logged-out
// visitors hitting the portal root directly.
export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col justify-end overflow-hidden">
      <Image
        src="/images/landing-hero.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#14211c]/85 via-[#14211c]/35 to-[#14211c]/10" />

      <div className="flex flex-col gap-8 px-8 pt-24 pb-20 sm:px-14 sm:pb-24">
        <div className="max-w-xl space-y-4">
          <p className="font-heading text-xl font-semibold tracking-tight text-white/80 sm:text-2xl">
            LAK Associates
          </p>
          <h1 className="text-4xl font-semibold text-white sm:text-5xl">
            Property management, in one place.
          </h1>
          <p className="max-w-md text-white/80">
            Sign in to manage properties, pay rent, or handle maintenance requests.
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/login" className={buttonVariants({ size: "lg" })}>
            Log in
          </Link>
          <Link
            href="/signup"
            className={buttonVariants({
              variant: "outline",
              size: "lg",
              className: "border-white/40 bg-white/5 text-white hover:bg-white/15 hover:text-white",
            })}
          >
            Create a landlord account
          </Link>
        </div>
      </div>
    </main>
  );
}
