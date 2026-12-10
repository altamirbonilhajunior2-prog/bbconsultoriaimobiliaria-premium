"use client";

export default function PropertyContactButton({ propertyCode, label }: { propertyCode: string; label: string }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-controls={`property-contact-${propertyCode}`}
      onClick={() => window.dispatchEvent(new CustomEvent("bb:open-property-lead"))}
      className="mt-4 inline-flex min-h-16 w-full items-center justify-center border border-amber-500 px-7 text-center text-xs font-bold uppercase tracking-[0.18em] text-amber-400 transition hover:bg-amber-500 hover:text-black"
    >
      {label}
    </button>
  );
}
