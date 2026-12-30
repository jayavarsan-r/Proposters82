import { answerOrder } from '~/orders/answer.server';
import type { Route } from './+types/api.orders';

export const action = ({ request }: Route.ActionArgs) => answerOrder(request, 'order');
export const loader = ({ request }: Route.LoaderArgs) => answerOrder(request, 'order');
