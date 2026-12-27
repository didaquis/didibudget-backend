import { SortValues } from 'mongoose';
import { Context } from '../auth/setContext.js';
import { userDTO, type UserDTO } from '#/dto/userDTO.js';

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

		const sortCriteria: Record<string, SortValues> = { isAdmin: 'desc', registrationDate: 'asc' };
		const users = await context.di.model.Users.find().sort(sortCriteria).lean();

		return users.map((user) => userDTO(user));
	}
};

export const Mutation = {
};
