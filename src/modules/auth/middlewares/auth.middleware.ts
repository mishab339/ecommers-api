import { getLogger, requestContext } from '../../../config/logger';
import type { RequestHandler } from 'express';
import type { Role } from '../../users/user.model';
import { authenticate } from '../auth.service';

export function authorize(...allowed: Role[]): RequestHandler {
  return async (req, res, next) => {
    const session = await authenticate(req.get('authorization'), allowed);
    res.locals.user = session.user;
    res.locals.sessionId = session.sessionId;
    requestContext.run(getLogger().child({ actorId: session.user.id }), next);
  };
}
