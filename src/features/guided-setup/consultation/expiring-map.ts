// A capacidade segue a ordem de inserção. Uma leitura em andamento nunca perde a vaga.
export class ExpiringMap<T> {
  constructor(
    private readonly capacity: number,
    private readonly expiresAt: (entry: T) => number,
    private readonly idle: (entry: T) => boolean = () => true,
    private readonly entries = new Map<string, T>(),
  ) {}
  prune(now: number) {
    for (const [id, item] of this.entries)
      if (this.idle(item) && this.expiresAt(item) <= now)
        this.entries.delete(id);
  }
  get(id: string) {
    return this.entries.get(id);
  }
  insert(id: string, value: T) {
    if (this.entries.size >= this.capacity) {
      const oldest = Array.from(this.entries).find(([, item]) =>
        this.idle(item),
      );
      if (!oldest) return false;
      this.entries.delete(oldest[0]);
    }
    this.entries.set(id, value);
    return true;
  }
}
