// Explicitly installed offline profile.
globalThis.CC = globalThis.CC || {};
CC.trainedProfile = {
  "schema": 2,
  "featureVersion": "lite05-1",
  "status": "inherited-unvalidated",
  "weights": {
    "cityClose": 0.7792284461186626,
    "roadClose": 0.8015868772715097,
    "cityGrowth": 0.638928161082856,
    "roadGrowth": 0.4888191196412608,
    "farmFuture": 0.44174896416344067,
    "farmContact": 1.015165958682607,
    "farmMerge": 0.9368147240652032,
    "projectMerge": 1.4032167253319114,
    "monastery": 0.6272843217836725,
    "supply": 1.786330675220636,
    "supplyScarcity": 0.341749523218476,
    "refund": 0.9603235542968761,
    "aggression": 0.9079968576511229,
    "tempo": 1.994038505387818
  },
  "training": {
    "algorithm": "paired-evolution-v1",
    "completedGenerations": 12,
    "seed": 20261208
  }
};
