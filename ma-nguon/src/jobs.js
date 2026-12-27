/* Các việc nặng, chạy được cả ở luồng riêng lẫn luồng chính. */
const JOBS = {
  analyze: (a) => Human.analyze(a.state, a.names),
  cfop: (a) => Human.cfop(a.state, a.names),
  short: (a, step) => TwoPhase.search(a.state, { timeMs: a.ms, onBetter: step }),
};
