export default function Logo({ className = '' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <rect width="48" height="48" rx="12" fill="#ffce1f" />
      <path fill="#0a3340" fillRule="evenodd" d="M13 9h13.500C33.5 9 38 13.2 38 19.500S33.5 30 26.5 30H20v9h-7zm7 6.300v8.400h5.800c3.2 0 5-1.5 5-4.200s-1.8-4.2-5-4.200z" />
    </svg>
  );
}
