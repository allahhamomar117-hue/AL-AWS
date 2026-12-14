const FactoryBackground = () => (
  <div
    aria-hidden="true"
    className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none no-print bg-[#F8FAFC] dark:bg-[#071120]"
  >
    <div
      className="absolute inset-0 bg-[url('/images/factory-pattern.jpg')] bg-repeat bg-size-[600px_auto] opacity-[0.35] dark:opacity-[0.12] dark:invert"
    />
  </div>
);

export default FactoryBackground;
