/**
 * Sanitizes AI response typography for natural Indonesian punctuation:
 * - Eliminates em dashes (—), en dashes (–), and improper spaced hyphens ( - ) between prose clauses.
 * - Preserves legitimate hyphens in compound words (Safe-to-Spend, sehari-hari),
 *   leading Markdown/plain bullets (- item), negative amounts (-Rp50.000),
 *   numeric ranges (24-48), and arithmetic expressions (1.500.000 - 1.000.000).
 */
export function sanitizeAiTypography(rawText: string): string {
  if (!rawText) return '';

  const lines = rawText.split(/\r?\n/);
  const cleanedLines = lines
    .filter((line) => !/^\s*[-*_—–]{3,}\s*$/.test(line))
    .map((line) => {
      const indentMatch = line.match(/^(\s*)/);
      const leadingIndent = indentMatch ? indentMatch[1] : '';
      let current = line.slice(leadingIndent.length).replace(/^#{1,6}\s+/, '');

      // Normalize bullet lines that accidentally start with em/en dash
      current = current.replace(/^[—–]+(\s+)/, '-$1');

      // Normalize numeric ranges using en/em dashes (e.g., 24–48, Rp50.000–Rp100.000) to clean hyphen
      current = current.replace(
        /(\d)\s*[–—]\s*(?=(?:Rp\s*)?\d)/gi,
        '$1-'
      );

      // Punctuation immediately followed by em/en dash -> remove dash
      current = current.replace(/([.,:;!?])\s*[—–]+\s*/g, '$1 ');

      // Em/en dashes used inside prose -> natural comma separator
      current = current.replace(/\s*[—–]+\s*/g, ', ');

      // Standalone spaced hyphens between clauses ("kata - kata") -> comma,
      // while preserving leading bullets ("- item") and math subtraction ("1.500.000 - 1.000.000")
      current = current.replace(/^(\s*-\s+)?(.*)$/, (_all, bulletPrefix: string | undefined, body: string) => {
        let processedBody = body;
        while (/(?<=\S)\s+-\s+/.test(processedBody)) {
          const match = /^(.*?)(\S)(\s+-\s+)(.*)$/.exec(processedBody);
          if (!match) break;
          const leftPart = match[1] + match[2];
          const rightPart = match[4];
          const isMathLeft = /(?:\d|%)\s*$/.test(leftPart);
          const isMathRight = /^\s*(?:Rp\s*)?\d/.test(rightPart);
          if (isMathLeft && isMathRight) {
            // Temporarily mask math subtraction so loop doesn't spin infinitely
            processedBody = `${leftPart}\u0000MATH_MINUS\u0000${rightPart}`;
          } else {
            processedBody = `${leftPart.trimEnd()}, ${rightPart.trimStart()}`;
          }
        }
        processedBody = processedBody.replace(/\u0000MATH_MINUS\u0000/g, ' - ');
        return `${bulletPrefix ?? ''}${processedBody}`;
      });

      // Clean up accidental double punctuation like "., " or ",, " or ":,"
      current = current
        .replace(/([.,:;!?])\s*,\s*/g, '$1 ')
        .replace(/,\s*,+/g, ',')
        .replace(/\s{2,}/g, ' ');

      return `${leadingIndent}${current}`;
    });

  return cleanedLines.join('\n').replace(/\n{3,}/g, '\n\n');
}
