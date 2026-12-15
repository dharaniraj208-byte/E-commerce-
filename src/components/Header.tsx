import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView, UserProfile } from '../types';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  userProfile: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  userProfile,
  authLoading,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const navLinkClass = (view: AppView) =>
    `text-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer pb-0.5 ${
      activeView === view
        ? 'text-zinc-900 font-medium border-b border-zinc-900'
        : 'text-zinc-600 hover:text-zinc-900 border-b border-transparent'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-zinc-200">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('shop')}
          className="font-display text-xl font-medium tracking-tight text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 rounded-sm"
        >
          Atelier Nord
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          <button
            type="button"
            onClick={() => handleNav('shop')}
            className={navLinkClass('shop')}
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => handleNav('orders')}
            className={navLinkClass('orders')}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={navLinkClass('admin')}
          >
            Admin
          </button>
          {authLoading ? (
            <span className="text-sm text-zinc-400 whitespace-nowrap shrink-0">
              Account
            </span>
          ) : userProfile ? (
            <button
              type="button"
              onClick={onSignOut}
              className="text-sm text-zinc-600 hover:text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              title={`Signed in as ${userProfile.email} — click to sign out`}
            >
              Sign out ({userProfile.displayName.split(' ')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="text-sm text-zinc-600 hover:text-zinc-900 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Sign in
            </button>
          )}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping bag, ${cartCount} item${cartCount === 1 ? '' : 's'}`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-zinc-900 text-white rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-zinc-900"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.75]" aria-hidden="true" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-zinc-700 hover:text-zinc-900 rounded-md hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-zinc-200 bg-white px-6 py-4 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => handleNav('shop')}
            className="text-left py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 rounded-md px-2 cursor-pointer"
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => handleNav('orders')}
            className="text-left py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 rounded-md px-2 cursor-pointer"
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className="text-left py-2.5 text-sm font-medium text-zinc-900 hover:bg-zinc-50 rounded-md px-2 cursor-pointer"
          >
            Admin
          </button>
          {userProfile ? (
            <button
              type="button"
              onClick={() => {
                onSignOut();
                setMobileMenuOpen(false);
              }}
              className="text-left py-2.5 text-sm text-zinc-600 hover:bg-zinc-50 rounded-md px-2 cursor-pointer"
            >
              Sign out ({userProfile.email})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSignIn();
                setMobileMenuOpen(false);
              }}
              className="text-left py-2.5 text-sm text-zinc-900 hover:bg-zinc-50 rounded-md px-2 cursor-pointer"
            >
              Sign in with Google
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
