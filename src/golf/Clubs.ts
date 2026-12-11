export interface ClubSpec {
  id: string;
  name: string;
  maxSpeed: number; // m/s
  launchAngleDeg: number;
  maxYardage: number;
}

export const CLUBS: ClubSpec[] = [
  { id: '1W', name: '1W', maxSpeed: 64, launchAngleDeg: 18, maxYardage: 240 },
  { id: '3W', name: '3W', maxSpeed: 56, launchAngleDeg: 22, maxYardage: 200 },
  { id: '5I', name: '5I', maxSpeed: 46, launchAngleDeg: 28, maxYardage: 160 },
  { id: 'PW', name: 'PW', maxSpeed: 34, launchAngleDeg: 40, maxYardage: 100 },
  { id: 'PT', name: 'PT', maxSpeed: 16, launchAngleDeg: 0, maxYardage: 30 },
];