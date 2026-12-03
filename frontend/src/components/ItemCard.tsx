import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  MessageCircle, MapPin, ShoppingCart, 
  MessageSquare, Instagram, Facebook, Video, X, Bot, Sparkles, ImageOff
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
  const [failedImageUrl, setFailedImageUrl] = useState('');
  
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
    if (imagePath.includes('cloudinary.com')) {
      return imagePath.replace('/upload/', '/upload/w_700,q_auto,f_auto/');
    }
    if (imagePath.startsWith('http')) return imagePath;
    const baseUrl = 'https://tradara-backend.onrender.com';
    return `${baseUrl}/uploads/${imagePath.replace(/\\/g, '/')}`;
  };

  const imagePath = item.images?.[0];
  const imageUrl = imagePath ? getImageUrl(imagePath) : '';
  const hasImage = imageUrl && failedImageUrl !== imageUrl;
  const numericPrice = Number(item.price);
  const hasPrice = item.price !== undefined && item.price !== null && item.price !== '' && Number.isFinite(numericPrice);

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
        className="glass-card group rounded-[1.25rem] overflow-hidden hover:-translate-y-0.5 transition-all duration-200 hover:border-brand/40 cursor-pointer flex flex-col h-full relative"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-surface-muted shrink-0">
          {hasImage ? (
            <img
              src={imageUrl}
              loading="lazy"
              onError={() => setFailedImageUrl(imageUrl)}
              className="h-full w-full object-contain p-2 sm:p-3 transition-transform duration-300 group-hover:scale-[1.03]"
              alt={item.stockName || 'Marketplace product'}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-text-muted" role="img" aria-label="Product image unavailable">
              <ImageOff size={28} aria-hidden="true" />
              <span className="text-xs font-semibold">Image unavailable</span>
            </div>
          )}
          <div className="absolute top-3 left-3 flex flex-col gap-1">
             {item.aiConfig && (
               <div className="backdrop-blur-xl bg-blue-950/75 border border-cyan-300/40 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                  <Bot size={10} className="text-cyan-200" />
                  <span className="text-[10px] font-black text-cyan-100 uppercase tracking-tight flex items-center gap-0.5">
                    AI Enabled <Sparkles size={8} />
                  </span>
               </div>
             )}
          </div>
        </div>
        
        <div className="p-3 sm:p-5 flex flex-col flex-grow gap-2.5">
          <h3 className="text-base sm:text-lg font-bold tracking-tight line-clamp-2 min-h-11 text-text-primary group-hover:text-brand transition-colors">{item.stockName || 'Untitled product'}</h3>
          <p className="text-lg sm:text-xl font-black tracking-tight text-text-primary">
            {hasPrice ? `${item.currency || '₦'}${numericPrice.toLocaleString()}` : 'Price unavailable'}
          </p>
          {(item.seller?.name || item.city || item.category) && (
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
              {item.seller?.name && <span className="truncate">Sold by {item.seller.name}</span>}
              {item.city && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <MapPin size={12} aria-hidden="true" />
                  <span className="truncate">{item.city}</span>
                </span>
              )}
              {item.category && <span className="truncate">{item.category}</span>}
            </div>
          )}
          {item.description && (
            <p className="text-text-secondary text-xs line-clamp-2 leading-relaxed">{item.description}</p>
          )}
          
          <div className="mt-auto flex flex-col gap-2 pt-1.5">
            <button type="button" onClick={handleAskAi} aria-label={`Ask Tradara AI about ${item.stockName || 'this product'}`} className="min-h-11 w-full bg-action-primary text-white px-2 py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-action-primary-hover active:scale-[0.99] transition-colors uppercase tracking-wide">
              <Bot size={14} />  ASK DIRECTLY HERE
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={handleChatNow} disabled={!item.whatsapp && !item.instagram && !item.facebook && !item.tiktok} title={!item.whatsapp && !item.instagram && !item.facebook && !item.tiktok ? 'Seller contact details are not available' : undefined} className="min-h-11 flex-1 bg-surface text-text-secondary py-2 rounded-xl font-semibold text-[10px] flex items-center justify-center gap-1 sm:gap-2 hover:bg-surface-muted transition-colors border border-border disabled:cursor-not-allowed disabled:opacity-50 uppercase tracking-wide">
                <MessageSquare size={14} /> CHAT
              </button>
              <button type="button" onClick={(e) => { e.stopPropagation(); addToCart({ ...item, price: Number(item.price) || 0 }); }} aria-label={`Add ${item.stockName || 'product'} to cart`} className="min-h-11 flex-1 bg-surface text-action-link border border-border-strong py-2 rounded-xl font-semibold text-[10px] flex items-center justify-center gap-1 sm:gap-2 hover:bg-brand/10 hover:border-brand/50 transition-colors uppercase tracking-wide">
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