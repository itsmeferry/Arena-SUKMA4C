export function normalizeAnswerText(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,;!?]+$/g, '');
}

export function normalizeCompactMath(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '')
    .replace(/(\d)\.(\d{3})/g, '$1$2') // strip thousands dot like 3.045 -> 3045
    .replace(/,/g, '.') // allow 0,4 and 0.4 equally
    .replace(/²/g, '2')
    .replace(/gram$/g, 'g')
    .replace(/meter$/g, 'm');
}

export function isIsianCorrect(userInput: string, acceptedAnswers: string[] = []): boolean {
  const cleanUser = normalizeAnswerText(userInput);
  const compactUser = normalizeCompactMath(userInput);
  if (!cleanUser) return false;

  return acceptedAnswers.some((ans) => {
    const cleanAns = normalizeAnswerText(ans);
    const compactAns = normalizeCompactMath(ans);
    if (cleanUser === cleanAns || compactUser === compactAns) return true;
    // Also accept if user typed exact numeric/keyword without unit when answer starts with it
    if (cleanAns.length >= 4 && cleanUser.includes(cleanAns)) return true;
    return false;
  });
}

export function areSetsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((item) => setA.has(item));
}
