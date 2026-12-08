import type { Metadata } from "next";
import { Vazirmatn } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-vazirmatn",
  display: "swap",
});

export const metadata: Metadata = {
  title: "واحدبان | سامانه مدیریت مالی و شارژ ساختمان",
  description:
    "نظم مالی برای هر ساختمان. مدیریت شارژ، صندوق، تفکیک سهم مالک و ساکن و مدیریت چندساختمانی با ۱۵ روز آزمایش رایگان.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatn.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full font-sans antialiased">
        {children}
        <Toaster position="bottom-left" dir="rtl" richColors />
      </body>
    </html>
  );
}
