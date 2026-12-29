import { redirect } from 'react-router';

/** Stage 3 puts the list of ready walls here. Until then there is one wall to open. */
export function loader() {
  return redirect('/wall/pit-lane');
}
