import { describe, expect, it } from 'vitest';
import { runHeadlessBalanceSim } from '../tools/sim_balance';

describe('Automated Headless Balance Simulator (5 Locomotives × Tiers 1/5/10)', () => {
  it('proves healthy progression, combat duration, and Trade Brass economy across all 5 locomotives', () => {
    const reports = runHeadlessBalanceSim(4);
    expect(reports.length).toBe(30); // 5 locos * 3 tiers * 2 biomes

    const tier1Reports = reports.filter((r) => r.tier === 1 && r.biome === 0);
    const avgTier1Win =
      tier1Reports.reduce((acc, r) => acc + r.winRate, 0) / tier1Reports.length;
    const avgTier1Dur =
      tier1Reports.reduce((acc, r) => acc + r.avgDurationSec, 0) / tier1Reports.length;
    const avgTier1Brass =
      tier1Reports.reduce((acc, r) => acc + r.avgBrassEarned, 0) / tier1Reports.length;

    // Print concise balance telemetry table for developer tuning visibility
    console.log(
      `[Balance Sim] Tier 1 Act I Avg -> WinRate: ${(avgTier1Win * 100).toFixed(0)}% | Duration: ${avgTier1Dur.toFixed(1)}s | Brass: +${avgTier1Brass.toFixed(0)}B`,
    );

    // Tier 1 Act I must be beatable & brisk with meaningful Trade Brass payout
    expect(avgTier1Win).toBeGreaterThanOrEqual(0.6);
    expect(avgTier1Dur).toBeGreaterThan(8);
    expect(avgTier1Dur).toBeLessThan(85);
    expect(avgTier1Brass).toBeGreaterThanOrEqual(45);

    // Every report must finish cleanly without NaN or stalled battles
    for (const r of reports) {
      expect(Number.isFinite(r.avgDurationSec)).toBe(true);
      expect(r.avgBrassEarned).toBeGreaterThan(0);
    }
  });
});
