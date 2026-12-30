/** How far an order is, in the order it happens. Stage 7 adds the rules for moving on. */
export const STAGE_LABEL = {
  awaiting_message: 'Awaiting message',
  received: 'Received',
  quoted: 'Quoted',
  confirmed: 'Confirmed',
  in_production: 'In production',
  packed: 'Packed',
  shipped: 'Shipped',
  ready_for_pickup: 'Ready for pickup',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
} as const;
export type OrderStage = keyof typeof STAGE_LABEL;
export const ORDER_STAGES = Object.keys(STAGE_LABEL) as [OrderStage, ...OrderStage[]];
