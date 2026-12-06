'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  ['/', 'Dashboard'], ['/transactions', 'Transactions'], ['/recurring', 'Recurring'],
  ['/wishlist', 'Wishlist'], ['/projection', 'Projection'], ['/settings', 'Settings'],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <header className="border-b border-stone-200 bg-white">
      <nav className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-3">
        <span className="mr-4 font-semibold text-emerald-800">💸 Expenses</span>
        {LINKS.map(([href, label]) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <Link key={href} href={href}
              className={`rounded-md px-3 py-1.5 text-sm ${active ? 'bg-emerald-50 font-medium text-emerald-800' : 'text-stone-600 hover:bg-stone-100'}`}>
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
