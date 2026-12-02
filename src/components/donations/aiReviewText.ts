const FACTOR_TITLES = ['창고 여력', '차량', '전달처·가구', '소비기한'] as const;

interface ReviewFactor {
  title: (typeof FACTOR_TITLES)[number];
  text: string;
}

export interface ReviewText {
  headline: string;
  details: string;
  factors: ReviewFactor[] | null;
  remainder: string;
}

// Split stored text only. Unknown formats keep every paragraph; no summary is generated.
function paragraphs(text: string): ReviewText {
  const boundary = /\r?\n[\t ]*\r?\n/.exec(text);
  if (!boundary || !text.slice(0, boundary.index).trim()) {
    return { headline: text, details: '', factors: null, remainder: '' };
  }
  return {
    headline: text.slice(0, boundary.index),
    details: text.slice(boundary.index + boundary[0].length),
    factors: null,
    remainder: '',
  };
}

export function splitAiReviewText(text: string): ReviewText {
  const fallback = () => paragraphs(text);
  const boundary = /\r?\n\r?\n판단 근거\r?\n\r?\n/.exec(text);
  if (!boundary) return fallback();
  const headline = text.slice(0, boundary.index);
  const headlineLines = headline.split(/\r?\n/);
  if (headlineLines.length !== 2 || headlineLines.some((line) => !line.trim())) return fallback();

  const details = text.slice(boundary.index + boundary[0].length);
  const blocks = details.split(/\r?\n\r?\n/);
  // Four factors, optional checks, then actions. Anything else remains plain stored text.
  if (blocks.length !== 5 && blocks.length !== 6) return fallback();
  const factors: ReviewFactor[] = [];
  for (let i = 0; i < FACTOR_TITLES.length; i++) {
    const lines = blocks[i].split(/\r?\n/);
    if (lines.length !== 3 || lines[0] !== FACTOR_TITLES[i]
      || !/^[\t ]*확인:[\t ]*\S/.test(lines[1]) || !/^[\t ]*평가:[\t ]*\S/.test(lines[2])) return fallback();
    const firstBreak = /\r?\n/.exec(blocks[i])!;
    factors.push({ title: FACTOR_TITLES[i], text: blocks[i].slice(firstBreak.index + firstBreak[0].length) });
  }
  const tail = blocks.slice(FACTOR_TITLES.length);
  const headings = tail.map((block) => block.split(/\r?\n/)[0]);
  if (headings.at(-1) !== '다음 조치' || (tail.length === 2 && headings[0] !== '추가 확인')
    || tail.some((block) => block.split(/\r?\n/).length < 2 || !block.slice(block.indexOf('\n') + 1).trim())) return fallback();
  // Slice the original remainder so its line endings and indentation stay intact.
  const tailBoundary = Array.from(details.matchAll(/\r?\n\r?\n/g))[FACTOR_TITLES.length - 1];
  return { headline, details, factors, remainder: details.slice(tailBoundary.index! + tailBoundary[0].length) };
}

interface ReviewSection {
  title: '추가 확인' | '다음 조치';
  kind: 'unordered' | 'ordered' | 'text';
  items: string[];
}

// Layout only the server's known format. Every unknown format remains stored text.
export function layoutAiReviewText(review: ReviewText) {
  if (!review.factors) return null;
  const summaryLines = review.headline.split(/\r?\n/);
  if (summaryLines.length !== 2) return null;
  const factors = [];
  for (const factor of review.factors) {
    const lines = factor.text.split(/\r?\n/);
    const observation = /^[\t ]*확인:[\t ]*(\S.*)$/.exec(lines[0] ?? '');
    const evaluation = /^[\t ]*평가:[\t ]*(\S.*)$/.exec(lines[1] ?? '');
    if (lines.length !== 2 || !observation || !evaluation) return null;
    factors.push({ title: factor.title, observation: observation[1], evaluation: evaluation[1] });
  }
  const sections: ReviewSection[] = [];
  for (const block of review.remainder.split(/\r?\n\r?\n/)) {
    const [title, ...lines] = block.split(/\r?\n/);
    if (title === '추가 확인') {
      if (lines.length === 1 && lines[0].trim() === '기재된 항목 없음') {
        sections.push({ title, kind: 'text', items: [lines[0].trimStart()] });
        continue;
      }
      const items = lines.map((line) => /^[\t ]*•[\t ]+(\S.*)$/.exec(line)?.[1]);
      if (!items.length || items.some((item) => !item)) return null;
      sections.push({ title, kind: 'unordered', items: items as string[] });
    } else if (title === '다음 조치') {
      const items = lines.map((line, index) => new RegExp(`^[\\t ]*${index + 1}\\.[\\t ]+(\\S.*)$`).exec(line)?.[1]);
      if (!items.length || items.some((item) => !item)) return null;
      sections.push({ title, kind: 'ordered', items: items as string[] });
    } else return null;
  }
  if (!sections.length || sections.at(-1)?.title !== '다음 조치') return null;
  return { summaryLines, factors, sections };
}
