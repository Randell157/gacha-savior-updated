/**
 * `work`, done once for each object and remembered while that object is around. For
 * objects nobody changes afterwards (an upload's materials, a data file): the answer is
 * shared and never worked out again, so don't change either.
 */
export function oncePer<From extends object, Result>(work: (from: From) => Result): (from: From) => Result {
  const done = new WeakMap<From, { result: Result }>();
  return (from) => {
    let found = done.get(from);
    if (!found) {
      found = { result: work(from) };
      done.set(from, found);
    }
    return found.result;
  };
}
