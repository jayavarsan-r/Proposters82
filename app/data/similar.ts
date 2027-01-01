import { isListed, type Product } from '../domain/catalogue';
import { topicsOf, type FilledTopic } from './topics';

/**
 * Others like this one, the closest first. Equal ones start after the poster itself and go round, so that every poster is
 * shown with some others and none is only found by searching.
 */
export function postersLike(product: Product, all: readonly Product[], open: readonly FilledTopic[]): Product[] {
  const at = all.indexOf(product);
  const others = [...all.slice(at + 1), ...all.slice(0, at)].filter(isListed);
  const topics = topicsOf(product, open);
  const near = new Map(others.map((other) => [other, 0]));
  for (const { topic, posters } of open) {
    if (!topics.includes(topic)) continue;
    for (const other of posters) if (other !== product) near.set(other, near.get(other)! + (topic.group === 'styles' ? 1 : 8));
  }
  for (const other of others) {
    const shared = other.collections.filter((slug) => product.collections.includes(slug)).length;
    near.set(other, near.get(other)! + shared + (other.collections[0] === product.collections[0] ? 3 : 0));
  }
  return others.toSorted((a, b) => near.get(b)! - near.get(a)!);
}
