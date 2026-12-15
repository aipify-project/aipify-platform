import Image from "next/image";
import Link from "next/link";
import { PublicAccessAtmosphere } from "@/components/auth/PublicAccessAtmosphere";

const AIPIFY_LOGO_SRC = "/website-kompis/design-v1/brand/aipify-logo-dark.png";

type AuthLayoutProps = {
  appName: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  wide?: boolean;
  bare?: boolean;
  alignTop?: boolean;
  trustNote?: string;
  showMascot?: boolean;
};

export default function AuthLayout({
  appName,
  title,
  subtitle,
  children,
  wide = false,
  bare = false,
  alignTop = false,
  trustNote,
  showMascot = true,
}: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col text-[#1f2235]">
      <PublicAccessAtmosphere showMascot={showMascot} />

      <header className="relative z-10 border-b border-[rgba(96,82,176,.12)] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5577f2]/38] focus-visible:ring-offset-2"
            aria-label={appName}
          >
            <Image
              src={AIPIFY_LOGO_SRC}
              alt={appName}
              width={120}
              height={32}
              className="h-8 w-auto"
              priority
            />
          </Link>
        </div>
      </header>

      <main
        className={`relative z-10 flex flex-1 justify-center px-4 sm:px-6 ${
          alignTop
            ? "items-start pb-8 pt-6 sm:pt-10 lg:pt-12"
            : "items-start py-10 sm:items-center sm:py-12"
        }`}
      >
        <div className={`w-full ${wide ? "max-w-[68rem]" : "max-w-md"}`}>
          {title || subtitle ? (
            <div className="mb-8 text-center">
              {title ? (
                <h1 className="text-3xl font-bold tracking-tight text-[#1f2235] sm:text-4xl">{title}</h1>
              ) : null}
              {subtitle ? (
                <p className="mt-3 text-base text-[#687086] sm:text-lg">{subtitle}</p>
              ) : null}
            </div>
          ) : null}

          {bare ? (
            children
          ) : (
            <div className="rounded-[28px] border border-[rgba(96,82,176,.15)] bg-white p-6 shadow-[0_12px_30px_rgba(38,33,87,.07)] sm:p-8">
              {children}
            </div>
          )}
          {trustNote ? (
            <p className="mt-4 text-center text-sm text-[#687086]">{trustNote}</p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
