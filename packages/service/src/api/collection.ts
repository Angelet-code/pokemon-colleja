/**
 * The player's collection («PC de Bill»): the species they own in the real game.
 *
 *   GET /api/collection   the collection (empty until the first save)
 *   PUT /api/collection   replaces it
 *
 * Only species that can be picked in the teambuilder are accepted; the response keeps them in
 * National Dex order.
 */
import { getSpecies, type SpeciesId } from '@colleja/data';
import {
  type CollectionContent,
  type CollectionResponse,
  UpdateCollectionRequestSchema,
} from '@colleja/protocol';
import type { CollectionRepository } from '../storage/records';
import { ApiFailure, type ApiRouter, ok, parse } from './router';

export function addCollectionRoutes(router: ApiRouter, collection: CollectionRepository): void {
  router.add('GET', '/collection', async () => {
    const stored = await collection.load();
    const response: CollectionResponse = stored
      ? { collection: { species: stored.collection.species }, updatedAt: stored.updatedAt }
      : { collection: { species: [] }, updatedAt: null };
    return ok(response);
  });

  router.add('PUT', '/collection', async ({ body: request }) => {
    const body = parse(UpdateCollectionRequestSchema, request);
    const unknown = body.collection.species.filter(
      (species) => getSpecies(species as SpeciesId)?.kind !== 'standard',
    );
    if (unknown.length > 0) {
      throw new ApiFailure(400, {
        error: 'Hay especies que no existen en Champions.',
        details: unknown,
      });
    }
    const stored = await collection.save(sorted(body.collection));
    const response: CollectionResponse = {
      collection: { species: stored.collection.species },
      updatedAt: stored.updatedAt,
    };
    return ok(response);
  });
}

/** National Dex order, then id (forms of the same species). */
function sorted({ species }: CollectionContent): CollectionContent {
  const num = (id: string) => getSpecies(id as SpeciesId)?.num ?? 0;
  return { species: [...species].sort((a, b) => num(a) - num(b) || a.localeCompare(b)) };
}
