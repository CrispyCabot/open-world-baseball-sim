/** One simulation in the queue and what to do once it has run to the end. */
type Job = { steps: Generator<void, void>; done: () => void };

/** Runs simulated games a little at a time, within a few milliseconds a frame, so the world keeps its frame rate. */
export class SimRunner {
  private readonly jobs: Job[] = [];

  get busy(): boolean {
    return this.jobs.length > 0;
  }

  add(steps: Generator<void, void>, done: () => void) {
    this.jobs.push({ steps, done });
  }

  work(budgetMs: number) {
    const end = performance.now() + budgetMs;
    while (this.jobs.length > 0 && performance.now() < end) {
      const job = this.jobs[0];
      if (!job) return;
      if (job.steps.next().done) {
        this.jobs.shift();
        job.done();
      }
    }
  }
}
