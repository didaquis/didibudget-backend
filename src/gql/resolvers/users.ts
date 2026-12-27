import { Context } from '../auth/setContext.js';
import { userDTO, type UserDTO } from '#/dto/userDTO.js';

const USERS_ORDER = { isAdmin: -1, isActive: -1, lastLogin: -1, _id: 1 } as const;

/**
 * All resolvers related to users
 */
export const Query = {
	/**
	 * It allows to administrators to list all users registered
	 */
	listAllUsers: async (_parent: unknown, _args: unknown, context: Context): Promise<UserDTO[]> => {
		context.di.authValidation.ensureThatUserIsLogged(context);

		context.di.authValidation.ensureThatUserIsAdministrator(context);

		const users = await context.di.model.Users.find().sort(USERS_ORDER).lean();

		return users.map((user) => userDTO(user));
	}
};

export const Mutation = {
};
