// Local artwork only. Original filenames and bytes are preserved.
// Replace any entry with your PNG/WebP/SVG path; rotation is clockwise degrees.
// The final image rotation is tile rotation (quarter turns) + artwork rotation.
CC.art = {
  "A": { path: "assets/tiles/Carcassonne_1r0c_R0+M.svg", rotation: 0 },
  "B": { path: "assets/tiles/Carcassonne_0r0c_R0+M.svg", rotation: 0 },
  "C": { path: "assets/tiles/Carcassonne_0r4c_R0+C.svg", rotation: 0 },
  "D": { path: "assets/tiles/Carcassonne_2r1c_R0_(A).svg", rotation: 0 },
  "E": { path: "assets/tiles/Carcassonne_0r1c_R0.svg", rotation: 0 },
  "F": { path: "assets/tiles/Carcassonne_0r2c_R0_(C)+C.svg", rotation: 0 },
  "G": { path: "assets/tiles/Carcassonne_0r2c_R0_(C).svg", rotation: 0 },
  "H": { path: "assets/tiles/Carcassonne_0r2c_R0_(A).svg", rotation: 0 },
  "I": { path: "assets/tiles/Carcassonne_0r2c_R0_(B).svg", rotation: 0 },
  "J": { path: "assets/tiles/Carcassonne_2r1c_R0_(B).svg", rotation: 0 },
  "K": { path: "assets/tiles/Carcassonne_2r1c_R0_(C).svg", rotation: 0 },
  "L": { path: "assets/tiles/Carcassonne_3r1c_R0+V.svg", rotation: 0 },
  "M": { path: "assets/tiles/Carcassonne_0r2c_R0_(D)+C.svg", rotation: 0 },
  "N": { path: "assets/tiles/Carcassonne_0r2c_R0_(D).svg", rotation: 0 },
  "O": { path: "assets/tiles/Carcassonne_2r2c_R0+C.svg", rotation: 0 },
  "P": { path: "assets/tiles/Carcassonne_2r2c_R0.svg", rotation: 0 },
  "Q": { path: "assets/tiles/Carcassonne_0r3c_R0+C.svg", rotation: 0 },
  "R": { path: "assets/tiles/Carcassonne_0r3c_R0.svg", rotation: 0 },
  "S": { path: "assets/tiles/Carcassonne_1r3c_R0+C.svg", rotation: 0 },
  "T": { path: "assets/tiles/Carcassonne_1r3c_R0.svg", rotation: 0 },
  "U": { path: "assets/tiles/Carcassonne_2r0c_R0_(A).svg", rotation: 0 },
  "V": { path: "assets/tiles/Carcassonne_2r0c_R0_(B).svg", rotation: 0 },
  "W": { path: "assets/tiles/Carcassonne_3r0c_R0+V.svg", rotation: 0 },
  "X": { path: "assets/tiles/Carcassonne_4r0c_R0+V.svg", rotation: 0 },
  "river-source": { path: "assets/tiles/Carcassonne_0r0c_R1.svg", rotation: 0 },
  "river-lake": { path: "assets/tiles/Carcassonne_0r0c_R1.svg", rotation: 0 },
  "river-straight": { path: "assets/tiles/Carcassonne_0r0c_R2_(A).svg", rotation: 0 },
  "river-bend": { path: "assets/tiles/Carcassonne_0r0c_R2_(B).svg", rotation: 0 },
  "river-monastery": { path: "assets/tiles/Carcassonne_1r0c_R2+M.svg", rotation: 0 },
  "river-city-road": { path: "assets/tiles/Carcassonne_1r1c_R2.svg", rotation: 0 },
  "river-cities": { path: "assets/tiles/Carcassonne_0r2c_R2_(A).svg", rotation: 0 },
  "river-city-bend": { path: "assets/tiles/Carcassonne_0r2c_R2_(B).svg", rotation: 0 },
  "river-bridge": { path: "assets/tiles/Carcassonne_2r0c_R2_(A).svg", rotation: 0 },
  "river-road-bend": { path: "assets/tiles/Carcassonne_2r0c_R2_(B).svg", rotation: 0 },
};
CC.meepleArt = Object.fromEntries(["red", "blue", "green", "yellow", "black"]
  .map(color => [color, `assets/meeples/meeple_${color}.svg`]));

CC.assetFor = id => {
  const art = CC.art[id];
  if (!art) throw new Error(`未配置地块素材：${id}`);
  return art;
};
