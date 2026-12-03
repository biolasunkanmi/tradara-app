import React from 'react';
import { Link } from 'react-router-dom';

const socialLinks = [
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@tradara_marketplace?_r=1&_t=ZS-965LXfLfcaF',
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/tradara_marketplace?igsh=MXJhNHBocjZkZmJt&utm_source=qr',
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/share/17ev2yEU7S/?mibextid=wwXIfr',
  },
];

const linkClassName = 'inline-flex min-h-11 items-center text-sm text-text-secondary transition-colors hover:text-action-link focus-visible:text-action-link';
const headingClassName = 'mb-2 text-xs font-bold uppercase tracking-[0.14em] text-text-primary';

export const Footer: React.FC = () => (
  <footer className="surface-band border-t border-border">
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[2.2fr_1fr_1fr_1.3fr_1fr] lg:gap-10 lg:py-12">
      <div className="sm:col-span-2 lg:col-span-1">
        <Link to="/" aria-label="Tradara home" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-text-primary">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-black text-white">T</span>
          <span className="text-base font-black tracking-tight">TRADARA</span>
        </Link>
        <p className="mt-3 max-w-sm text-sm leading-6 text-text-secondary">
          Discover products, connect with sellers and negotiate directly. Sellers can create a storefront and showcase their listings.
        </p>
        <p className="mt-3 text-xs font-semibold text-text-muted">Discover it. Negotiate it.</p>
      </div>

      <nav aria-label="Explore">
        <h2 className={headingClassName}>Explore</h2>
        <a href="#marketplace-discovery" className={linkClassName}>Discover products</a>
      </nav>

      <nav aria-label="For sellers">
        <h2 className={headingClassName}>For sellers</h2>
        <Link to="/register" className={linkClassName}>Start selling</Link>
      </nav>

      <div>
        <h2 className={headingClassName}>Support</h2>
        <a href="mailto:APPLEUSERSEBOO@GMAIL.COM" aria-label="Email support at APPLEUSERSEBOO@GMAIL.COM" className={linkClassName}>
          Email support
        </a>
      </div>

      <div>
        <h2 className={headingClassName}>Social</h2>
        <ul className="flex flex-wrap gap-x-4">
          {socialLinks.map(({ label, href }) => (
            <li key={label}>
              <a href={href} target="_blank" rel="noopener noreferrer" className={linkClassName}>
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
    <div className="border-t border-border">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <p className="text-xs text-text-muted">Tradara marketplace</p>
      </div>
    </div>
  </footer>
);
