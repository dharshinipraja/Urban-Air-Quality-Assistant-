/** Renders a small accessible status icon using local inline SVG paths. */
export function Icon({ name }: { name: 'air' | 'sun' | 'priority' | 'refresh' }): JSX.Element {
  const paths = {
    air: (
      <>
        <path d="M3 9h11a3 3 0 1 0-3-3" />
        <path d="M3 15h15a3 3 0 1 1-3 3" />
        <path d="M3 12h17" />
      </>
    ),
    sun: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
    priority: <path d="M12 3 2.5 20h19L12 3Zm0 6v4m0 3h.01" />,
    refresh: <path d="M20 11a8 8 0 1 0 1 5M20 4v7h-7" />,
  };
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
