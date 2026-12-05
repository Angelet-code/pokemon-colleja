/** Everything the user saves (PLAN §3.7), as seen by the routes, the battles and the bench. */
import type { FileMetagameStore } from '@colleja/metagame';
import type { SavedStorage } from '@colleja/service';
import type { BenchRepository } from '../bench/bench-repository';

export interface Repositories extends SavedStorage {
  bench: BenchRepository;
  /** Metagame snapshots (read only here: `@colleja/metagame` writes them). */
  metagame: FileMetagameStore;
}
