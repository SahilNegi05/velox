/** Shared Redis Cloud logo SVG mark */
export function Logo({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <path d="M16 3L3 9.5L16 16L29 9.5L16 3Z" fill="currentColor" />
      <path d="M3 14.5L16 21L29 14.5V22L16 28.5L3 22V14.5Z" fill="currentColor" fillOpacity="0.5" />
    </svg>
  );
}
