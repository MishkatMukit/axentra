// A full-page navigation: the API redirects to Google and back, then sets the refresh cookie
export function GoogleButton() {
  return (
    <>
      <div className="flex items-center gap-3 text-[13px] text-text-muted" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <a
        href={`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/google`}
        className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-surface px-4 text-[15px] font-medium text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-950"
      >
        Continue with Google
      </a>
    </>
  );
}
