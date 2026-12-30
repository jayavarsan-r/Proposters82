import { answerOrder } from '~/orders/answer.server';
import type { Route } from './+types/api.orders.finish';

export const action = ({ request }: Route.ActionArgs) => answerOrder(request, 'finish');
export const loader = ({ request }: Route.LoaderArgs) => answerOrder(request, 'finish');
