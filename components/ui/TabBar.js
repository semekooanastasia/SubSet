'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon.js';

const TABS = [
  { href: '/sakums', label: 'Home', icon: 'home' },
  { href: '/kalendars', label: 'Calendar', icon: 'calendar' },
  { href: '/statistika', label: 'Analytics', icon: 'pie-chart' },
  { href: '/iestatijumi', label: 'Settings', icon: 'settings' },
];

export default function TabBar() {
  const pathname = usePathname();
  return (
    <nav className="tabbar">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link key={tab.href} href={tab.href} className={active ? 'tab active' : 'tab'}>
            <span className="tab-icon"><Icon name={tab.icon} /></span>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
