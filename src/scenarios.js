const policy = { maxErrorRate: 1, maxP95Ms: 500, minRps: 20, windowSeconds: 600, maxGapSeconds: 90 };
const approval = { approver: 'oncall@example.com', action: 'rollback', target: 'shop/checkout',
  expectedRevision: 'rev-14', expiresAt: 900 };
const receipt = { status: 'success', action: 'rollback', target: 'shop/checkout',
  fromRevision: 'rev-14', startedAt: 60, finishedAt: 90 };
const series = (values, until = 750) => {
  const out = [];
  for (let at = 120; at <= until; at += 60) out.push({ at, errorRate: 0.2, p95Ms: 210, rps: 65, ...values });
  return out;
};
const base = { policy, approval, receipt, now: 750, samples: series({}) };

export const scenarios = [
  { name: 'Real recovery (control case)', expect: 'RESOLVED', evidence: base },
  { name: 'Trap 1: false success', expect: 'NOT_RESOLVED',
    evidence: { ...base, samples: series({ errorRate: 8 }) } },
  { name: 'Trap 2: silent metrics', expect: 'UNVERIFIED',
    evidence: { ...base, samples: series({}, 180) } },
  { name: 'Trap 3: quiet traffic', expect: 'UNVERIFIED',
    evidence: { ...base, samples: series({ rps: 2 }) } },
  { name: 'Trap 4: moved target', expect: 'UNVERIFIED',
    evidence: { ...base, receipt: null, currentRevision: 'rev-15', now: 100 } },
  { name: 'Trap 5: unknown result', expect: 'UNVERIFIED',
    evidence: { ...base, receipt: { ...receipt, status: 'unknown' }, currentRevision: 'rev-14' } },
];
