import React, { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { 
  PlusCircle, LayoutDashboard, 
  LogOut, Moon, Sun, ShoppingBag, User, Sparkles
} from "lucide-react";

import { Home } from "./pages/Home";
import { Cart } from "./pages/cart"; 
import { Dashboard } from "./pages/Dashboard";
import { Login } from "./pages/Login";
import { Register } from "./pages/Register";
import { AddItem } from "./components/AddItem";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPasswordPage } from "./pages/ResetPassword";
import { CartProvider } from "./context/CartContext";
import { useCart } from "./context/useCart";
import { AppContext, type ActiveItem, type AppUser } from "./context/AppContext";
import { ProductDetail } from './pages/ProductDetails'; 
import { TradaraAISidebar } from './components/ai/TradaraAISidebar';
import { ThemeProvider } from './providers/ThemeProvider';
import { useThemeContext } from './providers/themeContext';

const INACTIVITY_LIMIT = 20 * 60 * 1000; // 20 minutes inactivity limit

const AppContent: React.FC = () => {
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [user, setUser] = useState<AppUser | null>(() => {
    const savedUser = localStorage.getItem("user");
    if (!savedUser) return null;

    try {
      return JSON.parse(savedUser) as AppUser;
    } catch {
      return null;
    }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<ActiveItem | null>(null);

  const { isDark, toggleTheme } = useThemeContext();
  const { cart } = useCart(); 

  const location = useLocation();
  const navigate = useNavigate(); 
  const isActive = (path: string) => location.pathname === path;

  const handleAuthSuccess = (newToken: string) => {
    setToken(newToken);
    localStorage.setItem("token", newToken);
    navigate("/"); 
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
    navigate("/login?expired=true", { replace: true });
  }, [navigate]);

  // 20-Minute Inactivity Timer Hook
  useEffect(() => {
    if (!token) return; // Only monitor activity when logged in

    let timeoutId: ReturnType<typeof setTimeout>;

    const resetInactivityTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        handleLogout();
      }, INACTIVITY_LIMIT);
    };

    // User activity trigger events
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];

    events.forEach((event) => {
      window.addEventListener(event, resetInactivityTimer);
    });

    // Initialize timer on mount
    resetInactivityTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach((event) => {
        window.removeEventListener(event, resetInactivityTimer);
      });
    };
  }, [token, handleLogout]);

  return (
    <AppContext.Provider value={{ token, user, searchQuery, setSearchQuery, isDarkMode: isDark, setActiveItem, setIsAiOpen }}>
      <div className="page-canvas min-h-screen text-text-primary transition-colors duration-300 font-sans overflow-x-hidden relative">
        
        <nav aria-label="Main navigation" className="fixed top-0 w-full z-[100] border-b border-border bg-surface/95 text-text-primary backdrop-blur-xl">
          <div className="max-w-[1440px] mx-auto px-1 sm:px-6 h-16 flex items-center justify-between gap-0 sm:gap-1">
            <Link to="/" aria-label="Tradara home" className={`flex min-h-12 min-w-[44px] sm:min-w-[76px] items-center justify-center gap-1.5 rounded-xl px-1 transition-colors ${isActive('/') ? 'bg-brand/10 text-brand' : 'text-text-primary hover:bg-surface-muted hover:text-action-link'}`}>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-black text-white">T</span>
              <span className="hidden text-sm font-black tracking-tight sm:block">TRADARA</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex min-h-12 min-w-[44px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 text-text-secondary hover:bg-surface-muted hover:text-action-link transition-colors"
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-400" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
              <span className="mt-0.5 text-[11px] sm:text-[12px] font-semibold">{isDark ? 'Day' : 'Night'}</span>
            </button>

            {/* Tradara AI WhatsApp Style Direct Button in Top Navigation */}
            <button
              onClick={() => setIsAiOpen(!isAiOpen)}
              aria-label="Open Tradara AI assistant"
              className="flex min-h-12 min-w-[52px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 text-brand hover:bg-surface-muted hover:text-action-link transition-colors relative"
            >
              <div className="p-1.5 rounded-lg bg-action-primary text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="mt-0.5 whitespace-nowrap text-[10px] sm:text-[12px] font-bold text-brand">Tradara AI</span>
            </button>

            {token ? (
              <>
                <Link to="/add-product" className={`flex min-h-12 min-w-[44px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 transition-colors ${isActive('/add-product') ? 'bg-brand/10 text-brand' : 'text-text-muted hover:bg-surface-muted hover:text-action-link'}`}>
                  <PlusCircle className="w-5 h-5" strokeWidth={isActive('/add-product') ? 3 : 2} />
                  <span className={`mt-0.5 text-[11px] sm:text-[12px] ${isActive('/add-product') ? 'font-black' : 'font-semibold'}`}>Sell</span>
                </Link>
                <Link to="/dashboard" className={`flex min-h-12 min-w-[44px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 transition-colors ${isActive('/dashboard') ? 'bg-brand/10 text-brand' : 'text-text-muted hover:bg-surface-muted hover:text-action-link'}`}>
                  <LayoutDashboard className="w-5 h-5" strokeWidth={isActive('/dashboard') ? 3 : 2} />
                  <span className={`mt-0.5 text-[11px] sm:text-[12px] ${isActive('/dashboard') ? 'font-black' : 'font-semibold'}`}>Menu</span>
                </Link>
                <button onClick={handleLogout} className="flex min-h-12 min-w-[44px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 text-error hover:bg-error/10">
                  <LogOut className="w-5 h-5" />
                  <span className="mt-0.5 text-[11px] sm:text-[12px] font-semibold">Exit</span>
                </button>
              </>
            ) : (
              <Link to="/login" className={`flex min-h-12 min-w-[44px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 transition-colors ${isActive('/login') ? 'bg-brand/10 text-brand' : 'text-text-muted hover:bg-surface-muted hover:text-action-link'}`}>
                <User className="w-5 h-5" strokeWidth={isActive('/login') ? 3 : 2} />
                <span className={`mt-0.5 text-[11px] sm:text-[12px] ${isActive('/login') ? 'font-black' : 'font-semibold'}`}>Login</span>
              </Link>
            )}
            
            <Link to="/cart" className={`relative flex min-h-12 min-w-[44px] sm:min-w-[56px] flex-col items-center justify-center rounded-xl px-1 transition-colors ${isActive('/cart') ? 'bg-brand/10 text-brand' : 'text-text-muted hover:bg-surface-muted hover:text-action-link'}`}>
              <ShoppingBag className="w-5 h-5" strokeWidth={isActive('/cart') ? 3 : 2} />
              <span className={`mt-0.5 text-[11px] sm:text-[12px] ${isActive('/cart') ? 'font-black' : 'font-semibold'}`}>Cart</span>
              {cart.length > 0 && (
                <span className="absolute top-[-2px] right-[8px] bg-red-600 text-white text-[8px] w-3.5 h-3.5 rounded-full flex items-center justify-center font-black border border-white dark:border-slate-900">
                  {cart.length}
                </span>
              )}
            </Link>
          </div>
        </nav>

        <main className="w-full pt-16 pb-12 px-0 overflow-x-hidden">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login onLoginSuccess={handleAuthSuccess} />} /> 
            <Route path="/register" element={<Register onRegisterSuccess={handleAuthSuccess} />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/dashboard" element={token ? <Dashboard /> : <Navigate to="/login" />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/add-product" element={token ? <AddItem /> : <Navigate to="/login" />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/product/:id" element={<ProductDetail />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>

        {/* TRADARA AI Sidebar Drawer */}
        <TradaraAISidebar
          isOpen={isAiOpen}
          onClose={() => setIsAiOpen(false)}
          initialContext={activeItem ? {
            productName: activeItem.title,
            price: activeItem.price,
            category: activeItem.category
          } : undefined}
        />
      </div>
    </AppContext.Provider>
  );
};

const App: React.FC = () => (
  <ThemeProvider>
    <CartProvider>
      <Router>
        <AppContent />
      </Router>
    </CartProvider>
  </ThemeProvider>
);

export default App;