export default function TestPage() {
  const buildTime = "2026-02-03 22:05:00";
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
      <h1 className="text-4xl font-bold text-primary" data-testid="test-page-title">
        Hello - Build v2
      </h1>
      <p className="text-muted-foreground" data-testid="test-page-timestamp">
        Built at: {buildTime}
      </p>
      <p className="text-sm text-muted-foreground">
        If you see this on production, deployment is working correctly.
      </p>
    </div>
  );
}
