// Members + properties registry with dated residence history and per-service account numbers.
import { normalize } from './mapping.js';

const inRange = (d, a, b) => d >= a && (!b || d <= b);

export function createRegistry({ members, houses }) {
  const houseById = new Map(houses.map(h => [h.id, h]));
  const memberById = new Map(members.map(m => [m.id, m]));

  const api = {
    members, houses,
    isActive: (m, date) => inRange(date, m.missionStart, m.missionEnd),
    // Which house did the member occupy on a given date?
    houseOf(m, date) {
      const rec = (m.residenceHistory || []).find(r => inRange(date, r.startDate, r.endDate));
      return rec ? houseById.get(rec.houseId) ?? null : null;
    },
    // Who lived in this house on a date? (a house bill goes to its resident)
    residentOf(houseId, date) {
      return members.find(m => (m.residenceHistory || []).some(r => r.houseId === houseId && inRange(date, r.startDate, r.endDate))) ?? null;
    },
    // Resolve a service account number to the responsible member: personal account first, then house account.
    byServiceAccount(serviceField, ref, date) {
      const personal = members.find(m => m[serviceField] === ref);
      if (personal) return { member: personal, via: 'personal' };
      const house = houses.find(h => h[serviceField] === ref);
      if (house) return { member: api.residentOf(house.id, date), via: 'house', house };
      return { member: null, via: 'none' };
    },
    findByName(name) {
      const q = normalize(name);
      return members.find(m => normalize(m.fullName) === q) ?? null;
    },
    // Whole months elapsed since the mission ended (null while active).
    monthsSinceEnd(m, date) {
      if (!m.missionEnd || date <= m.missionEnd) return null;
      const [y1, m1] = m.missionEnd.split('-').map(Number), [y2, m2] = date.split('-').map(Number);
      return (y2 - y1) * 12 + (m2 - m1);
    },
    memberById: id => memberById.get(id) ?? null
  };
  return api;
}
