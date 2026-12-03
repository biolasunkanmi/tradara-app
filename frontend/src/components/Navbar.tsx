import React from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { 
  LogOut, 
  LayoutDashboard, 
  PlusCircle, 
  Moon, 
  Sun,
  ShoppingBag,
  Home as HomeIcon,
  User
} from 'lucide-react';
import { useCart } from '../context/useCart';
import { useThemeContext } from '../providers/themeContext';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { cart } = useCart();
  const { isDark, toggleTheme } = useThemeContext();
  
  const token = localStorage.getItem('token');
  const isLoggedIn = !!token;

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
    window.location.reload(); 
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav aria-label="Main navigation" className="fixed top-0 w-full z-50 bg-surface/90 text-text-primary backdrop-blur-md border-b border-border px-4 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        
        {/* 1. HOME */}
        <Link to="/" className={`flex min-h-12 min-w-[44px] flex-col items-center justify-center rounded-xl gap-1 transition-colors ${isActive('/') ? 'bg-brand/10 text-brand' : 'text-text-muted hover:bg-surface-muted hover:text-action-link'}`}>
          <HomeIcon size={22} strokeWidth={isActive('/') ? 3 : 2} />
          <span className="text-[10px] font-black uppercase tracking-tighter">Home</span>
        </Link>

        {/* 2. NIGHT MODE */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={isDark}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex min-h-12 min-w-[44px] flex-col items-center justify-center rounded-xl gap-1 text-text-secondary hover:bg-surface-muted hover:text-action-link transition-colors"
        >
          {isDark ? <Sun size={22} className="text-amber-400" aria-hidden="true" /> : <Moon size={22} aria-hidden="true" />}
          <span className="text-[10px] font-black uppercase tracking-tighter">{isDark ? 'Day' : 'Night'}</span>
        </button>

        {/* 3. AUTH LOGIC */}
        {isLoggedIn ? (
          <div className="flex items-center gap-6">
            <Link to="/add-product" className={`flex flex-col items-center gap-1 transition-all ${isActive('/add-product') ? 'text-blue-600' : 'text-slate-500'}`}>
              <PlusCircle size={22} strokeWidth={isActive('/add-product') ? 3 : 2} />
              <span className="text-[10px] font-black uppercase tracking-tighter">Sell</span>
            </Link>
            <Link to="/dashboard" className={`flex flex-col items-center gap-1 transition-all ${isActive('/dashboard') ? 'text-blue-600' : 'text-slate-500'}`}>
              <LayoutDashboard size={22} strokeWidth={isActive('/dashboard') ? 3 : 2} />
              <span className="text-[10px] font-black uppercase tracking-tighter">Menu</span>
            </Link>
          </div>
        ) : (
          <Link to="/login" className={`flex flex-col items-center gap-1 transition-all ${isActive('/login') ? 'text-blue-600 scale-110' : 'text-slate-500'}`}>
            <User size={22} strokeWidth={isActive('/login') ? 3 : 2} />
            <span className="text-[10px] font-black uppercase tracking-tighter">Login</span>
          </Link>
        )}

        {/* 4. CART & EXIT */}
        <div className="flex items-center gap-4">
          <Link to="/cart" className={`relative flex flex-col items-center gap-1 transition-all ${isActive('/cart') ? 'text-blue-600 scale-110' : 'text-slate-500'}`}>
            <ShoppingBag size={22} strokeWidth={isActive('/cart') ? 3 : 2} />
            <span className="text-[10px] font-black uppercase tracking-tighter">Cart</span>
            {cart.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-black">
                {cart.length}
              </span>
            )}
          </Link>

          {isLoggedIn && (
            <button onClick={handleLogout} className="flex flex-col items-center gap-1 text-red-500 ml-2">
              <LogOut size={20} />
              <span className="text-[10px] font-black uppercase tracking-tighter">Exit</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};