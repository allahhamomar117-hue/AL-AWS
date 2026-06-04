const LoadingSpinner = ({ message = "جاري التحميل..." }) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background dark:bg-primary transition-colors duration-300">
      {/* دائرة التحميل (Spinner) */}
      <div className="w-12 h-12 border-4 border-secondaryLighter dark:border-primary border-t-primary dark:border-t-primaryLight rounded-full animate-spin mb-4"></div>
      
      {/* الرسالة */}
      <p className="text-primary dark:text-surface font-medium animate-pulse">
        {message}
      </p>
    </div>
  );
};

export default LoadingSpinner;