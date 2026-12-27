import { Context } from '../auth/setContext.js';
import type { IUser } from '#/data/models/index.js';

const USERS_ORDER = { isAdmin: -1, isActive: -1, lastLogin: -1, _id: 1 } as const;

/**
 * All resolvers related to users
 */
export const Query = {
	/**
	 * It allows to administrators to list all users registered
	 */
	listAllUsers: async (_parent: unknown, _args: unknown, context: Context): Promise<IUser[]> => {
		context.di.authValidation.ensureThatUserIsLogged(context);

		context.di.authValidation.ensureThatUserIsAdministrator(context);

		return context.di.model.Users.find().sort(USERS_ORDER).lean();
	}
};

export const Mutation = {
};
