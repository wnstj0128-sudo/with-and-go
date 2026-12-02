import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/common/AppShell';
import { MobileShell } from './components/common/MobileShell';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DesignPage } from './pages/DesignPage';
import { DonationDetailPage } from './pages/DonationDetailPage';
import { DonationListPage } from './pages/DonationListPage';
import { DonorMinePage } from './pages/DonorMinePage';
import { DonorPage } from './pages/DonorPage';
import { FieldStockPage } from './pages/FieldStockPage';
import { FieldTasksPage } from './pages/FieldTasksPage';
import { ItemListPage } from './pages/ItemListPage';
import { MarketPage } from './pages/MarketPage';
import { ShipmentPage } from './pages/ShipmentPage';
import { WarehousePage } from './pages/WarehousePage';

export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<AdminDashboardPage />} />
          <Route path="/donations" element={<DonationListPage />} />
          <Route path="/donations/:id" element={<DonationDetailPage />} />
          <Route path="/items" element={<ItemListPage />} />
          <Route path="/warehouses" element={<WarehousePage />} />
          <Route path="/shipments" element={<ShipmentPage />} />
          <Route path="/market" element={<MarketPage />} />
          <Route path="/design" element={<DesignPage />} />
        </Route>
        <Route element={<MobileShell variant="field" />}>
          <Route path="/field" element={<FieldTasksPage />} />
          <Route path="/field/stock" element={<FieldStockPage />} />
        </Route>
        <Route element={<MobileShell variant="donor" />}>
          <Route path="/donor" element={<DonorPage />} />
          <Route path="/donor/mine" element={<DonorMinePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
