import { RouterProvider, useRouter } from './router.jsx';
import { ShopProvider, useShop } from './shop.jsx';
import { Layout } from './components/Layout.jsx';
import { LoadError, Loading } from './components/bits.jsx';
import Home from './pages/Home.jsx';
import Catalog from './pages/Catalog.jsx';
import Product from './pages/Product.jsx';
import Order from './pages/Order.jsx';
import Reviews from './pages/Reviews.jsx';
import Delivery from './pages/Delivery.jsx';
import NotFound from './pages/NotFound.jsx';

// Одна сторінка = один компонент. Новий key створює її заново, тому стан не тягнеться між сторінками.
function Routes() {
  const { loc, route: r } = useRouter();
  const { meta, error, retry } = useShop();
  if (error) return <LoadError text="Не вдалося завантажити магазин. Перевірте інтернет." onRetry={retry} />;
  if (!meta) return <Loading />;
  let page;
  if (r.name === 'home') page = <Home />;
  else if (r.name === 'catalog') page = <Catalog />;
  else if (r.name === 'product') page = <Product id={r.id} colorParam={r.color} />;
  else if (r.name === 'order') page = <Order />;
  else if (r.name === 'vidguky') page = <Reviews />;
  else if (r.name === 'delivery') page = <Delivery />;
  else page = <NotFound />;
  return <div key={loc.key} style={{ display: 'contents' }}>{page}</div>;
}

export default function App() {
  return (
    <RouterProvider>
      <ShopProvider>
        <Layout><Routes /></Layout>
      </ShopProvider>
    </RouterProvider>
  );
}
