/* Các việc nặng, chạy được cả ở luồng riêng lẫn luồng chính. */
const JOBS = {
  analyze: (a) => Human.analyze(a.state, a.names),
  cfop: (a) => Human.cfop(a.state, a.names),
  short: (a, step) => TwoPhase.search(a.state, { timeMs: a.ms, onBetter: step }),
  wish: (a) => Wish.plan(a.state, a.from, a.to),
  suggest: (a) => Wish.suggest(a.state),
  path: (a) => Wish.path(a.from, a.to),
};
