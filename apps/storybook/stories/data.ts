/** Seeded pseudo-random numbers in [0, 1), so every story renders the same data. */
function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const noise = random(7);

/** Daily active users from September 1: slow growth, quieter weekends, daily noise. */
export const days = Array.from({ length: 60 }, (_, i) => {
  const day = new Date(Date.UTC(2025, 8, 1 + i));
  const weekend = day.getUTCDay() === 0 || day.getUTCDay() === 6 ? 0.55 : 1;
  return {
    date: day.toISOString().slice(0, 10),
    students: Math.round((420 + i * 3 + (noise() - 0.5) * 50) * weekend),
    teachers: Math.round((120 + i + (noise() - 0.5) * 18) * weekend),
  };
});

export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((month, i) => ({
  month,
  registrations: [318, 407, 372, 526, 613, 584][i] as number,
  churn: [-41, -23, -58, -34, -19, -47][i] as number,
}));

export const roles = [
  { role: 'Students', count: 18420 },
  { role: 'Teachers', count: 1260 },
  { role: 'Curators', count: 340 },
  { role: 'Admins', count: 58 },
];

export const universities = [
  { name: 'Northern Steppe National University', rating: 91 },
  { name: 'Aqtal University', rating: 87 },
  { name: 'Central Plains Interregional State University', rating: 84 },
  { name: 'Baitoru Technical University', rating: 79 },
];
