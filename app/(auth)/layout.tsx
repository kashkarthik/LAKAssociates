import Image from "next/image";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center gap-6 overflow-hidden p-8">
      <Image
        src="/images/auth-hero.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-[#14211c]/55" />

      <p className="font-heading text-2xl font-semibold tracking-tight text-white/90">LAK Associates</p>
      <div className="w-full max-w-sm">{children}</div>
    </main>
  );
}
