import type { Metadata } from "next";
import { Lora, PT_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

// Direction B ("Warm Teal Studio"): a literary display serif for headings,
// paired with a clean humanist sans for body/UI text.
const lora = Lora({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const ptSans = PT_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "LAK Associates Property Management",
  description: "Property management portal for landlords, tenants, and service providers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${lora.variable} ${ptSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
