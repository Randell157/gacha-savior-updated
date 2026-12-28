// The outside tools and file formats the site names, as links that open in a new tab.

export function ExternalTextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-gold underline underline-offset-2">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** The Inventory Kamera fork, on its latest release. */
export function KameraLink() {
  return (
    <ExternalTextLink href="https://github.com/Randell157/Inventory_Kamera_Fork/releases/latest">Inventory Kamera</ExternalTextLink>
  );
}

export function IrminsulLink() {
  return <ExternalTextLink href="https://github.com/konkers/irminsul">Irminsul</ExternalTextLink>;
}
