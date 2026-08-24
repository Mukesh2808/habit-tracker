// Shared TypeScript types mirroring backend API responses

export interface User {
  id: string;
  email: string;
  timezone: string;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Habit {
  id: string;
  name: string;
  description?: string | null;
  currentStreak: number;
  longestStreak: number;
  checkedInToday: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CheckIn {
  id: string;
  localDate: string;
  checkedAtUtc: string;
  createdAt: string;
}

export interface CheckInResponse {
  checkIn: CheckIn;
  streaks: {
    currentStreak: number;
    longestStreak: number;
  };
}

export interface ApiError {
  error: {
    code: string;
    message: string;
  };
}
