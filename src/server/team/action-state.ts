export interface TeamActionState {
  error: string | null;
  success: string | null;
  inviteUrl: string | null;
}

export const initialTeamActionState: TeamActionState = {
  error: null,
  success: null,
  inviteUrl: null,
};
