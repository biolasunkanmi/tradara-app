import { useState, useEffect, useMemo, lazy, Suspense, useCallback } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import {
  Search,
  Loader2,
  Rocket,
  PackageSearch,
  Store,
  MessageSquareText,
  ArrowRight,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Footer } from '../components/footer';

const ItemCard = lazy(() => import('./../components/ItemCard').then(module => ({ default: module.ItemCard })));

interface HomeItem {
  id: string;
  city?: string;
  area?: string;
  stockName?: string;
}

export const Home = () => {
  const [items, setItems] = useState<HomeItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [location, setLocation] = useState({ city: '', area: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState('');
  const [hasFetchedItems, setHasFetchedItems] = useState(false);
  const category = 'All';

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    setFetchError('');
    try {
      const params: Record<string, string | undefined> = {
        search: searchTerm || undefined,
        city: location.city || undefined,
        area: location.area || undefined,
        category: category !== 'All' ? category : undefined,
      };
      const { data } = await api.get('/items', { params });
      setItems(data as HomeItem[]);
    } catch (error) {
      console.error('Fetch failed', error);
      setFetchError('We could not load listings. Please try again.');
    } finally {
      setIsLoading(false);
      setHasFetchedItems(true);
    }
  }, [category, location.area, location.city, searchTerm]);

  useEffect(() => {
    const delay = setTimeout(fetchItems, 400);
    return () => clearTimeout(delay);
  }, [fetchItems]);

  const filteredItems = useMemo(() => {
    const query = searchTerm.toLowerCase();
    return items.filter((item: HomeItem) => {
      const city = (item.city || '').toLowerCase();
      const area = (item.area || '').toLowerCase();
      const name = (item.stockName || '').toLowerCase();
      return name.includes(query) || city.includes(query) || area.includes(query);
    });
  }, [items, searchTerm]);

  return (
    <div className="page-canvas min-h-screen text-text-primary transition-colors">
      
      {/* HERO SECTION */}
      <section className="hero-canvas w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_340px] gap-8 lg:gap-10 items-center pt-8 sm:pt-10 lg:pt-12 pb-8 lg:pb-10">
        <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }} className="min-w-0 space-y-5 sm:space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand/10 border border-brand/25 text-action-link text-xs font-black tracking-wider uppercase">
            <Rocket size={14} className="animate-bounce" /> The Future of Commerce
          </div>
          <h1 className="text-[2.5rem] sm:text-6xl lg:text-7xl xl:text-[5rem] leading-[0.94] font-black tracking-tight text-text-primary max-w-3xl">
            Discover it. <span className="text-brand dark:text-action-link">Negotiate it.</span>
          </h1>
          <p className="text-base sm:text-lg lg:text-xl text-text-secondary font-medium max-w-2xl leading-relaxed">
            Tradara is a marketplace for discovering products, contacting sellers and negotiating directly. Build a storefront and turn your listings into new opportunities.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <a href="#marketplace-discovery" className="min-h-14 w-full sm:w-auto justify-center inline-flex px-5 sm:px-7 py-4 bg-action-primary rounded-xl font-black text-sm sm:text-base hover:bg-action-primary-hover transition-colors text-white shadow-md items-center gap-3">
              <PackageSearch size={20} /> Explore products
              <ArrowRight size={18} />
            </a>
            <Link to="/register" className="min-h-14 w-full sm:w-auto justify-center inline-flex px-5 sm:px-7 py-4 border border-border-strong bg-surface text-text-primary rounded-xl font-black text-sm sm:text-base hover:border-brand hover:text-action-link transition-colors items-center gap-3">
              <Store size={20} /> Start selling
            </Link>
          </div>
        </motion.div>

        {/* Purposeful marketplace composition */}
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="relative hidden lg:flex justify-center">
          <div className="absolute inset-8 bg-brand/10 blur-[72px] rounded-full" />
          <div className="relative z-10 w-[320px] rounded-[1.5rem] border border-border bg-surface-elevated p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-text-muted">Marketplace</p>
                <p className="mt-1 text-base font-black text-text-primary">Find what you need</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
                <PackageSearch size={20} />
              </div>
            </div>
            <div className="space-y-3">
              <div className="rounded-xl border border-border bg-surface-muted p-3">
                <div className="flex items-center gap-3">
                  <PackageSearch className="shrink-0 text-brand" size={18} />
                  <div>
                    <p className="text-sm font-black text-text-primary">Discover listings</p>
                    <p className="mt-0.5 text-[12px] text-text-secondary">Browse products by name or location.</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <div className="flex items-center gap-3">
                  <MessageSquareText className="shrink-0 text-brand" size={18} />
                  <div>
                    <p className="text-sm font-black text-text-primary">Connect and negotiate</p>
                    <p className="mt-0.5 text-[12px] text-text-secondary">Chat with sellers directly.</p>
                  </div>
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface p-3">
                <div className="flex items-center gap-3">
                  <Store className="shrink-0 text-brand" size={18} />
                  <div>
                    <p className="text-sm font-black text-text-primary">Create a storefront</p>
                    <p className="mt-0.5 text-[12px] text-text-secondary">Showcase listings for buyers.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Buyer and seller journeys */}
      <div className="surface-band border-y border-border py-8 sm:py-10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-brand">For buyers</p>
            <h2 className="mt-2 text-xl sm:text-2xl font-black text-text-primary">Find a listing, then talk directly.</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">Search products, review details and use the seller contact or Tradara AI tools to ask questions.</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <p className="text-xs font-black uppercase tracking-[0.18em] text-brand">For sellers</p>
            <h2 className="mt-2 text-xl sm:text-2xl font-black text-text-primary">Create a storefront and showcase products.</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">Add listings, manage inventory and help buyers reach you through available contact channels.</p>
          </div>
        </div>
      </div>

      {/* SEARCH BAR */}
      <div id="marketplace-discovery" className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-10 relative z-30 mb-8 scroll-mt-20">
        <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-brand">Marketplace search</p>
            <h2 className="mt-1 text-2xl sm:text-3xl font-black text-text-primary">Discover products</h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-text-secondary">Search by product name, city or area to find relevant listings.</p>
        </div>
        <div className="glass-card p-4 md:p-5 rounded-2xl flex flex-col gap-4 items-center border border-border bg-surface">
          <div className="flex items-center gap-3 px-4 w-full border-b md:border-b-0 md:border-r border-border pb-2 md:pb-0">
            <Search className="text-blue-600 shrink-0" size={22} />
            <input 
              aria-label="Search marketplace listings"
              className="bg-transparent border-none outline-none w-full min-h-11 text-lg placeholder:text-text-muted text-text-primary font-bold focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
              placeholder="Search items..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
            />
          </div>
          <div className="grid grid-cols-2 md:flex gap-2 w-full md:w-auto">
            <input 
              placeholder="CITY" 
              aria-label="Filter by city"
              value={location.city}
              className="bg-surface-muted text-text-primary border border-border rounded-xl px-2 py-3 min-h-11 text-xs placeholder:text-text-muted font-bold uppercase text-center"
              onChange={(e) => setLocation((current) => ({...current, city: e.target.value}))}
            />
            <input 
              placeholder="AREA" 
              aria-label="Filter by area"
              value={location.area}
              className="bg-surface-muted text-text-primary border border-border rounded-xl px-2 py-3 min-h-11 text-xs placeholder:text-text-muted font-bold uppercase text-center"
              onChange={(e) => setLocation((current) => ({...current, area: e.target.value}))}
            />
            <button 
              onClick={fetchItems} 
              disabled={isLoading}
              className="col-span-2 md:w-auto min-h-11 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 px-8 py-3 rounded-xl font-black text-white text-xs uppercase transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              {isLoading ? 'Searching…' : 'Search'}
            </button>
          </div>
        </div>
      </div>

      {/* Product discovery grid */}
      <div className="max-w-7xl mx-auto px-2 pb-20">
        <Suspense fallback={<div className="flex justify-center py-20"><Loader2 className="animate-spin text-blue-600" size={48} /></div>}>
          <div aria-live="polite">
            {isLoading ? (
              <div role="status" className="flex justify-center py-20 text-brand">
                <Loader2 className="animate-spin" size={40} aria-label="Loading listings" />
              </div>
            ) : fetchError ? (
              <div className="py-12 text-center">
                <p role="alert" className="text-error font-semibold">{fetchError}</p>
                <button type="button" onClick={fetchItems} className="mt-4 min-h-11 rounded-xl bg-blue-700 px-5 font-bold text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400">
                  Try again
                </button>
              </div>
            ) : hasFetchedItems && filteredItems.length === 0 ? (
              <p className="py-12 text-center text-text-muted">No listings match your search yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-6">
                {filteredItems.map((item: HomeItem) => (
                  <div key={item.id} className="cursor-pointer transition-transform hover:scale-[1.02]">
                     <ItemCard item={item} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Suspense>
      </div>
      <Footer />
    </div>
  );
};