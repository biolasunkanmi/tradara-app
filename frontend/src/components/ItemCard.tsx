import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MessageCircle, MapPin, ShoppingCart, 
  MessageSquare, Instagram, Facebook, Video, X, Bot, Sparkles
} from 'lucide-react';
import { useCart } from '../context/useCart';

interface ItemCardItem {
  _id?: string;
  id?: string;
  stockName?: string;
  price?: number | string;
  currency?: string;
  category?: string;
  city?: string;
  description?: string;
  images?: string[];
  whatsapp?: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  aiConfig?: unknown;
  seller?: {
    name?: string | null;
  } | null;
}

interface ItemCardProps {
  item: ItemCardItem;
}

export const ItemCard: React.FC<ItemCardProps> = ({ item }) => {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [showContactModal, setShowContactModal] = useState(false);
  
  const handleViewDetails = (e: React.MouseEvent) => {
    // If we clicked a button or the modal, don't trigger the detail view
    const target = e.target as HTMLElement;
    if (target.closest('button') || target.closest('.modal-content')) return;
    
    e.preventDefault();
    const productId = item._id || item.id;
    if (productId) {
      navigate(`/product/${productId}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest('button')
    ) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const productId = item._id || item.id;
      if (productId) navigate(`/product/${productId}`);
    }
  };

  const getImageUrl = (imagePath: string) => {
    if (!imagePath) return 'https://placehold.co/400x500?text=No+Image';
    if (imagePath.includes('cloudinary.com')) {
      return imagePath.replace('/upload/', '/upload/w_500,c_fill,g_auto,q_auto,f_auto/');
    }
    if (imagePath.startsWith('http')) return imagePath;
    const baseUrl = 'https://tradara-backend.onrender.com';
    return `${baseUrl}/uploads/${imagePath.replace(/\\/g, '/')}`;
  };

  const openLink = (platform: string, value: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!value) return;
    
    let url = "";
    const message = encodeURIComponent(`Hello, I saw your "${item.stockName}" on Tradara. Is it still available?`);

    switch (platform) {
      case 'whatsapp': {
        let phone = value.replace(/\D/g, '');
        if (phone.startsWith('0')) phone = `234${phone.substring(1)}`;
        url = `https://wa.me/${phone}?text=${message}`;
        break;
      }
      case 'instagram': {
        url = value.startsWith('http') ? value : `https://instagram.com/${value.replace('@', '')}`;
        break;
      }
      case 'facebook': {
        url = value.startsWith('http') ? value : `https://facebook.com/${value}`;
        break;
      }
      case 'tiktok': {
        url = value.startsWith('http') ? value : `https://tiktok.com/@${value.replace('@', '')}`;
        break;
      }
      default:
        break;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleChatNow = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Filter to find how many valid handles exist
    const channels = [
      { id: 'whatsapp', value: item.whatsapp },
      { id: 'instagram', value: item.instagram },
      { id: 'facebook', value: item.facebook },
      { id: 'tiktok', value: item.tiktok }
    ].filter(c => c.value && c.value.trim() !== "");

    if (channels.length === 1) {
      // IF ONLY ONE (Old items): Go directly to that handle
      openLink(channels[0].id, channels[0].value);
    } else if (channels.length > 1) {
      // IF MULTIPLE: Show the modal
      setShowContactModal(true);
    } else {
      // Fallback for safety
      if (item.whatsapp) openLink('whatsapp', item.whatsapp);
    }
  };

  const handleAskAi = (e: React.MouseEvent) => {
    e.stopPropagation();
    const productId = item._id || item.id;
    if (productId) {
      navigate(`/product/${productId}?openAiChat=true`);
    }
  };

  return (
    <>
      <div
        onClick={handleViewDetails}
        onKeyDown={handleCardKeyDown}
        role="group"
        tabIndex={0}
        aria-label={`Product ${item.stockName || 'item'}. Press Enter to view details.`}
        className="glass-card group rounded-[2.5rem] overflow-hidden hover:scale-[1.03] transition-all duration-500 hover:border-blue-500/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 cursor-pointer flex flex-col h-full relative"
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-surface-muted shrink-0">
          <img src={getImageUrl(item.images?.[0])} loading="lazy" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all duration-700" alt={item.stockName} />
          <div className="absolute top-3 left-3 flex flex-col gap-1">
             <div className="backdrop-blur-xl bg-blue-600/20 border border-blue-400/30 px-3 py-1 rounded-full flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-pulse" />
                <span className="text-[8px] font-black text-blue-100 uppercase tracking-tighter">Visible Worldwide</span>
             </div>
             {item.aiConfig && (
               <div className="backdrop-blur-xl bg-blue-950/75 border border-cyan-300/40 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                  <Bot size={10} className="text-cyan-200" />
                  <span className="text-[8px] font-black text-cyan-100 uppercase tracking-tighter flex items-center gap-0.5">
                    AI Enabled <Sparkles size={8} />
                  </span>
               </div>
             )}
          </div>
          <div className="absolute top-3 right-3 flex flex-col gap-1 items-end">
            <div className="px-3 py-1 rounded-xl border border-white/30 bg-brand-navy/90 shadow-sm backdrop-blur-md">
              <span className="font-black text-white text-sm sm:text-lg">
                {item.currency || '₦'}{Number(item.price).toLocaleString()}
              </span>
            </div>
          </div>
        </div>
        
        <div className="p-4 sm:p-6 flex flex-col flex-grow gap-3">
          <div className="flex justify-between items-center">
             <span className="text-[9px] font-black text-blue-500 uppercase bg-blue-500/10 px-2 py-1 rounded-full">{item.category || 'General'}</span>
             <div className="flex items-center gap-1 text-text-muted">
                <MapPin size={10} />
                <span className="text-[9px] font-bold uppercase truncate max-w-[100px]">{item.city}</span>
             </div>
          </div>
          <h3 className="text-lg font-black tracking-tight line-clamp-1 text-text-primary group-hover:text-brand transition-colors uppercase">{item.stockName}</h3>
          <p className="text-text-secondary text-xs line-clamp-2 leading-relaxed">{item.description}</p>
          {item.seller?.name && (
            <p className="text-[11px] font-semibold text-text-muted">Sold by {item.seller.name}</p>
          )}
          
          <div className="mt-auto flex flex-col gap-2 pt-2">
            <button type="button" onClick={handleAskAi} aria-label={`Ask Tradara AI about ${item.stockName || 'this product'}`} className="min-h-11 w-full bg-blue-700 text-white py-2.5 rounded-2xl font-black text-[10px] flex items-center justify-center gap-1.5 hover:bg-blue-800 transition-colors shadow-md shadow-blue-900/15 uppercase tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400">
              <Bot size={14} />  ASK DIRECTLY HERE
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={handleChatNow} disabled={!item.whatsapp && !item.instagram && !item.facebook && !item.tiktok} title={!item.whatsapp && !item.instagram && !item.facebook && !item.tiktok ? 'Seller contact details are not available' : undefined} className="min-h-11 flex-1 bg-surface-muted text-text-primary py-3 rounded-2xl font-bold text-[10px] flex items-center justify-center gap-2 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors border border-border uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
                <MessageSquare size={14} /> CHAT
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); addToCart({ ...item, price: Number(item.price) || 0 }); }} aria-label={`Add ${item.stockName || 'product'} to cart`} className="min-h-11 flex-1 bg-blue-600 text-white py-3 rounded-2xl font-bold text-[10px] flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 uppercase tracking-widest focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400">
                <ShoppingCart size={14} /> + CART
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL SECTION - OPTIMIZED FOR MOBILE */}
      {showContactModal && (
        <div 
          className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-xl animate-in fade-in duration-300" 
          onClick={(e) => { 
            e.stopPropagation(); 
            setShowContactModal(false); 
          }}
        >
          <div 
            className="modal-content bg-surface text-text-primary w-[92vw] max-w-[360px] mx-auto rounded-[3rem] p-8 relative shadow-2xl animate-in zoom-in-95 duration-300 border border-border"
            onClick={(e) => e.stopPropagation()}
          >
             <button 
               onClick={(e) => { 
                 e.stopPropagation(); 
                 setShowContactModal(false); 
               }} 
               className="absolute top-6 right-6 p-2 bg-surface-muted text-text-secondary rounded-full hover:rotate-90 transition-transform active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
             >
               <X size={20}/>
             </button>
             
             <div className="text-center mb-8">
                <h2 className="text-2xl font-black text-text-primary uppercase tracking-tighter">Choose Channel</h2>
                <p className="text-slate-500 text-[10px] uppercase font-bold tracking-widest mt-2 px-4 leading-tight">Pick your preferred way to reach the seller</p>
             </div>
             
             <div className="space-y-4">
                {item.whatsapp && item.whatsapp.trim() !== "" && (
                  <button onClick={(e) => openLink('whatsapp', item.whatsapp, e)} className="w-full flex items-center justify-between p-5 bg-[#25D366] text-white rounded-[1.5rem] font-black uppercase text-[11px] tracking-[0.15em] hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-green-500/20">
                    <span>WhatsApp</span> <MessageCircle size={20}/>
                  </button>
                )}
                {item.instagram && item.instagram.trim() !== "" && (
                  <button onClick={(e) => openLink('instagram', item.instagram, e)} className="w-full flex items-center justify-between p-5 bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F56040] text-white rounded-[1.5rem] font-black uppercase text-[11px] tracking-[0.15em] hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-red-500/20">
                    <span>Instagram</span> <Instagram size={20}/>
                  </button>
                )}
                {item.facebook && item.facebook.trim() !== "" && (
                  <button onClick={(e) => openLink('facebook', item.facebook, e)} className="w-full flex items-center justify-between p-5 bg-[#1877F2] text-white rounded-[1.5rem] font-black uppercase text-[11px] tracking-[0.15em] hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-blue-500/20">
                    <span>Facebook</span> <Facebook size={20}/>
                  </button>
                )}
                {item.tiktok && item.tiktok.trim() !== "" && (
                  <button onClick={(e) => openLink('tiktok', item.tiktok, e)} className="w-full flex items-center justify-between p-5 bg-black text-white rounded-[1.5rem] font-black uppercase text-[11px] tracking-[0.15em] hover:brightness-110 active:scale-95 transition-all border border-white/20">
                    <span>TikTok</span> <Video size={20}/>
                  </button>
                )}
             </div>
          </div>
        </div>
      )}
    </>
  );
};