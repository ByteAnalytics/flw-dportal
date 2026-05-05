import { ApiResponse } from ".";
import { Process } from "./processes";

export interface Team {
  id: string;
  name: string;
  description?: string;
  member_count: number;
  process_count: number;
  api_connections_count?: number;
  processes?: Process[];
  users?: UserWithTeams[];
}

export type TeamsResponse = Team[];

export type SingleTeamResponse = ApiResponse<Team>;

export interface OnboardUserPayload {
  full_name: string;
  email: string;
  username: string;
  role: string;
  team_ids: string[];
}

export interface UserWithTeams {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
  status: string;
  last_login: string | null;
  teams: { id: string; name: string; color?: string }[];
}

export type UsersWithTeamsResponse = ApiResponse<UserWithTeams[]>;
