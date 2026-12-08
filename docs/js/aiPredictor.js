/**
 * Deterministic Multi-Factor ATP Tennis Match Prediction Engine
 */

import { computeAtpRadarAxes, getPlayerDailyMatches } from './data.js';

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function logistic(x) { return 1 / (1 + Math.exp(-x)); }

export function predictAtpMatch({
  core,
  records,
  daily,
  h2hData,
  idA,
  idB,
  surface = 'Hard',
  level = 'ATP 1000',
  depth = 'deep',
}) {
  const pidA = String(idA);
  const pidB = String(idB);
  if (!pidA || !pidB || pidA === pidB) return null;

  const pA = core.playerById.get(pidA) || core.bios[pidA] || { id: pidA, name: pidA, rank: 150, points: 400 };
  const pB = core.playerById.get(pidB) || core.bios[pidB] || { id: pidB, name: pidB, rank: 150, points: 400 };
  const bioA = core.bios[pidA] || {};
  const bioB = core.bios[pidB] || {};
  const zhA = core.zh?.players?.[pidA] || pA.name;
  const zhB = core.zh?.players?.[pidB] || pB.name;

  // 1. Ranking & Points Power
  const rankA = Number(pA.rank || 150);
  const rankB = Number(pB.rank || 150);
  const ptsA = Number(pA.points || 300);
  const ptsB = Number(pB.points || 300);
  const rankScore = clamp((Math.log(rankB + 2) - Math.log(rankA + 2)) * 0.72 + ((ptsA - ptsB) / 6500), -1.35, 1.35);

  // 2. Surface-Specific Career & Season Win Rate
  const sfcKey = surface === 'Indoors' ? 'Indoors' : surface.charAt(0).toUpperCase() + surface.slice(1).toLowerCase();
  const cbsA = bioA.careerBySurface?.[sfcKey] || { w: 0, l: 0 };
  const cbsB = bioB.careerBySurface?.[sfcKey] || { w: 0, l: 0 };
  const wrA = (cbsA.w + cbsA.l >= 5) ? (cbsA.w / (cbsA.w + cbsA.l)) * 100 : 50;
  const wrB = (cbsB.w + cbsB.l >= 5) ? (cbsB.w / (cbsB.w + cbsB.l)) * 100 : 50;
  const surfaceScore = clamp((wrA - wrB) / 20, -1.25, 1.25);

  // 3. Season Win Rate & Titles Pedigree
  const recA = records.seasonRecords[pidA]?.[String(core.season)]?.total || { w: 0, l: 0 };
  const recB = records.seasonRecords[pidB]?.[String(core.season)]?.total || { w: 0, l: 0 };
  const swrA = (recA.w + recA.l >= 5) ? (recA.w / (recA.w + recA.l)) * 100 : 50;
  const swrB = (recB.w + recB.l >= 5) ? (recB.w / (recB.w + recB.l)) * 100 : 50;
  const titA = (core.titles[pidA] || []).length;
  const titB = (core.titles[pidB] || []).length;
  const seasonScore = clamp(((swrA - swrB) / 22) + ((titA - titB) / 25), -1.1, 1.1);

  // 4. Direct H2H
  const k1 = `${pidA}|${pidB}`;
  const k2 = `${pidB}|${pidA}`;
  const rec = h2hData.h2h[k1] || h2hData.h2h[k2];
  let winsA = 0, winsB = 0;
  if (rec) {
    const aFirst = String(rec.a) === pidA;
    winsA = aFirst ? rec.aWins : rec.bWins;
    winsB = aFirst ? rec.bWins : rec.aWins;
  }
  const h2hTotal = winsA + winsB;
  const h2hScore = h2hTotal > 0 ? clamp(((winsA - winsB) / Math.max(h2hTotal, 3)) * 1.15, -0.95, 0.95) : 0;

  // 5. Recent 10-Match Form from results-daily
  const mA = getPlayerDailyMatches(daily, pidA, 10);
  const mB = getPlayerDailyMatches(daily, pidB, 10);
  const fA = mA.length ? (mA.filter((x) => x.won).length / mA.length) * 100 : 50;
  const fB = mB.length ? (mB.filter((x) => x.won).length / mB.length) * 100 : 50;
  const formScore = clamp((fA - fB) / 26, -0.9, 0.9);

  const rawLogit = depth === 'fast'
    ? rankScore * 0.62 + surfaceScore * 0.55 + h2hScore * 0.45
    : rankScore * 0.44 + surfaceScore * 0.52 + seasonScore * 0.44 + h2hScore * 0.42 + formScore * 0.45;

  const isSlam = level === 'Grand Slam';
  const tierMul = isSlam ? 1.15 : level === 'ATP 1000' ? 1.05 : 0.96;
  const probA = clamp(Math.round(logistic(rawLogit * tierMul) * 1000) / 10, 7.5, 92.5);
  const probB = Math.round((100 - probA) * 10) / 10;

  const winnerIsA = probA >= probB;
  const favProb = Math.max(probA, probB);
  let predictedScore;
  if (isSlam) {
    predictedScore = favProb >= 72 ? (winnerIsA ? '3 - 0' : '0 - 3') : favProb >= 58 ? (winnerIsA ? '3 - 1' : '1 - 3') : (winnerIsA ? '3 - 2' : '2 - 3');
  } else {
    predictedScore = favProb >= 66 ? (winnerIsA ? '2 - 0' : '0 - 2') : (winnerIsA ? '2 - 1' : '1 - 2');
  }

  const spread = Math.abs(probA - probB);
  const confidence = spread >= 26 ? 'high' : spread >= 10 ? 'medium' : 'tossup';
  const edgeOf = (v) => (v > 0.12 ? 'A' : v < -0.12 ? 'B' : 'even');

  const steps = [
    {
      id: 'rank',
      zhTitle: '世界排名与积分战力基准',
      enTitle: 'World Ranking & Points Power',
      zhSummary: `${zhA} (#${rankA}, ${ptsA.toLocaleString()} pts) vs ${zhB} (#${rankB}, ${ptsB.toLocaleString()} pts)`,
      enSummary: `${pA.name} (#${rankA}) vs ${pB.name} (#${rankB})`,
      edge: edgeOf(rankScore),
      weight: depth === 'fast' ? '38%' : '20%',
    },
    {
      id: 'surface',
      zhTitle: `${sfcKey} 场地生涯胜率`,
      enTitle: `${sfcKey} Career Surface Win Rate`,
      zhSummary: `${zhA} ${wrA.toFixed(1)}% (${cbsA.w}-${cbsA.l}) vs ${zhB} ${wrB.toFixed(1)}% (${cbsB.w}-${cbsB.l})`,
      enSummary: `${wrA.toFixed(1)}% vs ${wrB.toFixed(1)}% on ${sfcKey}`,
      edge: edgeOf(surfaceScore),
      weight: depth === 'fast' ? '34%' : '23%',
    },
    ...(depth === 'deep' ? [{
      id: 'season',
      zhTitle: '本季胜率与职业生涯冠军底蕴',
      enTitle: 'Season Win % & Title Pedigree',
      zhSummary: `赛季胜率 ${swrA.toFixed(1)}% vs ${swrB.toFixed(1)}% · 生涯冠军 ${titA} vs ${titB}`,
      enSummary: `Season ${swrA.toFixed(1)}% vs ${swrB.toFixed(1)}% · Titles ${titA} vs ${titB}`,
      edge: edgeOf(seasonScore),
      weight: '20%',
    }] : []),
    {
      id: 'h2h',
      zhTitle: '历史交手 (H2H) 心理优势',
      enTitle: 'Career Head-to-Head Edge',
      zhSummary: h2hTotal > 0 ? `历史交手 ${winsA} : ${winsB} (共 ${h2hTotal} 场)` : '巡回赛暂无交手记录，此项均势',
      enSummary: h2hTotal > 0 ? `Career H2H ${winsA}-${winsB} (${h2hTotal} meetings)` : 'No prior tour meetings',
      edge: edgeOf(h2hScore),
      weight: depth === 'fast' ? '28%' : '18%',
    },
    ...(depth === 'deep' ? [{
      id: 'form',
      zhTitle: '近期 10 场实战状态',
      enTitle: 'Recent 10-Match Form',
      zhSummary: `近10场胜率 ${fA.toFixed(0)}% (${mA.length}场) vs ${fB.toFixed(0)}% (${mB.length}场)`,
      enSummary: `L10 Win % ${fA.toFixed(0)}% vs ${fB.toFixed(0)}%`,
      edge: edgeOf(formScore),
      weight: '19%',
    }] : []),
  ];

  return {
    pA, pB, zhA, zhB,
    probA, probB,
    predictedScore,
    confidence,
    steps,
    radarA: computeAtpRadarAxes(bioA, records.seasonRecords[pidA], core.titles[pidA]),
    radarB: computeAtpRadarAxes(bioB, records.seasonRecords[pidB], core.titles[pidB]),
  };
}
