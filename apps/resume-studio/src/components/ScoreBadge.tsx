export default function ScoreBadge({ score, title }: { score: number; title?: string }) {
  const level = score >= 70 ? 'high' : score >= 55 ? 'mid' : 'low';
  return (
    <span className={`score-badge ${level}`} title={title ?? `Match score ${score} out of 100`} aria-label={`Match score ${score} out of 100`}>
      {score}
    </span>
  );
}
