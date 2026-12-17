// Light, sky and life for each arena. The sun position drives both the
// shadow-casting light and the glow in the sky shader.
export const themes = {
  gully: {
    background: '#ffe3c0',
    fog: ['#ffe1bd', 16, 62],
    hemi: ['#cfe2ff', '#e8b384', 1.25],
    sun: { position: [-13, 9.5, -7], color: '#ffd9a0', intensity: 2.9 },
    sky: { low: [1, 0.82, 0.6], high: [0.13, 0.47, 0.9], glow: [1, 0.6, 0.24], cover: 0.5, cloud: [0.93, 0.82, 0.75] },
    ground: '#d9985b',
    birds: ['#6f7584', '#8d93a3'],
    kites: true,
    cow: [12.55, 3.6, Math.PI * 1.08],
    dog: [-12.1, -1.6, Math.PI / 2],
    steam: [[-6.32, 1.62, -10.2]],
  },
  // Bright morning over a school playground.
  school: {
    background: '#dcecff',
    fog: ['#e2ecf7', 18, 72],
    hemi: ['#d8ecff', '#c79f78', 1.35],
    sun: { position: [-9, 14, -6], color: '#fff0d4', intensity: 2.75 },
    sky: { low: [0.86, 0.92, 1], high: [0.2, 0.52, 0.92], glow: [1, 0.88, 0.62], cover: 0.47, cloud: [0.97, 0.97, 0.98] },
    ground: '#9c8a52',
    birds: ['#6f7584', '#8d93a3'],
    kites: true,
    dog: [12.4, -5.4, -Math.PI / 2],
    steam: [],
  },
  // Clear noon light between glass towers.
  office: {
    background: '#e6f0fa',
    fog: ['#e6edf5', 20, 82],
    hemi: ['#e4f0ff', '#9aa0a8', 1.3],
    sun: { position: [-11, 15, -4], color: '#fffaf0', intensity: 2.8 },
    sky: { low: [0.84, 0.9, 0.97], high: [0.16, 0.45, 0.85], glow: [1, 0.95, 0.85], cover: 0.57, cloud: [0.98, 0.98, 1] },
    ground: '#6b6f76',
    birds: ['#6f7584', '#8d93a3'],
    kites: false,
    steam: [
      [6.55, 1.62, -4.05],
      [-6.55, 1.62, 4.05],
    ],
  },
  // Low sun setting over the sea at the far end of the court.
  beach: {
    background: '#f7c6a0',
    fog: ['#f2c2a4', 24, 90],
    hemi: ['#ffd6b8', '#d6a676', 1.2],
    sun: { position: [-4, 5.8, -18], color: '#ffb46e', intensity: 2.6 },
    sky: { low: [1, 0.62, 0.42], high: [0.3, 0.38, 0.72], glow: [1, 0.48, 0.18], cover: 0.55, cloud: [0.99, 0.72, 0.6] },
    ground: '#e3c58f',
    birds: ['#f4f4f0', '#d7dce2'],
    kites: true,
    dog: [-12.3, 3.2, Math.PI / 2],
    steam: [
      [-2.95, 1.42, 7.3],
      [2.95, 1.42, -7.3],
    ],
  },
}
export const theme = (name) => themes[name] || themes.gully
