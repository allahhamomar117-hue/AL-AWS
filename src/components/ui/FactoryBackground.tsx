const FactoryBackground = () => (
  <div
    aria-hidden="true"
    className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none no-print bg-[#F8FAFC] dark:bg-[#071120]"
  >
    <img
      src="/images/factory-pattern.jpg"
      alt=""
      className="absolute inset-0 h-full w-full object-cover opacity-[0.22] dark:opacity-[0.08] dark:invert"
    />
  </div>
);

export default FactoryBackground;
