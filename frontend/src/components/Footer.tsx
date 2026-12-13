import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-emerald-900/10 bg-[#166534] text-emerald-50">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <Sprout className="h-6 w-6 text-[#EAB308]" />
            <span className="text-lg font-bold text-white">AgroCycle</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-emerald-100/85">
            Turning Crop Waste into Wealth. Connecting farmers in Punjab, Haryana, and Uttar Pradesh with
            biomass power plants, CBG digesters, paper mills, and pellet manufacturers to eliminate stubble burning.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#EAB308]">Platform</h3>
          <ul className="mt-3 space-y-2 text-sm text-emerald-100/85">
            <li><Link to="/marketplace" className="hover:text-white">Marketplace</Link></li>
            <li><Link to="/fire-hotspots" className="hover:text-white">Fire Hotspots Map</Link></li>
            <li><Link to="/impact" className="hover:text-white">Impact Dashboard</Link></li>
            <li><Link to="/sdgs" className="hover:text-white">UN SDGs Alignment</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-[#EAB308]">Get Started</h3>
          <ul className="mt-3 space-y-2 text-sm text-emerald-100/85">
            <li><Link to="/login" className="hover:text-white">Demo Farmer & Buyer Login</Link></li>
            <li><Link to="/farmer" className="hover:text-white">Farmer Dashboard</Link></li>
            <li><Link to="/buyer" className="hover:text-white">Buyer Dashboard</Link></li>
            <li><Link to="/about" className="hover:text-white">About AgroCycle</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-emerald-800/70 py-4 text-center text-xs text-emerald-200/80">
        AgroCycle India — Local SQLite Demo • Prices in ₹ (INR) • Clean Air for North India
      </div>
    </footer>
  );
}
