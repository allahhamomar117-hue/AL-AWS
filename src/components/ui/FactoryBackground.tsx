const FactoryBackground = () => (
  <svg
    aria-hidden="true"
    className="no-print pointer-events-none fixed inset-0 z-0 h-full w-full select-none overflow-hidden"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
  >
    <defs>
      <pattern
        id="factory-blueprint-grid"
        width="48"
        height="48"
        patternUnits="userSpaceOnUse"
      >
        <path
          d="M0 0H48V48M0 24H48M24 0V48M0 0L48 48M48 0L0 48"
          fill="none"
          stroke="#0044AA"
          strokeWidth="0.55"
        />
        <circle cx="24" cy="24" r="1.2" fill="#B5B7BA" />
      </pattern>
      <radialGradient id="factory-edge-fade">
        <stop offset="0%" stopColor="#0044AA" stopOpacity="0" />
        <stop offset="68%" stopColor="#0044AA" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#B5B7BA" stopOpacity="0.42" />
      </radialGradient>
      <g id="factory-gear" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle r="36" />
        <circle r="24" />
        <circle r="6" />
        <path d="M0-36V-24M0 24V36M-36 0H-24M24 0H36M-25.5-25.5l8.5 8.5m17 17 8.5 8.5m0-51-8.5 8.5m-17 17-8.5 8.5" />
      </g>
    </defs>

    <g className="opacity-[0.03] dark:opacity-[0.04]">
      <rect width="1440" height="900" fill="url(#factory-blueprint-grid)" />
      <rect width="1440" height="900" fill="url(#factory-edge-fade)" />
    </g>

    <g
      className="text-[#0044AA] opacity-[0.04] dark:opacity-[0.06]"
      transform="translate(24 548)"
    >
      <g transform="translate(92 188) scale(1.45)">
        <use href="#factory-gear" />
      </g>
      <g transform="translate(190 236) scale(1.05)">
        <use href="#factory-gear" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M216 282h245v18H216zM229 282v-54h65v54m-52-54v-29h39v29m-39-15h39m-27-14v29m52 29v-38h54v38m-40-38v-18h26v18m44 38v-24h42v24" />
        <path d="M220 308h232m-220 9h208m-184-35v26m44-26v26m44-26v26m44-26v26m44-26v26" />
        <rect x="313" y="218" width="36" height="26" />
        <path d="M321 218v-13h20v13m-10-13v-11m-4 0h8M370 238h20v-28h-20zm5-28v-11h10v11" />
        <path d="M96 241h42v-14h-42zm8-14v-18h26v18m-13-18v-14m-7 0h14" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M284 267h18m-9-9v18m90-9h18m-9-9v18" />
        <circle cx="293" cy="267" r="4" />
        <circle cx="393" cy="267" r="4" />
      </g>
    </g>
  </svg>
);

export default FactoryBackground;
