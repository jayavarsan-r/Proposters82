/** How far an order is, in the order it happens. */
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

export const PAYMENT_LABEL = { unpaid: 'Unpaid', paid: 'Paid', refunded: 'Refunded' } as const;
export type Payment = keyof typeof PAYMENT_LABEL;
export const PAYMENTS = Object.keys(PAYMENT_LABEL) as [Payment, ...Payment[]];

/**
 * Where an order may go from each stage: the usual next step first, then others ahead, then one step
 * back for a slip of the finger. The database holds the same table in `move_order()`, because it has the last
 * word. A test compares the two.
 */
const STEPS: Record<OrderStage, readonly OrderStage[]> = {
  awaiting_message: ['received', 'quoted', 'confirmed'],
  received: ['quoted', 'confirmed', 'awaiting_message'],
  quoted: ['confirmed', 'received'],
  confirmed: ['in_production', 'quoted'],
  in_production: ['packed', 'confirmed'],
  packed: ['shipped', 'ready_for_pickup', 'in_production'],
  shipped: ['delivered', 'packed'],
  ready_for_pickup: ['delivered', 'packed'],
  delivered: ['shipped', 'ready_for_pickup'],
  cancelled: ['received'],
};

export type ProductionBlock = 'quoteMissing' | 'unpaid' | 'photoMissing' | 'proofOpen';

export interface OrderState {
  stage: OrderStage;
  payment: Payment;
  handover: 'delivery' | 'pickup';
  /** A design request in it has no price yet. */
  quoteMissing: boolean;
  /** A photo that must be printed is not here. */
  photoMissing: boolean;
  /** A custom design has no proof, or the customer has not approved the newest one. */
  proofOpen: boolean;
}

/** Everything that keeps an order out of the printer. */
export function productionBlocks({ payment, quoteMissing, photoMissing, proofOpen }: Omit<OrderState, 'stage' | 'handover'>): ProductionBlock[] {
  return [
    ...(quoteMissing ? (['quoteMissing'] as const) : []),
    ...(payment !== 'paid' ? (['unpaid'] as const) : []),
    ...(photoMissing ? (['photoMissing'] as const) : []),
    ...(proofOpen ? (['proofOpen'] as const) : []),
  ];
}

export const BLOCK_TEXT: Record<ProductionBlock, string> = {
  quoteMissing: 'The design request has no price yet.',
  unpaid: 'The payment is not marked as received.',
  photoMissing: 'A photo is missing.',
  proofOpen: 'The customer has not approved the newest proof.',
};

/** The stages this order may go to now, the usual one first. Cancelling is always possible and not in the list. */
export function nextStages(order: OrderState): OrderStage[] {
  return STEPS[order.stage].filter((to) => {
    if (to === 'shipped') return order.handover === 'delivery';
    if (to === 'ready_for_pickup') return order.handover === 'pickup';
    return true;
  });
}

export const isBack = (from: OrderStage, to: OrderStage): boolean =>
  from !== 'cancelled' && ORDER_STAGES.indexOf(to) < ORDER_STAGES.indexOf(from);

export type NextStep = { do: 'move'; to: OrderStage } | { do: 'price' | 'pay' | 'print' };

/** The one thing to do now, for the main button of an order. */
export function nextStep(order: OrderState): NextStep | null {
  const { stage, payment } = order;
  if (stage === 'awaiting_message') return { do: 'move', to: 'received' };
  if (stage === 'received' && order.quoteMissing) return { do: 'price' };
  if (stage === 'received' && order.proofOpen && payment !== 'paid') return { do: 'move', to: 'quoted' };
  if (stage === 'received' || stage === 'quoted' || (stage === 'confirmed' && payment !== 'paid')) return { do: 'pay' };
  if (stage === 'confirmed') return { do: 'print' };
  const [ahead] = nextStages(order).filter((to) => !isBack(stage, to));
  return stage === 'cancelled' || !ahead ? null : { do: 'move', to: ahead };
}

/** Why this order cannot go there, or null when it can. */
export function stageProblem(order: OrderState, to: OrderStage): ProductionBlock | 'notAllowed' | null {
  if (to === 'cancelled') return order.stage === 'cancelled' ? 'notAllowed' : null;
  if (!nextStages(order).includes(to)) return 'notAllowed';
  if (to !== 'in_production' || isBack(order.stage, to)) return null;
  return productionBlocks(order)[0] ?? null;
}
