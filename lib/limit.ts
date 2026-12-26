// A simple brake so one visitor cannot use up all the credits. It counts per server instance.
const LIMITS = {
  check: { most: 30, window: 60_000 },
  speak: { most: 20, window: 60_000 },
  page: { most: 40, window: 600_000 },
  paper: { most: 6, window: 600_000 },
};
const visits = new Map<string, number[]>();

export function tooMany(visitor: string, what: keyof typeof LIMITS = "check", now = Date.now()): boolean {
  const { most, window } = LIMITS[what];
  const key = `${what}:${visitor}`;
  const recent = (visits.get(key) ?? []).filter((time) => now - time < window);
  if (recent.length >= most) return true;
  recent.push(now);
  visits.set(key, recent);
  if (visits.size > 5000) visits.delete(visits.keys().next().value!);
  return false;
}

export function visitorOf(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
