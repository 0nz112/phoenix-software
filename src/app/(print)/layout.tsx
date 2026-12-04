export const metadata = { robots: { index: false } };

/** Minimal printable layout (receipts, PDF exports). Light, A4-friendly. */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return <div data-print-root data-theme="light" className="min-h-dvh bg-white text-[#1a1410] [color-scheme:light]">{children}</div>;
}
