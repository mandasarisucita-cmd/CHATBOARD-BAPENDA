export type UserRole = 'PUBLIC' | 'ASN' | 'ADMIN';

export interface AuthSession {
  userId: string;
  username: string;
  displayName: string;
  role: UserRole;
  unitKerja: string;
  issuedAt: number;
  expiresAt: number;
}
