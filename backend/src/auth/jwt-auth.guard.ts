import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { verifyJwt } from './token.util';

export interface AuthenticatedUser {
  userId: string;
  username: string;
  name: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      user?: AuthenticatedUser;
    }>();

    const rawAuth = request.headers.authorization;
    const authHeader = Array.isArray(rawAuth) ? rawAuth[0] : rawAuth;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization token');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new UnauthorizedException('Missing authorization token');
    }

    const secret = this.config.get<string>(
      'JWT_SECRET',
      'expense-tracker-dev-secret-change-in-prod',
    );

    try {
      const payload = verifyJwt(token, secret);
      request.user = {
        userId: payload.sub,
        username: payload.username,
        name: payload.name,
      };
      return true;
    } catch (err) {
      throw new UnauthorizedException((err as Error).message || 'Invalid token');
    }
  }
}
