const FactoryBackground = () => (
  <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-0 select-none overflow-hidden">
    <svg
      className="absolute inset-0 h-full w-full"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1440 900"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <pattern id="factory-blueprint-grid" width="48" height="48" patternUnits="userSpaceOnUse">
          <path d="M0 0H48V48M0 24H48M24 0V48M0 0L48 48M48 0L0 48" fill="none" stroke="#0044AA" strokeWidth="0.55" />
          <circle cx="24" cy="24" r="1.2" fill="#B5B7BA" />
        </pattern>
      </defs>
      <rect className="opacity-[0.07] dark:opacity-[0.10]" width="1440" height="900" fill="url(#factory-blueprint-grid)" />
    </svg>

    <svg
      className="absolute bottom-4 left-4 h-[420px] w-[420px] max-w-[calc(100vw-2rem)] text-[#0044AA] opacity-[0.09] dark:opacity-[0.12]"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 500 320"
      preserveAspectRatio="xMinYMax meet"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.6">
        <g transform="translate(116 188) scale(1.45)">
          <circle r="36" /><circle r="24" /><circle r="6" />
          <path d="M0-36V-24M0 24V36M-36 0H-24M24 0H36M-25.5-25.5l8.5 8.5m17 17 8.5 8.5m0-51-8.5 8.5m-17 17-8.5 8.5" />
        </g>
        <g transform="translate(214 236) scale(1.05)">
          <circle r="36" /><circle r="24" /><circle r="6" />
          <path d="M0-36V-24M0 24V36M-36 0H-24M24 0H36M-25.5-25.5l8.5 8.5m17 17 8.5 8.5m0-51-8.5 8.5m-17 17-8.5 8.5" />
        </g>
        <path d="M240 282h245v18H240zM253 282v-54h65v54m-52-54v-29h39v29m-39-15h39m-27-14v29m52 29v-38h54v38m-40-38v-18h26v18m44 38v-24h42v24" />
        <path d="M244 308h232m-220 9h208m-184-35v26m44-26v26m44-26v26m44-26v26m44-26v26" />
        <rect x="337" y="218" width="36" height="26" />
        <path d="M345 218v-13h20v13m-10-13v-11m-4 0h8M394 238h20v-28h-20zm5-28v-11h10v11M120 241h42v-14h-42zm8-14v-18h26v18m-13-18v-14m-7 0h14" />
        <path d="M308 267h18m-9-9v18m90-9h18m-9-9v18" />
        <circle cx="317" cy="267" r="4" /><circle cx="417" cy="267" r="4" />
      </g>
    </svg>
  </div>
);

export default FactoryBackground;
