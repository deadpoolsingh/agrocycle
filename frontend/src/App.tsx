import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { AboutPage } from './pages/AboutPage';
import { BuyerDashboardPage } from './pages/BuyerDashboardPage';
import { FarmerDashboardPage } from './pages/FarmerDashboardPage';
import { FireHotspotsPage } from './pages/FireHotspotsPage';
import { HomePage } from './pages/HomePage';
import { ImpactDashboardPage } from './pages/ImpactDashboardPage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { LoginPage } from './pages/LoginPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { SdgsPage } from './pages/SdgsPage';

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="flex min-h-screen flex-col bg-[#F8FAF5]">
            <Navbar />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/marketplace" element={<MarketplacePage />} />
                <Route path="/listings/:id" element={<ListingDetailPage />} />
                <Route path="/fire-hotspots" element={<FireHotspotsPage />} />
                <Route path="/impact" element={<ImpactDashboardPage />} />
                <Route path="/sdgs" element={<SdgsPage />} />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/farmer" element={<FarmerDashboardPage />} />
                <Route path="/buyer" element={<BuyerDashboardPage />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
