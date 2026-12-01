import React, { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { 
  PlusCircle, LayoutDashboard, 
  LogOut, Moon, Sun, ShoppingBag, Home as HomeIcon, User, Sparkles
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
        
        <nav aria-label="Main navigation" className="fixed top-0 w-full z-[100] border-b border-border bg-surface/90 text-text-primary backdrop-blur-xl">
          <div className="max-w-[1440px] mx-auto px-2 sm:px-6 h-16 flex items-center justify-between gap-0 sm:gap-1">
            <Link to="/" className={`flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] transition-all duration-300 ${isActive('/') ? 'text-blue-600 scale-110' : 'text-slate-500 hover:text-blue-400'}`}>
              <HomeIcon className="w-5 h-5" strokeWidth={isActive('/') ? 3 : 2} />
              <span className={`text-[10px] uppercase mt-0.5 ${isActive('/') ? 'font-black' : 'font-medium'}`}>Home</span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-pressed={isDark}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] text-text-secondary hover:text-brand transition-colors"
            >
              {isDark ? <Sun className="w-5 h-5 text-amber-400" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
              <span className="text-[10px] font-medium mt-0.5">{isDark ? 'Day' : 'Night'}</span>
            </button>

            {/* Tradara AI WhatsApp Style Direct Button in Top Navigation */}
            <button
              onClick={() => setIsAiOpen(!isAiOpen)}
              aria-label="Open Tradara AI assistant"
              className="flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] text-brand hover:text-blue-700 transition-all relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <div className="p-1 rounded-full bg-gradient-to-tr from-blue-700 to-cyan-500 text-white shadow-md shadow-blue-900/20">
                <Sparkles className="w-4 h-4 animate-pulse" />
              </div>
              <span className="text-[10px] uppercase mt-0.5 font-bold text-brand">Tradara AI</span>
            </button>

            {token ? (
              <>
                <Link to="/add-product" className={`flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] transition-all duration-300 ${isActive('/add-product') ? 'text-blue-600 scale-110' : 'text-slate-500 hover:text-blue-400'}`}>
                  <PlusCircle className="w-5 h-5" strokeWidth={isActive('/add-product') ? 3 : 2} />
                  <span className={`text-[10px] uppercase mt-0.5 ${isActive('/add-product') ? 'font-black' : 'font-medium'}`}>Sell</span>
                </Link>
                <Link to="/dashboard" className={`flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] transition-all duration-300 ${isActive('/dashboard') ? 'text-blue-600 scale-110' : 'text-slate-500 hover:text-blue-400'}`}>
                  <LayoutDashboard className="w-5 h-5" strokeWidth={isActive('/dashboard') ? 3 : 2} />
                  <span className={`text-[10px] uppercase mt-0.5 ${isActive('/dashboard') ? 'font-black' : 'font-medium'}`}>Menu</span>
                </Link>
                <button onClick={handleLogout} className="flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] text-red-500 hover:text-red-700 transition-all">
                  <LogOut className="w-5 h-5" />
                  <span className="text-[10px] font-medium mt-0.5">Exit</span>
                </button>
              </>
            ) : (
              <Link to="/login" className={`flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] transition-all duration-300 ${isActive('/login') ? 'text-blue-600 scale-110' : 'text-slate-500 hover:text-blue-400'}`}>
                <User className="w-5 h-5" strokeWidth={isActive('/login') ? 3 : 2} />
                <span className={`text-[10px] uppercase mt-0.5 ${isActive('/login') ? 'font-black' : 'font-medium'}`}>Login</span>
              </Link>
            )}
            
            <Link to="/cart" className={`relative flex flex-col items-center justify-center min-w-[44px] sm:min-w-[50px] transition-all duration-300 ${isActive('/cart') ? 'text-blue-600 scale-110' : 'text-slate-500 hover:text-blue-400'}`}>
              <ShoppingBag className="w-5 h-5" strokeWidth={isActive('/cart') ? 3 : 2} />
              <span className={`text-[10px] uppercase mt-0.5 ${isActive('/cart') ? 'font-black' : 'font-medium'}`}>Cart</span>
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

        {/* Global Floating Action Button for AI */}
        {!isAiOpen && (
          <button
            onClick={() => setIsAiOpen(true)}
            aria-label="Open Tradara AI assistant"
            title="Open Tradara AI assistant"
            className="fixed top-[calc(4.5rem+env(safe-area-inset-top))] right-[calc(1rem+env(safe-area-inset-right))] z-[90] h-11 w-11 justify-center p-0 sm:top-[calc(4.75rem+env(safe-area-inset-top))] sm:right-[calc(1.5rem+env(safe-area-inset-right))] sm:h-auto sm:w-auto sm:justify-start sm:px-4 sm:py-3 lg:right-auto lg:left-[calc(1.5rem+env(safe-area-inset-left))] bg-gradient-to-r from-blue-700 to-blue-600 text-white rounded-xl sm:rounded-2xl shadow-xl shadow-blue-900/20 border border-cyan-300/30 flex items-center gap-2.5 hover:scale-105 transition-all group focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
          >
            <div className="p-1 rounded-lg bg-white/10 group-hover:rotate-12 transition-transform sm:p-1.5">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-black leading-tight">TRADARA AI</p>
              <p className="text-[10px] text-blue-100">
                {activeItem ? `Bargain for ${activeItem.title}` : 'Tap to Explore & Negotiate'}
              </p>
            </div>
          </button>
        )}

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