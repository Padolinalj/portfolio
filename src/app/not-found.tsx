import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="dot-grid grid min-h-svh place-items-center px-6 text-center">
      <div>
        <p className="label-mono text-accent-text">Error 404 · Layer not found</p>
        <h1 className="text-display-lg mt-4 font-semibold">This page fell through the stack.</h1>
        <Link href="/" className="mt-10 inline-flex min-h-12 items-center rounded-full bg-fg px-6 font-medium text-bg">
          Back to home
        </Link>
      </div>
    </main>
  );
}
