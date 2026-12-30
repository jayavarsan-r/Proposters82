import { index, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('shop', 'routes/shop.tsx'),
  route('collections', 'routes/collections.tsx'),
  route('collections/:slug', 'routes/collection.tsx'),
  route('product/:slug', 'routes/product.tsx'),
  route('wall', 'routes/walls.tsx'),
  route('wall/empty', 'routes/not-found.tsx', { id: 'start-empty' }),
  route('wall/:slug', 'routes/wall.tsx'),
  route('cart', 'routes/cart.tsx'),
  route('order-sent', 'routes/order-sent.tsx'),
  route('api/orders', 'routes/api.orders.ts'),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
