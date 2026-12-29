// Times are in seconds. Missing or doubtful evidence never counts as recovery.
export const RESOLVED = 'RESOLVED';
export const NOT_RESOLVED = 'NOT_RESOLVED';
export const UNVERIFIED = 'UNVERIFIED';

const result = (verdict, reason) => ({ verdict, reason });
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const METRICS = ['errorRate', 'p95Ms', 'rps'];
const LIMITS = ['maxErrorRate', 'maxP95Ms', 'minRps', 'windowSeconds', 'maxGapSeconds'];

/** May this approved action run right now? Call this before every execution. */
export function canExecute({ approval, currentRevision, now, receipt }) {
  const no = (reason) => ({ allowed: false, reason });
  if (!approval?.approver) return no('No approval on record.');
  if (receipt?.status === 'unknown')
    return no('Earlier run has an unknown result. Check the real state and escalate. Do not rerun.');
  if (receipt) return no('This approval has already been used.');
  if (!num(now) || !num(approval.expiresAt) || now >= approval.expiresAt)
    return no('Approval has expired. Ask again.');
  if (!currentRevision || currentRevision !== approval.expectedRevision)
    return no(`Target moved: approved for ${approval.expectedRevision}, found ${currentRevision}. Ask again.`);
  return { allowed: true, reason: 'Approval matches the current target.' };
}

/** Is the incident really over? */
export function evaluate({ approval, receipt, samples, policy, now }) {
  if (!num(now) || !LIMITS.every((k) => num(policy?.[k])))
    return result(UNVERIFIED, 'The recovery policy is incomplete.');
  if (!approval?.approver) return result(UNVERIFIED, 'No approval on record.');
  if (!receipt) return result(UNVERIFIED, 'No record that the action ran.');
  if (receipt.status === 'failed') return result(NOT_RESOLVED, 'The action failed.');
  if (receipt.status !== 'success')
    return result(UNVERIFIED, 'The result of the action is unknown. Check state before anything else.');
  if (receipt.action !== approval.action || receipt.target !== approval.target ||
      receipt.fromRevision !== approval.expectedRevision)
    return result(UNVERIFIED, 'What ran does not match what was approved.');
  if (!num(receipt.startedAt) || !num(receipt.finishedAt) || !num(approval.expiresAt) ||
      receipt.startedAt >= approval.expiresAt)
    return result(UNVERIFIED, 'Cannot show the action ran before the approval expired.');

  const fresh = (samples ?? [])
    .filter((s) => num(s?.at) && s.at > receipt.finishedAt && s.at <= now)
    .sort((a, b) => a.at - b.at);
  if (!fresh.length) return result(UNVERIFIED, 'No monitoring data since the action.');

  const last = fresh.at(-1);
  if (now - last.at > policy.maxGapSeconds)
    return result(UNVERIFIED, `Monitoring is silent: last reading is ${now - last.at}s old.`);
  if (num(last.errorRate) && last.errorRate > policy.maxErrorRate)
    return result(NOT_RESOLVED, `Error rate is ${last.errorRate}%, limit is ${policy.maxErrorRate}%.`);
  if (num(last.p95Ms) && last.p95Ms > policy.maxP95Ms)
    return result(NOT_RESOLVED, `p95 latency is ${last.p95Ms}ms, limit is ${policy.maxP95Ms}ms.`);
  if (!METRICS.every((k) => num(last[k]))) return result(UNVERIFIED, 'The latest reading has missing metrics.');
  if (last.rps < policy.minRps)
    return result(UNVERIFIED, `Traffic is too low to judge: ${last.rps} rps, need ${policy.minRps}.`);

  const healthy = (s) => METRICS.every((k) => num(s[k])) && s.errorRate <= policy.maxErrorRate &&
    s.p95Ms <= policy.maxP95Ms && s.rps >= policy.minRps;
  let first = last;
  for (let i = fresh.length - 2; i >= 0; i--) {
    if (!healthy(fresh[i]) || first.at - fresh[i].at > policy.maxGapSeconds) break;
    first = fresh[i];
  }
  const held = last.at - first.at;
  if (held < policy.windowSeconds)
    return result(UNVERIFIED, `Healthy for ${held}s, policy needs ${policy.windowSeconds}s.`);
  return result(RESOLVED, `Approved action ran and signals stayed healthy for ${held}s.`);
}
