// Navbar.jsx
import { FaBell, FaQuestionCircle } from "react-icons/fa";

export default function Navbar() {
  return (
    <div className="w-full h-16 bg-[#1f5c4a] text-white flex items-center justify-between px-6">
      
      {/* اليسار (يوزر) */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-gray-300 rounded-full"></div>
        <div className="text-right">
          <p className="text-sm font-semibold">أحمد المدير</p>
          <p className="text-xs opacity-70">مدير المصنع</p>
        </div>
      </div>

      {/* الوسط (بحث) */}
      <div className="flex-1 mx-10">
        <input
          type="text"
          placeholder="بحث في السجلات..."
          className="w-full bg-[#2c6e5a] text-white placeholder-gray-300 px-4 py-2 rounded-lg outline-none"
        />
      </div>

      {/* اليمين (أيقونات) */}
      <div className="flex items-center gap-5 text-lg">
        <FaQuestionCircle className="cursor-pointer" />
        <FaBell className="cursor-pointer" />
      </div>
    </div>
  );
}