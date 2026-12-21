import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, Link, useNavigate } from 'react-router-dom';
import { ModernSidebar } from '../components/ModernSidebar';
import { LayoutGrid, TrendingUp, ShoppingCart, BarChart3, Users, Users2, Globe, Wallet, MoreHorizontal, Store, Crown, Radar, Target, Package, SearchCheck } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { useTrafficSuggestionCount } from '../components/TrafficSuggestions';
import { useLinkBrainWaitingCounts, waitingLink, packagesLink } from '../components/LinkBrainWaiting';

export function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const suggestionCount = useTrafficSuggestionCount('admin');
  // LinkBrain orders waiting for a manager to approve / reject the blogger's link (all managers)
  const waiting = useLinkBrainWaitingCounts('admin', import.meta.env.VITE_MARKETPLACE_ENABLED === 'true');

  // popups rendered into <body> (hover cards, batch progress) follow the violet theme too
  useEffect(() => {
    document.body.classList.add('theme-violet');
    return () => document.body.classList.remove('theme-violet');
  }, []);

  const getUserImage = () => {
    if (!user?.profile_image) return null;
    if (user.profile_image.startsWith('http')) return user.profile_image;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5001/api').replace('/api', '');
    const cleanPath = user.profile_image.startsWith('/') ? user.profile_image.slice(1) : user.profile_image;
    return `${baseUrl}/${cleanPath}`;
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { icon: <LayoutGrid size={20} />, label: 'Dashboard', to: '/admin', active: pathname === '/admin' },
    { icon: <TrendingUp size={20} />, label: 'Reporting', to: '/admin/reporting', active: pathname.startsWith('/admin/reporting') },
    { icon: <Users size={20} />, label: 'Bloggers Lists', to: '/admin/bloggers', active: pathname.startsWith('/admin/bloggers') },
    { icon: <ShoppingCart size={20} />, label: 'Orders', to: '/admin/orders', active: pathname.startsWith('/admin/orders') },
    { icon: <Target size={20} />, label: 'Client Analyzer', to: '/admin/client-analyzer', active: pathname.startsWith('/admin/client-analyzer') },
    { icon: <BarChart3 size={20} />, label: 'Price Charts', to: '/admin/price-charts', active: pathname.startsWith('/admin/price-charts') },
    // Marketplace isn't live yet – menu shows only where VITE_MARKETPLACE_ENABLED=true
    ...(import.meta.env.VITE_MARKETPLACE_ENABLED === 'true'
      ? [{ icon: <Store size={20} />, label: 'Marketplace Pricing', to: '/admin/marketplace-pricing', active: pathname.startsWith('/admin/marketplace-pricing') },
        { icon: <Crown size={20} />, label: 'Marketplace Clients', to: '/admin/marketplace-clients', active: pathname.startsWith('/admin/marketplace-clients') },
        { icon: <Store size={20} />, label: 'Client Messages', to: '/admin/client-messages', active: pathname.startsWith('/admin/client-messages') },
        { icon: <Radar size={20} />, label: 'Outreach Requests', to: '/admin/marketplace-outreach', active: pathname.startsWith('/admin/marketplace-outreach') },
        {
          // Everything clients order on LinkBrain, by type – easy to find and track
          icon: <Package size={20} />,
          label: 'LinkBrain Orders',
          active: pathname.startsWith('/admin/linkbrain-orders') || pathname.startsWith('/admin/package-orders'),
          hasDropdown: true,
          badge: waiting.total,
          dropdownItems: [
            { label: 'Guest Post Orders', to: waitingLink('/admin/linkbrain-orders/guest-posts', waiting.guest_post), badge: waiting.guest_post },
            { label: 'Niche Edit Orders', to: waitingLink('/admin/linkbrain-orders/niche-edits', waiting.niche_edit), badge: waiting.niche_edit },
            { label: 'Package Orders', to: packagesLink('/admin/package-orders', waiting.packages), badge: waiting.packages }
          ]
        },
        { icon: <SearchCheck size={20} />, label: 'SEO Audits', to: '/admin/marketplace-audits', active: pathname.startsWith('/admin/marketplace-audits') }]
      : []),
    { icon: <Users2 size={20} />, label: 'Team Members', to: '/admin/team-members', active: pathname.startsWith('/admin/team-members') },
    {
      icon: <Globe size={20} />,
      label: 'Sites',
      active: pathname.startsWith('/admin/sites'),
      hasDropdown: true,
      dropdownItems: [
        { label: 'Add Excel File', to: '/admin/sites/add-excel' },
        { label: 'Deleted Sites', to: '/admin/sites/deleted' },
        { label: 'Pending Bulk Upload Requests', to: '/admin/sites/pending-bulk' },
        { label: 'Link Completed', to: '/admin/sites/link-completed' },
        { label: 'Sites', to: '/admin/sites' },
        { label: 'Suggestions', to: '/admin/sites/suggestions', badge: suggestionCount },
        { label: 'Traffic Lookup', to: '/admin/sites/traffic-lookup' },
        { label: 'Contact Finder', to: '/admin/sites/contact-finder' }
      ]
    },
    {
      icon: <Wallet size={20} />,
      label: 'Wallet',
      active: pathname.startsWith('/admin/wallet'),
      hasDropdown: true,
      dropdownItems: [
        { label: 'Bloggers Wallet', to: '/admin/wallet/bloggers' },
        { label: 'Payment History', to: '/admin/wallet/payment-history' },
        { label: 'Withdrawal Requests', to: '/admin/wallet/withdrawal-requests' }
      ]
    },
    {
      icon: <MoreHorizontal size={20} />,
      label: 'More Links',
      active: pathname.startsWith('/admin/more'),
      hasDropdown: true,
      dropdownItems: [
        { label: 'Careers', to: '/admin/more/careers' },
        { label: 'Countries Lists', to: '/admin/more/countries' },
        { label: 'FAQs', to: '/admin/more/faqs' },
        { label: 'Videos', to: '/admin/more/videos' }
      ]
    },
    {
      icon: <Users size={20} />,
      label: 'Profile',
      to: '/admin/profile',
      active: pathname === '/admin/profile'
    }
  ];

  return (
    // theme-violet: the new brand colours for the admin panel (other panels keep theirs for now)
    <div className="theme-violet h-screen overflow-hidden flex">
      <ModernSidebar
        navItems={navItems}
        userName={user?.name || "Admin User"}
        userRole={user?.role || "Administrator"}
        userImage={getUserImage()}
        onLogout={handleLogout}
        isMobileOpen={isMobileOpen}
        onMobileClose={() => setIsMobileOpen(false)}
        profileLink="/admin/profile"
        changePasswordLink="/admin/change-password"
        overlay={/^\/admin\/sites\/?$/.test(pathname)}
        logo="/brand/logo-mark.svg"
      />
      <div className="flex-1 flex flex-col min-w-0 h-full">
        <header className="px-8 py-6 border-b border-[var(--color-border)] bg-white/70 backdrop-blur-md sticky top-0 z-30">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setIsMobileOpen(true)}
                className="lg:hidden p-2 -ml-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                aria-label="Toggle menu"
              >
                <LayoutGrid size={24} />
              </button>
              <div>
                <h1 className="text-2xl font-bold mb-1 text-[var(--text-primary)] tracking-tight">
                  {pathname === '/admin' ? 'Dashboard' : pathname.split('/').filter(s => s && !/^\d+$/.test(s)).slice(-1)[0].replace('-', ' ').replace(/\b\w/g, c => c.toUpperCase())}
                </h1>
                <p className="hidden md:block text-sm text-[var(--text-muted)]">Welcome back to your Link Management dashboard.</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Link to="/" className="text-sm text-[var(--text-secondary)] hover:text-[var(--primary-cyan)] transition-colors">Home</Link>
            </div>
          </div>
        </header>
        <main className="flex-1 p-8 overflow-y-auto custom-scrollbar">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
