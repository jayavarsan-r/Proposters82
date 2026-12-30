import { index, layout, route, type RouteConfig } from '@react-router/dev/routes';

export default [
  index('routes/home.tsx'),
  route('shop', 'routes/shop.tsx'),
  route('collections', 'routes/collections.tsx'),
  route('collections/:slug', 'routes/collection.tsx'),
  route('packs', 'routes/packs.tsx'),
  route('product/:slug', 'routes/product.tsx'),
  route('wall', 'routes/walls.tsx'),
  route('wall/:slug', 'routes/wall.tsx'),
  route('customize', 'routes/customize.tsx'),
  route('customize/prints', 'routes/customize.prints.tsx'),
  route('customize/strip', 'routes/customize.strip.tsx'),
  route('customize/poster', 'routes/customize.poster.tsx'),
  route('customize/design', 'routes/customize.design.tsx'),
  route('customize/calendar', 'routes/customize.calendar.tsx'),
  route('cart', 'routes/cart.tsx'),
  route('order-sent', 'routes/order-sent.tsx'),
  route('api/orders', 'routes/api.orders.ts'),
  route('api/orders/finish', 'routes/api.orders.finish.ts'),
  route('admin', 'routes/admin.tsx', [
    route('sign-in', 'routes/admin.sign-in.tsx'),
    route('code', 'routes/admin.code.tsx'),
    route('sign-out', 'routes/admin.sign-out.ts'),
    layout('routes/admin.portal.tsx', [
      index('routes/admin.today.tsx'),
      route('orders', 'routes/admin.orders.tsx'),
      route('orders/:reference', 'routes/admin.order.tsx'),
    ]),
    route('photos', 'routes/admin.photos.ts'),
  ]),
  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
