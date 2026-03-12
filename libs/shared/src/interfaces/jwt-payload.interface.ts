// JWT 토큰 페이로드 인터페이스

export interface JwtPayload {
  sub: string;   // user ID
  email: string;
  iat?: number;
  exp?: number;
}
