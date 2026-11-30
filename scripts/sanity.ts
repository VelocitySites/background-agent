/** Dev sanity harness: exercises the analytics stack against the dataset. */
import { dataset, getTeam } from "../lib/data";
import { playerProfile } from "../lib/analytics/players";
import { playerRatingTrend, teamFormTrend } from "../lib/analytics/trends";
import { teamVetoProfile, predictVeto } from "../lib/analytics/veto";
import { teamMapRoles } from "../lib/analytics/roles";
import { predictSeries } from "../lib/analytics/predict";

const donk = dataset.players.find((p) => p.nickname === "donk")!;
const prof = playerProfile(donk.id);
console.log("donk overall:", {
  rating: prof.overall.rating.toFixed(2),
  hs: (prof.overall.hsPct * 100).toFixed(1) + "%",
  ttk: Math.round(prof.overall.ttkMs) + "ms",
  kd: prof.overall.kd.toFixed(2),
  maps: prof.overall.mapsPlayed,
});
console.log("donk best/worst map:", prof.bestMap, "/", prof.worstMap);
const trend = playerRatingTrend(donk.id);
console.log("donk trend:", trend.direction, trend.slopePer30d.toFixed(3), "/30d, points:", trend.points.length);

const rain = dataset.players.find((p) => p.nickname === "rain")!;
console.log("rain trend:", playerRatingTrend(rain.id).direction, playerRatingTrend(rain.id).slopePer30d.toFixed(3));

const fazeVeto = teamVetoProfile("faze");
console.log("FaZe permabans:", fazeVeto.permabans, "ancient firstBanRate:", fazeVeto.maps.ancient.firstBanRate.toFixed(2));
console.log("FaZe comfort picks:", fazeVeto.comfortPicks);
console.log("FaZe form:", teamFormTrend("faze").direction);

console.log("\nMirage roles for Spirit:");
for (const r of teamMapRoles("spirit", "mirage")) {
  console.log(
    ` ${r.nickname.padEnd(9)} ${r.role.padEnd(8)} CT: ${r.ctPosition.padEnd(24)} T: ${r.tAssignment} | entryShare ${(r.entryShare * 100).toFixed(0)}% Aside ${(r.aShare * 100).toFixed(0)}% rating ${r.rating.toFixed(2)}`,
  );
}

console.log("\nPredicted veto VIT vs SPI:");
for (const s of predictVeto("vitality", "spirit")) {
  console.log(
    ` ${(s.teamId ? getTeam(s.teamId).shortName : "—").padEnd(5)} ${s.kind.padEnd(7)} ${s.map.padEnd(8)} ${(s.confidence * 100).toFixed(0)}%  (${s.rationale})`,
  );
}

const pred = predictSeries("vitality", "spirit");
console.log("\nVIT win series:", (pred.pSeriesA * 100).toFixed(1) + "%", {
  "2-0": (pred.p20 * 100).toFixed(1),
  "2-1": (pred.p21 * 100).toFixed(1),
  "1-2": (pred.p12 * 100).toFixed(1),
  "0-2": (pred.p02 * 100).toFixed(1),
});
for (const m of pred.maps) {
  const top = [...m.linesA, ...m.linesB].sort((x, y) => y.expRating - x.expRating)[0];
  console.log(` ${m.map}: pWin(VIT)=${(m.pWinA * 100).toFixed(1)}% top projected: ${top.nickname} ${top.expRating.toFixed(2)}`);
}
